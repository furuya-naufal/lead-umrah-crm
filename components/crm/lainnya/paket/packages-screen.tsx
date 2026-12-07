'use client'

import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Package, Plus } from 'lucide-react'
import { AppTopBar } from '@/components/crm/app-top-bar'
import { EmptyState, ErrorState } from '@/components/crm/state-views'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import type { PackageRow } from '@/lib/packages/planPackage'
import { cn } from '@/lib/utils'
import { packageActions } from './package-actions'
import { PackageFormSheet } from './package-form-sheet'
import { usePackageList } from './use-package-list'

export function PackagesScreen() {
  const { state, retry, reload } = usePackageList()
  const [editing, setEditing] = useState<PackageRow | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const guard = useRef(createInFlightGuard())

  const openForm = (p: PackageRow | null) => {
    setEditing(p)
    setFormOpen(true)
  }

  // Geser urutan: tunggu server, lalu muat ulang supaya layar sama dengan DB (semua tombol terkunci selama berjalan).
  const move = (p: PackageRow, direction: 'up' | 'down') =>
    guard.current.run(async () => {
      setBusyId(p.id)
      setError(null)
      try {
        const res = await packageActions.move(p.id, direction)
        if (!res.ok) setError(res.message)
        await reload()
      } finally {
        setBusyId(null)
      }
    })

  const items = state.status === 'ready' ? state.items : []

  return (
    <>
      <AppTopBar title="Jenis Paket" backHref="/lainnya" showSearch={false} />
      <main className="flex-1 space-y-4 px-4 py-4">
        {state.status === 'loading' && (
          <>
            <Skeleton className="h-14 w-full rounded-2xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-24 w-full rounded-2xl" />
          </>
        )}
        {state.status === 'error' && <ErrorState onRetry={retry} />}

        {state.status === 'ready' && (
          <>
            <Button size="xl" className="w-full" disabled={busyId !== null} onClick={() => openForm(null)}>
              <Plus aria-hidden />
              Tambah paket
            </Button>

            <p className="rounded-xl bg-muted px-4 py-3 text-sm">
              Paket nonaktif tidak muncul di pilihan lead baru, tetapi tetap tampil di lead yang sudah memakainya.
            </p>

            {error && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}

            {items.length === 0 ? (
              <EmptyState icon={Package} title="Belum ada paket" description="Tambah paket pertama, misalnya Reguler atau Plus Dubai." />
            ) : (
              <ul className="space-y-3">
                {items.map((p, i) => (
                  <li key={p.id} className={cn('rounded-2xl border bg-card p-4', !p.aktif && 'opacity-70')}>
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="flex flex-wrap items-center gap-2 font-semibold">
                          {p.nama}
                          {!p.aktif && <span className="rounded-full border px-2 py-0.5 text-xs font-semibold text-muted-foreground">Nonaktif</span>}
                        </h3>
                        <p className="mt-2 flex flex-wrap gap-1.5">
                          {p.keywords.length === 0 ? (
                            <span className="text-sm text-muted-foreground">Belum ada alias</span>
                          ) : (
                            p.keywords.map((k) => (
                              <span key={k} className="rounded-md bg-muted px-2 py-0.5 text-sm">
                                {k}
                              </span>
                            ))
                          )}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-12"
                          disabled={busyId !== null || i === 0}
                          onClick={() => move(p, 'up')}
                          aria-label={`Naikkan ${p.nama}`}
                        >
                          <ArrowUp aria-hidden />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="size-12"
                          disabled={busyId !== null || i === items.length - 1}
                          onClick={() => move(p, 'down')}
                          aria-label={`Turunkan ${p.nama}`}
                        >
                          <ArrowDown aria-hidden />
                        </Button>
                      </div>
                    </div>
                    <Button variant="outline" size="xl" className="mt-3 w-full" disabled={busyId !== null} onClick={() => openForm(p)}>
                      Ubah
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>

      <PackageFormSheet pkg={editing} all={items} open={formOpen} onOpenChange={setFormOpen} onSaved={reload} />
    </>
  )
}
