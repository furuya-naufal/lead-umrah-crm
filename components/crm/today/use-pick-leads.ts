'use client'

// Daftar lead untuk memilih tujuan follow-up manual dari Hari Ini. READ langsung (RLS),
// hanya diambil saat pemilih dibuka (`enabled`).

import { useCallback, useEffect, useRef, useState } from 'react'
import { toPickLeads, type PickLead, type PickLeadRow } from '@/lib/followups/leadPicker'
import { createClient } from '@/lib/supabase/client'

export type PickLeadsState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; leads: PickLead[] }

export function usePickLeads(enabled: boolean): { state: PickLeadsState; retry: () => void } {
  const [state, setState] = useState<PickLeadsState>({ status: 'loading' })
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const id = ++requestId.current
    const { data, error } = await createClient()
      .from('leads')
      .select('id, nama, no_telp, kategori, tahap')
      .not('tahap', 'in', '(Closing,Batal)')
      .order('last_message_at', { ascending: false, nullsFirst: false })
      .limit(500)
    if (id !== requestId.current) return
    if (error) {
      console.error('[hari-ini] gagal memuat daftar lead', error)
      setState({ status: 'error' })
      return
    }
    setState({ status: 'ready', leads: toPickLeads(data as unknown as PickLeadRow[]) })
  }, [])

  useEffect(() => {
    if (!enabled) return
    setState({ status: 'loading' })
    void load()
  }, [enabled, load])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    void load()
  }, [load])

  return { state, retry }
}
