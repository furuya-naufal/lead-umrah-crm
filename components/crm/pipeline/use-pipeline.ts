'use client'

// Data Pipeline: READ langsung dari Supabase (RLS: hanya lead milik agen yang login).
// 1 query: leads + packages(nama). Realtime hanya cadangan (pemicu query ulang, dijeda 300 ms);
// setelah aksi agen berhasil, pemanggil WAJIB `await reload()` (pola perbaikan bug Sesi 5).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { buildBoard, type Board, type PipelineLeadRow } from '@/lib/pipeline'
import { createClient } from '@/lib/supabase/client'

export const PIPELINE_SELECT =
  'id, nama, no_telp, kategori, kategori_saran, kategori_saran_dismissed, tahap, jumlah_pax, last_message_at, created_at, packages(nama)'
const REFETCH_DELAY_MS = 300

export type PipelineState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; board: Board }

export function usePipeline(): { state: PipelineState; retry: () => void; reload: () => Promise<void> } {
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  const [rows, setRows] = useState<PipelineLeadRow[] | null>(null)
  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    supabaseRef.current ??= createClient()
    const id = ++requestId.current
    const { data, error } = await supabaseRef.current.from('leads').select(PIPELINE_SELECT)
    if (id !== requestId.current) return // ada query yang lebih baru
    if (error) {
      console.error('[pipeline] gagal memuat', error)
      setStatus((prev) => (prev === 'ready' ? prev : 'error')) // data lama dibiarkan
      return
    }
    setRows(data as unknown as PipelineLeadRow[])
    setStatus('ready')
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
      .channel('pipeline')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'leads' }, scheduleReload)
      .subscribe((s) => {
        if (s === 'SUBSCRIBED') scheduleReload() // tersambung lagi → ambil ulang
      })
    // Kembali ke tab/aplikasi → data segar.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      void supabase.removeChannel(channel)
    }
  }, [load])

  const board = useMemo(() => (rows ? buildBoard(rows) : null), [rows])

  const retry = useCallback(() => {
    setStatus('loading')
    void load()
  }, [load])

  const state: PipelineState =
    status === 'ready' && board ? { status: 'ready', board } : status === 'error' ? { status: 'error' } : { status: 'loading' }
  return { state, retry, reload: load }
}
