'use client'

import { useRef, useState } from 'react'
import { MessageSquareText, Plus } from 'lucide-react'
import { AppTopBar } from '@/components/crm/app-top-bar'
import { EmptyState, ErrorState } from '@/components/crm/state-views'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import { cn } from '@/lib/utils'
import { templateActions } from './template-actions'
import { TemplateFormSheet } from './template-form-sheet'
import { TryMessageCard } from './try-message-card'
import { useTemplates, type TemplateItem } from './use-templates'

export function TemplatesScreen() {
  const { state, retry, reload } = useTemplates()
  const [editing, setEditing] = useState<TemplateItem | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const guard = useRef(createInFlightGuard())

  const openForm = (t: TemplateItem | null) => {
    setEditing(t)
    setFormOpen(true)
  }

  // Nyalakan / matikan: tunggu server, lalu muat ulang (semua saklar terkunci selama berjalan).
  const toggle = (t: TemplateItem, aktif: boolean) =>
    guard.current.run(async () => {
      setBusyId(t.id)
      setError(null)
      try {
        const res = await templateActions.update(t.id, { aktif })
        if (!res.ok) setError(res.message)
        await reload()
      } finally {
        setBusyId(null)
      }
    })

  return (
    <>
      <AppTopBar title="Template Smart Reply" backHref="/lainnya" showSearch={false} />
      <main className="flex-1 space-y-4 px-4 py-4">
        {state.status === 'loading' && (
          <>
            <Skeleton className="h-40 w-full rounded-2xl" />
            <Skeleton className="h-28 w-full rounded-2xl" />
          </>
        )}
        {state.status === 'error' && <ErrorState onRetry={retry} />}

        {state.status === 'ready' && (
          <>
            <Button size="xl" className="w-full" onClick={() => openForm(null)}>
              <Plus aria-hidden />
              Tambah template
            </Button>

            <TryMessageCard version={state.items} />

            {error && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}

            {state.items.length === 0 ? (
              <EmptyState
                icon={MessageSquareText}
                title="Belum ada template"
                description="Tambah template pertama: tulis kata kunci dan jawabannya."
              />
            ) : (
              <ul className="space-y-3">
                {state.items.map((t) => (
                  <li key={t.id} className={cn('rounded-2xl border bg-card p-4', !t.aktif && 'opacity-70')}>
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold">{t.judul}</h3>
                        <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{t.jawaban}</p>
                      </div>
                      <label className="flex min-h-12 shrink-0 items-center gap-2 text-sm">
                        <span className="text-muted-foreground">{t.aktif ? 'Aktif' : 'Mati'}</span>
                        <Switch
                          checked={t.aktif}
                          disabled={busyId !== null}
                          onCheckedChange={(v) => toggle(t, v)}
                          aria-label={`Template ${t.judul} aktif`}
                        />
                      </label>
                    </div>
                    <p className="mt-2 flex flex-wrap gap-1.5">
                      {t.keywords.map((k) => (
                        <span key={k} className="rounded-md bg-muted px-2 py-0.5 text-sm">
                          {k}
                        </span>
                      ))}
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-sm text-muted-foreground">Dipakai {t.usage_count}×</span>
                      <Button variant="outline" size="xl" disabled={busyId !== null} onClick={() => openForm(t)}>
                        Ubah
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>

      <TemplateFormSheet template={editing} open={formOpen} onOpenChange={setFormOpen} onSaved={reload} />
    </>
  )
}
