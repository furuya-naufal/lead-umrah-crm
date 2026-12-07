'use client'

// Aturan kategori: READ langsung dari Supabase (RLS). Tulis lewat ruleActions, lalu pemanggil menunggu reload().

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { groupRules, type RuleGroups, type RuleRow } from '@/lib/categoryRules/planRule'
import { createClient } from '@/lib/supabase/client'

export type RulesState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; groups: RuleGroups }

export function useRules(): { state: RulesState; retry: () => void; reload: () => Promise<void> } {
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  const [rules, setRules] = useState<RuleRow[] | null>(null)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const id = ++requestId.current
    const { data, error } = await createClient()
      .from('category_rules')
      .select('id, nama, rule_type, target_kategori, config, priority, aktif')
      .order('priority', { ascending: true })
      .order('id', { ascending: true })
    if (id !== requestId.current) return
    if (error) {
      console.error('[aturan] gagal memuat', error)
      setStatus((prev) => (prev === 'ready' ? prev : 'error'))
      return
    }
    setRules(data as unknown as RuleRow[])
    setStatus('ready')
  }, [])

  useEffect(() => {
    void load()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [load])

  const groups = useMemo(() => (rules ? groupRules(rules) : null), [rules])
  const retry = useCallback(() => {
    setStatus('loading')
    void load()
  }, [load])

  const state: RulesState =
    status === 'ready' && groups ? { status: 'ready', groups } : status === 'error' ? { status: 'error' } : { status: 'loading' }
  return { state, retry, reload: load }
}
