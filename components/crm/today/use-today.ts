'use client'

// Data Hari Ini: READ langsung dari Supabase (RLS) + Realtime (hanya cadangan).
// Query: follow_ups status pending dengan due_at < awal lusa WIB (= sampai akhir hari besok),
// digabung data lead. Pengelompokan Terlambat / Hari Ini / Besok di sisi klien (lib/followups).
// Jam ASLI (bukan getMockNow). Tiap menit hitungan ulang; ganti hari (WIB) → query ulang.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { followUpQueryUntil, jakartaDayStart, type Grouped } from '@/lib/followups/jakarta'
import { buildToday, type TodayItem, type TodayRow } from '@/lib/followups/today'
import { createClient } from '@/lib/supabase/client'

const SELECT =
  'id, lead_id, due_at, kind, sequence_day, note, status, lead:leads(id, nama, no_telp, kategori, tahap, packages(nama))'
const REFETCH_DELAY_MS = 300
const TICK_MS = 60_000

export type TodayState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; groups: Grouped<TodayItem>; now: Date }

type Loaded = { rows: TodayRow[]; loadedAt: Date }

export function useToday(): { state: TodayState; retry: () => void; reload: () => Promise<void> } {
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [now, setNow] = useState<Date>(() => new Date())
  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null)
  const requestId = useRef(0)
  const loadedAtRef = useRef<Date | null>(null)

  const load = useCallback(async () => {
    supabaseRef.current ??= createClient()
    const supabase = supabaseRef.current
    const id = ++requestId.current
    const at = new Date()
    const { data, error } = await supabase
      .from('follow_ups')
      .select(SELECT)
      .eq('status', 'pending')
      .lt('due_at', followUpQueryUntil(at).toISOString())
      .order('due_at', { ascending: true })
    if (id !== requestId.current) return // ada query yang lebih baru
    if (error) {
      console.error('[hari-ini] gagal memuat', error)
      setStatus((prev) => (prev === 'ready' ? prev : 'error')) // data lama dibiarkan
      return
    }
    loadedAtRef.current = at
    setLoaded({ rows: data as unknown as TodayRow[], loadedAt: at })
    setNow(at)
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
      .channel('today')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'follow_ups' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'leads' }, scheduleReload) // nama/kategori/tahap
      .subscribe((s) => {
        if (s === 'SUBSCRIBED') scheduleReload()
      })

    // Tiap menit: perbarui "sekarang"; ganti hari → ambil ulang (batas query ikut bergeser).
    const tick = setInterval(() => {
      const t = new Date()
      setNow(t)
      const last = loadedAtRef.current
      if (last && jakartaDayStart(t).getTime() !== jakartaDayStart(last).getTime()) void load()
    }, TICK_MS)
    // Kembali ke tab/aplikasi (mis. buka HP pagi hari) → data segar.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      clearTimeout(timer)
      clearInterval(tick)
      document.removeEventListener('visibilitychange', onVisible)
      void supabase.removeChannel(channel)
    }
  }, [load])

  const groups = useMemo(() => (loaded ? buildToday(loaded.rows, now) : null), [loaded, now])

  const retry = useCallback(() => {
    setStatus('loading')
    void load()
  }, [load])

  const state: TodayState =
    status === 'ready' && groups ? { status: 'ready', groups, now } : status === 'error' ? { status: 'error' } : { status: 'loading' }
  return { state, retry, reload: load }
}
