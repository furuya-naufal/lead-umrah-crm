'use client'

// Daftar Jenis Paket: READ langsung dari Supabase (RLS). Tulis lewat packageActions, lalu pemanggil menunggu reload().

import { useCallback, useEffect, useRef, useState } from 'react'
import { sortPackages, type PackageRow } from '@/lib/packages/planPackage'
import { createClient } from '@/lib/supabase/client'

export type PackageListState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; items: PackageRow[] }

export function usePackageList(): { state: PackageListState; retry: () => void; reload: () => Promise<void> } {
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading')
  const [items, setItems] = useState<PackageRow[]>([])
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const id = ++requestId.current
    const { data, error } = await createClient().from('packages').select('id, nama, urutan, aktif, keywords')
    if (id !== requestId.current) return
    if (error) {
      console.error('[paket] gagal memuat', error)
      setStatus((prev) => (prev === 'ready' ? prev : 'error'))
      return
    }
    setItems(sortPackages(data as PackageRow[]))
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

  const retry = useCallback(() => {
    setStatus('loading')
    void load()
  }, [load])

  const state: PackageListState = status === 'ready' ? { status, items } : { status }
  return { state, retry, reload: load }
}
