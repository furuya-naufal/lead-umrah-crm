'use client'

// Data Inbox: READ langsung dari Supabase (RLS: hanya lead milik agen yang login) + Realtime.
// Setiap perubahan di tabel leads/messages → query ulang (dijeda sebentar supaya beberapa
// perubahan beruntun dari satu pesan masuk cukup memicu 1 query).

import { useCallback, useEffect, useRef, useState } from 'react'
import { buildInboxItems, type InboxItem, type InboxLeadRow } from '@/lib/inbox'
import { createClient } from '@/lib/supabase/client'

const INBOX_SELECT =
  'id, nama, no_telp, kategori, kategori_saran, kategori_saran_dismissed, tahap, unread_count, last_message_at, created_at, ' +
  'messages(direction, body, raw, created_at)'

const REFETCH_DELAY_MS = 300

export type InboxState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; items: InboxItem[] }

export function useInbox(): { state: InboxState; retry: () => void } {
  const [state, setState] = useState<InboxState>({ status: 'loading' })
  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    supabaseRef.current ??= createClient()
    const id = ++requestId.current
    const { data, error } = await supabaseRef.current
      .from('leads')
      .select(INBOX_SELECT)
      .order('created_at', { referencedTable: 'messages', ascending: false })
      .limit(1, { referencedTable: 'messages' })
    if (id !== requestId.current) return // ada query yang lebih baru
    if (error) {
      console.error('[inbox] gagal memuat', error)
      setState((prev) => (prev.status === 'ready' ? prev : { status: 'error' }))
      return
    }
    setState({ status: 'ready', items: buildInboxItems(data as unknown as InboxLeadRow[]) })
  }, [])

  useEffect(() => {
    supabaseRef.current ??= createClient()
    const supabase = supabaseRef.current
    let timer: ReturnType<typeof setTimeout> | undefined
    const scheduleReload = () => {
      clearTimeout(timer)
      timer = setTimeout(load, REFETCH_DELAY_MS)
    }

    void load()
    const channel = supabase
      .channel('inbox')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'leads' }, scheduleReload)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, scheduleReload)
      .subscribe((status) => {
        // Tersambung lagi setelah putus → ambil ulang supaya tidak ada pesan yang terlewat.
        if (status === 'SUBSCRIBED') scheduleReload()
      })

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [load])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    void load()
  }, [load])

  return { state, retry }
}
