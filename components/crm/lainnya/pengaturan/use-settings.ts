'use client'

// Pengaturan follow-up: READ langsung dari profil sendiri (RLS). Tulis lewat settingsActions, lalu reload().

import { useCallback, useEffect, useRef, useState } from 'react'
import { DEFAULT_FOLLOWUP_TIME } from '@/lib/followups/jakarta'
import { normalizeTime, type FollowupSettings } from '@/lib/followups/settings'
import { createClient } from '@/lib/supabase/client'

export type SettingsState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; settings: FollowupSettings }

export function useSettings(): { state: SettingsState; retry: () => void; reload: () => Promise<void> } {
  const [state, setState] = useState<SettingsState>({ status: 'loading' })
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const id = ++requestId.current
    const { data, error } = await createClient().from('profiles').select('followup_days, followup_time').maybeSingle()
    if (id !== requestId.current) return
    if (error || !data) {
      console.error('[pengaturan] gagal memuat', error)
      setState((prev) => (prev.status === 'ready' ? prev : { status: 'error' }))
      return
    }
    setState({
      status: 'ready',
      settings: {
        followup_days: [...data.followup_days].sort((a, b) => a - b),
        followup_time: normalizeTime(data.followup_time) ?? DEFAULT_FOLLOWUP_TIME,
      },
    })
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    void load()
  }, [load])

  return { state, retry, reload: load }
}
