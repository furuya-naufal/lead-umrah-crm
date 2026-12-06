'use client'

// Badge Inbox di bottom nav: jumlah lead dengan unread_count > 0 (sama dengan subtitle Inbox
// "X chat belum dibaca"). READ langsung dari Supabase (RLS) + Realtime tabel leads → hitung ulang.
// Hanya menghitung (head + count), tidak mengambil baris.

import { useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const REFETCH_DELAY_MS = 300

export function useUnreadChats(): number {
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
        .from('leads')
        .select('id', { count: 'exact', head: true })
        .gt('unread_count', 0)
      if (id !== requestId) return // ada hitungan yang lebih baru
      if (error) {
        console.error('[bottom-nav] gagal menghitung chat belum dibaca', error)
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
      .channel('unread-chats')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'leads' }, scheduleReload)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') scheduleReload()
      })

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [])

  return count
}
