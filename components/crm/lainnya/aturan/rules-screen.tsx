'use client'

import { useRef, useState } from 'react'
import { AppTopBar } from '@/components/crm/app-top-bar'
import { ErrorState } from '@/components/crm/state-views'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { keywordsOf, type RuleKategori, type RuleRow } from '@/lib/categoryRules/planRule'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import { cn } from '@/lib/utils'
import { KeywordsSheet } from './keywords-sheet'
import { ruleActions } from './rule-actions'
import { useRules } from './use-rules'

const KEYWORD_CARDS: Record<
  RuleKategori,
  { title: string; description: string; offNote: string; empty: string; sheetTitle: string }
> = {
  HOT: {
    title: 'Kata kunci request khusus',
    description:
      'Jika pesan memuat salah satu kata ini, kolom Request khusus terisi dan muncul Saran HOT. Anda yang memutuskan: Jadikan HOT atau Abaikan.',
    offNote: 'Dimatikan: tidak ada Saran HOT, dan Request khusus tidak terisi otomatis.',
    empty: 'Belum ada kata kunci, jadi tidak ada Saran HOT.',
    sheetTitle: 'Kata kunci request khusus',
  },
  WARM: {
    title: 'Kata kunci minat (WARM)',
    description:
      'Jika pesan memuat salah satu kata ini, lead COLD menjadi WARM walau datanya belum lengkap. Contoh: saya minat, mau daftar.',
    offNote: 'Dimatikan: kata kunci ini tidak dipakai.',
    empty: 'Belum ada kata kunci.',
    sheetTitle: 'Kata kunci minat (WARM)',
  },
}

export function RulesScreen() {
  const { state, retry, reload } = useRules()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<RuleKategori | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const guard = useRef(createInFlightGuard())

  // Nyalakan / matikan: tunggu server, lalu muat ulang (semua saklar terkunci selama berjalan).
  const toggle = (rule: RuleRow, aktif: boolean) =>
    guard.current.run(async () => {
      setBusyId(rule.id)
      setError(null)
      try {
        const res = await ruleActions.update(rule.id, { aktif })
        if (!res.ok) setError(res.message)
        await reload()
      } finally {
        setBusyId(null)
      }
    })

  const openEditor = (target: RuleKategori) => {
    setEditing(target)
    setSheetOpen(true)
  }

  const groups = state.status === 'ready' ? state.groups : null
  const editingRule = editing && groups ? (editing === 'HOT' ? groups.hot : groups.warm) : undefined

  const keywordCard = (target: RuleKategori, rule: RuleRow | undefined) => {
    const copy = KEYWORD_CARDS[target]
    const keywords = rule ? keywordsOf(rule) : []
    return (
      <section aria-label={copy.title} className={cn('rounded-2xl border bg-card p-4', rule && !rule.aktif && 'opacity-80')}>
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold">{copy.title}</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">{copy.description}</p>
          </div>
          {rule && (
            <label className="flex min-h-12 shrink-0 items-center gap-2 text-sm">
              <span className="text-muted-foreground">{rule.aktif ? 'Aktif' : 'Mati'}</span>
              <Switch
                checked={rule.aktif}
                disabled={busyId !== null}
                onCheckedChange={(v) => toggle(rule, v)}
                aria-label={`${copy.title} aktif`}
              />
            </label>
          )}
        </div>
        {rule && !rule.aktif && <p className="mt-2 text-sm text-muted-foreground">{copy.offNote}</p>}
        <p className="mt-3 flex flex-wrap gap-1.5">
          {keywords.length === 0 ? (
            <span className="text-sm text-muted-foreground">{copy.empty}</span>
          ) : (
            keywords.map((k) => (
              <span key={k} className="rounded-md bg-muted px-2 py-0.5 text-sm">
                {k}
              </span>
            ))
          )}
        </p>
        <Button variant="outline" size="xl" className="mt-3 w-full" disabled={busyId !== null} onClick={() => openEditor(target)}>
          {rule ? 'Ubah kata kunci' : 'Tambah kata kunci'}
        </Button>
      </section>
    )
  }

  return (
    <>
      <AppTopBar title="Aturan Kategori" backHref="/lainnya" showSearch={false} />
      <main className="flex-1 space-y-4 px-4 py-4">
        {state.status === 'loading' && (
          <>
            <Skeleton className="h-28 w-full rounded-2xl" />
            <Skeleton className="h-52 w-full rounded-2xl" />
            <Skeleton className="h-44 w-full rounded-2xl" />
          </>
        )}
        {state.status === 'error' && <ErrorState onRetry={retry} />}

        {groups && (
          <>
            <p className="rounded-xl bg-muted px-4 py-3 text-sm">
              Aturan dipakai saat ada pesan masuk dan saat Anda mengubah data lead. Kategori lead yang sudah ada tidak berubah
              sendiri. <span className="font-semibold">WARM ke HOT selalu keputusan Anda.</span>
            </p>

            {error && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}

            {groups.completeness && (
              <section
                aria-label="Data lengkap menjadi WARM"
                className={cn('rounded-2xl border bg-card p-4', !groups.completeness.aktif && 'opacity-80')}
              >
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold">Data lengkap → WARM</h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      Nama, Jenis Paket, dan Jumlah Pax sudah terisi → lead menjadi WARM. Kalau salah satu kosong → COLD.
                    </p>
                  </div>
                  <label className="flex min-h-12 shrink-0 items-center gap-2 text-sm">
                    <span className="text-muted-foreground">{groups.completeness.aktif ? 'Aktif' : 'Mati'}</span>
                    <Switch
                      checked={groups.completeness.aktif}
                      disabled={busyId !== null}
                      onCheckedChange={(v) => toggle(groups.completeness!, v)}
                      aria-label="Data lengkap menjadi WARM aktif"
                    />
                  </label>
                </div>
                {!groups.completeness.aktif && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Dimatikan: COLD ↔ WARM tidak diubah otomatis. Anda mengubahnya sendiri.
                  </p>
                )}
              </section>
            )}

            {keywordCard('HOT', groups.hot)}
            {keywordCard('WARM', groups.warm)}
          </>
        )}
      </main>

      {editing && (
        <KeywordsSheet
          title={KEYWORD_CARDS[editing].sheetTitle}
          description="Berlaku untuk pesan masuk berikutnya."
          initial={editingRule ? keywordsOf(editingRule) : []}
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          onSave={(keywords) =>
            editingRule ? ruleActions.update(editingRule.id, { keywords }) : ruleActions.create(editing, keywords)
          }
          onSaved={reload}
        />
      )}
    </>
  )
}
