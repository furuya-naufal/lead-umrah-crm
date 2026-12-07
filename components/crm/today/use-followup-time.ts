'use client'

// Jam pengingat agen (profiles.followup_time) untuk pilihan cepat "Besok" / "3 hari lagi" (Sesi 9h).
// Diambil setiap sheet dibuka (supaya perubahan di Pengaturan langsung terbaca). Belum termuat / gagal →
// jam default 09:00, sehingga sheet tetap bisa dipakai.

import { useEffect, useState } from 'react'
import { DEFAULT_FOLLOWUP_TIME } from '@/lib/followups/jakarta'
import { normalizeTime } from '@/lib/followups/settings'
import { createClient } from '@/lib/supabase/client'

export function useFollowupTime(open: boolean): string {
  const [time, setTime] = useState(DEFAULT_FOLLOWUP_TIME)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    createClient()
      .from('profiles')
      .select('followup_time')
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          console.error('[followup-time] gagal memuat jam pengingat', error)
          return
        }
        setTime(normalizeTime(data?.followup_time) ?? DEFAULT_FOLLOWUP_TIME)
      })
    return () => {
      cancelled = true
    }
  }, [open])

  return time
}
