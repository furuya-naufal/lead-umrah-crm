'use client'

// Daftar template: READ langsung dari Supabase (RLS). Urut dibuat (sama dengan urutan matcher).
// Tulis lewat templateActions, lalu pemanggil menunggu reload(). Tanpa Realtime (hanya 1 agen yang mengubah).

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export type TemplateItem = {
  id: string
  judul: string
  jawaban: string
  keywords: string[]
  aktif: boolean
  usage_count: number
}

export type TemplatesState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; items: TemplateItem[] }

export function useTemplates(): { state: TemplatesState; retry: () => void; reload: () => Promise<void> } {
  const [state, setState] = useState<TemplatesState>({ status: 'loading' })
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const id = ++requestId.current
    const { data, error } = await createClient()
      .from('faq_templates')
      .select('id, judul, jawaban, keywords, aktif, usage_count')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
    if (id !== requestId.current) return
    if (error) {
      console.error('[templates] gagal memuat', error)
      setState((prev) => (prev.status === 'ready' ? prev : { status: 'error' }))
      return
    }
    setState({ status: 'ready', items: data as TemplateItem[] })
  }, [])

  useEffect(() => {
    void load()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [load])

  const retry = useCallback(() => {
    setState({ status: 'loading' })
    void load()
  }, [load])

  return { state, retry, reload: load }
}
