'use client'

// Data Rekap: READ langsung dari Supabase (RLS: hanya lead milik agen yang login).
// 2 query paralel: leads + packages(nama), dan daftar packages (opsi filter Jenis Paket).
// Realtime hanya cadangan (pemicu query ulang, dijeda 300 ms). Rekap hanya baca → tidak ada aksi tulis.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  buildPackageOptions,
  buildRekap,
  type PackageOption,
  type PackageRow,
  type RekapLeadRow,
  type RekapRow,
} from '@/lib/rekap'
import { createClient } from '@/lib/supabase/client'

export const REKAP_SELECT =
  'id, nama, no_telp, tanggal_masuk, package_id, jumlah_pax, daerah, sumber, kategori, prioritas, keterangan, tahap, field_sources, packages(nama)'
const REFETCH_DELAY_MS = 300

export type RekapState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; rows: RekapRow[]; packages: PackageOption[] }

export function useRekap(): { state: RekapState; retry: () => void; reload: () => Promise<void> } {
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  const [data, setData] = useState<{ leads: RekapLeadRow[]; packages: PackageRow[] } | null>(null)
  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    supabaseRef.current ??= createClient()
    const supabase = supabaseRef.current
    const id = ++requestId.current
    const [leads, packages] = await Promise.all([
      supabase.from('leads').select(REKAP_SELECT),
      supabase.from('packages').select('id, nama, urutan, aktif'),
    ])
    if (id !== requestId.current) return // ada query yang lebih baru
    if (leads.error || packages.error) {
      console.error('[rekap] gagal memuat', leads.error ?? packages.error)
      setStatus((prev) => (prev === 'ready' ? prev : 'error')) // data lama dibiarkan
      return
    }
    setData({ leads: leads.data as unknown as RekapLeadRow[], packages: packages.data as PackageRow[] })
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
      .channel('rekap')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'leads' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'packages' }, scheduleReload)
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

  const built = useMemo(
    () => (data ? { rows: buildRekap(data.leads), packages: buildPackageOptions(data.packages) } : null),
    [data],
  )

  const retry = useCallback(() => {
    setStatus('loading')
    void load()
  }, [load])

  const state: RekapState =
    status === 'ready' && built ? { status: 'ready', ...built } : status === 'error' ? { status: 'error' } : { status: 'loading' }
  return { state, retry, reload: load }
}
