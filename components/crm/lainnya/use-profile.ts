'use client'

// Data Profile (baca saja): profiles + 1 wa_accounts lewat RLS, email dari sesi login.

import { useCallback, useEffect, useRef, useState } from 'react'
import { toProfileView, type ProfileView } from '@/lib/profile'
import { createClient } from '@/lib/supabase/client'

export type ProfileState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; view: ProfileView }

export function useProfile(): { state: ProfileState; retry: () => void } {
  const [state, setState] = useState<ProfileState>({ status: 'loading' })
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const supabase = createClient()
    const id = ++requestId.current
    const [profile, wa, user] = await Promise.all([
      supabase.from('profiles').select('nama_agen, nama_travel, is_demo').maybeSingle(),
      supabase.from('wa_accounts').select('display_phone, is_sandbox').order('created_at').limit(1).maybeSingle(),
      supabase.auth.getUser(),
    ])
    if (id !== requestId.current) return
    if (profile.error || wa.error) {
      console.error('[profile] gagal memuat', profile.error ?? wa.error)
      setState({ status: 'error' })
      return
    }
    setState({
      status: 'ready',
      view: toProfileView({
        profile: profile.data,
        email: user.data.user?.email ?? null,
        waAccount: wa.data,
      }),
    })
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    void load()
  }, [load])

  return { state, retry }
}
