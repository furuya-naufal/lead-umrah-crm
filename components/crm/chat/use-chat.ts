'use client'

// Data Chat: READ langsung dari Supabase (RLS: hanya lead milik agen yang login) + Realtime.
// Sama seperti Inbox: perubahan di leads/messages lead ini → query ulang (dijeda sebentar).
// activities tidak ada di publikasi Realtime, tapi setiap log selalu bersamaan dengan
// perubahan lead/pesan, jadi ikut ter-update lewat query ulang yang sama.
//
// PENTING (perbaikan bug dobel kirim): Realtime itu best-effort (event bisa terlambat/hilang).
// Setelah aksi agen SENDIRI berhasil (kirim, simpan, ubah kategori/tahap), layar memanggil
// `reload()` dan menunggunya — tidak menunggu Realtime. Realtime tetap ada untuk pesan masuk.

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  buildActivities,
  buildThread,
  isUuid,
  toChatLead,
  type ActivityRow,
  type ChatActivity,
  type ChatLead,
  type ChatLeadRow,
  type ChatMessage,
  type ChatMessageRow,
} from '@/lib/chat'
import { createClient } from '@/lib/supabase/client'

const LEAD_SELECT =
  'id, nama, no_telp, tanggal_masuk, package_id, jumlah_pax, daerah, sumber, kategori, kategori_override, kategori_reason, ' +
  'kategori_saran, kategori_saran_alasan, kategori_saran_dismissed, prioritas, request_khusus, keterangan, tahap, ' +
  'field_sources, last_inbound_at, unread_count, is_simulated, packages(nama), ' +
  'follow_ups(id, due_at, kind, sequence_day, note)'

const REFETCH_DELAY_MS = 300

export type ChatState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'not_found' }
  | { status: 'ready'; lead: ChatLead; messages: ChatMessage[]; activities: ChatActivity[] }

export function useChat(leadId: string): { state: ChatState; retry: () => void; reload: () => Promise<void> } {
  const [state, setState] = useState<ChatState>(() => (isUuid(leadId) ? { status: 'loading' } : { status: 'not_found' }))
  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    if (!isUuid(leadId)) return
    supabaseRef.current ??= createClient()
    const supabase = supabaseRef.current
    const id = ++requestId.current

    const [lead, messages, activities] = await Promise.all([
      supabase
        .from('leads')
        .select(LEAD_SELECT)
        .eq('id', leadId)
        .eq('follow_ups.status', 'pending')
        .order('due_at', { referencedTable: 'follow_ups', ascending: true })
        .limit(1, { referencedTable: 'follow_ups' })
        .maybeSingle(),
      supabase
        .from('messages')
        .select('id, direction, body, status, raw, created_at')
        .eq('lead_id', leadId)
        .order('created_at', { ascending: true }),
      supabase
        .from('activities')
        .select('id, type, payload, created_at')
        .eq('lead_id', leadId)
        .order('created_at', { ascending: false }),
    ])
    if (id !== requestId.current) return // ada query yang lebih baru

    const error = lead.error ?? messages.error ?? activities.error
    if (error) {
      console.error('[chat] gagal memuat', error)
      setState((prev) => (prev.status === 'ready' ? prev : { status: 'error' }))
      return
    }
    if (!lead.data) {
      setState({ status: 'not_found' })
      return
    }
    setState({
      status: 'ready',
      lead: toChatLead(lead.data as unknown as ChatLeadRow),
      messages: buildThread(messages.data as unknown as ChatMessageRow[]),
      activities: buildActivities(activities.data as unknown as ActivityRow[]),
    })
  }, [leadId])

  useEffect(() => {
    if (!isUuid(leadId)) return
    supabaseRef.current ??= createClient()
    const supabase = supabaseRef.current
    let timer: ReturnType<typeof setTimeout> | undefined
    const scheduleReload = () => {
      clearTimeout(timer)
      timer = setTimeout(load, REFETCH_DELAY_MS)
    }

    void load()
    const channel = supabase
      .channel(`chat:${leadId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'leads', filter: `id=eq.${leadId}` }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `lead_id=eq.${leadId}` }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'follow_ups', filter: `lead_id=eq.${leadId}` }, scheduleReload)
      .subscribe((status) => {
        // Tersambung lagi setelah putus → ambil ulang supaya tidak ada pesan yang terlewat.
        if (status === 'SUBSCRIBED') scheduleReload()
      })

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [leadId, load])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    void load()
  }, [load])

  return { state, retry, reload: load }
}

/**
 * Buka chat → unread jadi 0 (WRITE lewat Route Handler, aturan 7).
 * Dipanggil lagi setiap kali unread naik selama chat terbuka (pesan masuk baru).
 */
export function useMarkRead(leadId: string, unreadCount: number | undefined): void {
  useEffect(() => {
    if (!unreadCount) return
    // Idempoten (selalu set 0), jadi panggilan ganda aman.
    fetch(`/api/leads/${leadId}/read`, { method: 'POST' })
      .then((res) => {
        if (!res.ok) console.error('[chat] gagal menandai dibaca', res.status)
      })
      .catch((err) => console.error('[chat] gagal menandai dibaca', err))
  }, [leadId, unreadCount])
}
