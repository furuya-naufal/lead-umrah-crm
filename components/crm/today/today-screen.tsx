'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { AlertTriangle, CalendarCheck, CalendarClock, Sunrise } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { AppTopBar } from '@/components/crm/app-top-bar'
import { EmptyState } from '@/components/crm/state-views'
import { dayDiffFromNow, getMockNow } from '@/lib/format'
import { useCrm } from '@/lib/store'
import type { Lead } from '@/lib/types'
import { cn } from '@/lib/utils'
import { FollowUpCard } from './follow-up-card'

type GroupKey = 'terlambat' | 'hari-ini' | 'besok'

const GROUPS: { key: GroupKey; title: string; icon: LucideIcon; empty: string }[] = [
  { key: 'terlambat', title: 'Terlambat', icon: AlertTriangle, empty: 'Tidak ada follow-up yang terlambat.' },
  { key: 'hari-ini', title: 'Hari Ini', icon: CalendarCheck, empty: 'Tidak ada follow-up untuk hari ini.' },
  { key: 'besok', title: 'Besok', icon: Sunrise, empty: 'Belum ada follow-up untuk besok.' },
]

function groupOf(lead: Lead): GroupKey | null {
  if (!lead.followUpAt) return null
  const diff = dayDiffFromNow(lead.followUpAt, getMockNow())
  if (diff < 0) return 'terlambat'
  if (diff === 0) return 'hari-ini'
  if (diff === 1) return 'besok'
  return null
}

interface Undo {
  lead: Lead
}

export function TodayScreen() {
  const { leads, completeFollowUp, scheduleFollowUp } = useCrm()
  const [undo, setUndo] = useState<Undo | null>(null)

  useEffect(() => {
    if (!undo) return
    const t = setTimeout(() => setUndo(null), 6000)
    return () => clearTimeout(t)
  }, [undo])

  const grouped: Record<GroupKey, Lead[]> = { terlambat: [], 'hari-ini': [], besok: [] }
  for (const lead of leads) {
    const g = groupOf(lead)
    if (g) grouped[g].push(lead)
  }
  for (const list of Object.values(grouped)) {
    list.sort((a, b) => (a.followUpAt ?? '').localeCompare(b.followUpAt ?? ''))
  }
  const pendingNow = grouped.terlambat.length + grouped['hari-ini'].length
  const total = pendingNow + grouped.besok.length

  function handleDone(lead: Lead) {
    completeFollowUp(lead.id)
    setUndo({ lead })
  }

  function handleUndo() {
    if (!undo?.lead.followUpAt) return
    scheduleFollowUp(undo.lead.id, undo.lead.followUpAt, undo.lead.followUpNote ?? '')
    setUndo(null)
  }

  return (
    <>
      <AppTopBar
        title="Hari Ini"
        subtitle={pendingNow > 0 ? `${pendingNow} follow-up perlu dikerjakan` : 'Semua follow-up beres'}
      />

      <main className="flex-1 pb-28">
        {total === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="Tidak ada follow-up"
            description="Jadwalkan follow-up dari halaman chat, nanti muncul di sini."
            action={
              <Link href="/" className="flex h-12 items-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground">
                Buka Inbox
              </Link>
            }
          />
        ) : (
          <>
            <nav aria-label="Ringkasan follow-up" className="grid grid-cols-3 gap-2 px-4 pt-4">
              {GROUPS.map((g) => {
                const count = grouped[g.key].length
                const late = g.key === 'terlambat' && count > 0
                return (
                  <a
                    key={g.key}
                    href={`#${g.key}`}
                    className={cn(
                      'flex min-h-16 flex-col justify-center rounded-xl border bg-card px-3 py-2 shadow-soft',
                      late && 'border-hot-border bg-hot',
                    )}
                  >
                    <span className={cn('text-2xl font-bold tabular-nums', late ? 'text-hot-foreground' : 'text-foreground')}>
                      {count}
                    </span>
                    <span className={cn('text-sm font-medium', late ? 'text-hot-foreground' : 'text-muted-foreground')}>
                      {g.title}
                    </span>
                  </a>
                )
              })}
            </nav>

            {GROUPS.map((g) => {
              const list = grouped[g.key]
              const late = g.key === 'terlambat'
              const Icon = g.icon
              return (
                <section key={g.key} id={g.key} aria-labelledby={`${g.key}-title`} className="scroll-mt-20 px-4 pt-6">
                  <h2
                    id={`${g.key}-title`}
                    className={cn(
                      'mb-3 flex items-center gap-2 text-lg font-bold',
                      late && list.length > 0 && 'text-hot-foreground',
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                    {g.title}
                    <span className="text-base font-medium text-muted-foreground">({list.length})</span>
                  </h2>
                  {list.length === 0 ? (
                    <p className="rounded-xl border border-dashed bg-card/60 px-4 py-4 text-muted-foreground">{g.empty}</p>
                  ) : (
                    <ul className="flex flex-col gap-3">
                      {list.map((lead) => (
                        <FollowUpCard key={lead.id} lead={lead} late={late} onDone={() => handleDone(lead)} />
                      ))}
                    </ul>
                  )}
                </section>
              )
            })}
          </>
        )}
      </main>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-40 mx-auto w-full max-w-[480px] px-4">
        {undo && (
          <div className="pointer-events-auto flex items-center gap-3 rounded-xl bg-foreground py-2 pl-4 pr-2 text-background shadow-lg">
            <p className="min-w-0 flex-1 text-sm">
              Follow-up <span className="font-semibold">{undo.lead.nama || 'calon jamaah'}</span> selesai
            </p>
            <button
              type="button"
              onClick={handleUndo}
              className="h-12 shrink-0 rounded-lg px-4 font-semibold text-primary-soft hover:bg-background/10"
            >
              Batalkan
            </button>
          </div>
        )}
      </div>
    </>
  )
}
