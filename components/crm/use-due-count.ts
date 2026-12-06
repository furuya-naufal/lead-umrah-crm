'use client'

// Badge Hari Ini di bottom nav: jumlah follow-up pending Terlambat + Hari Ini (TANPA Besok).
// READ langsung dari Supabase (RLS): hanya menghitung (head + count). Segar lewat: Realtime
// follow_ups (cadangan), event `followups:changed` (setelah aksi agen sendiri), dan tiap menit
// (ganti hari WIB).

import { useEffect, useRef, useState } from 'react'
import { followUpBadgeUntil } from '@/lib/followups/jakarta'
import { createClient } from '@/lib/supabase/client'
import { onFollowUpsChanged } from './today/followup-events'

const REFETCH_DELAY_MS = 300
const TICK_MS = 60_000

export function useDueCount(): number {
  const [count, setCount] = useState(0)
  const supabaseRef = useRef<ReturnType<typeof createClient> | null>(null)

  useEffect(() => {
    supabaseRef.current ??= createClient()
    const supabase = supabaseRef.current
    let requestId = 0
    let timer: ReturnType<typeof setTimeout> | undefined

    const load = async () => {
      const id = ++requestId
      const { count: n, error } = await supabase
        .from('follow_ups')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending')
        .lt('due_at', followUpBadgeUntil(new Date()).toISOString())
      if (id !== requestId) return
      if (error) {
        console.error('[bottom-nav] gagal menghitung follow-up', error)
        return // badge lama dibiarkan
      }
      setCount(n ?? 0)
    }
    const scheduleReload = () => {
      clearTimeout(timer)
      timer = setTimeout(load, REFETCH_DELAY_MS)
    }

    void load()
    const channel = supabase
      .channel('due-count')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'follow_ups' }, scheduleReload)
      .subscribe((s) => {
        if (s === 'SUBSCRIBED') scheduleReload()
      })
    const offChanged = onFollowUpsChanged(() => void load())
    const tick = setInterval(() => void load(), TICK_MS)

    return () => {
      clearTimeout(timer)
      clearInterval(tick)
      offChanged()
      void supabase.removeChannel(channel)
    }
  }, [])

  return count
}
