'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { AlertTriangle, CalendarCheck, CalendarClock, Sunrise } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { AppTopBar } from '@/components/crm/app-top-bar'
import { EmptyState, ErrorState } from '@/components/crm/state-views'
import { countDue, type FollowUpGroup } from '@/lib/followups/jakarta'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import { cn } from '@/lib/utils'
import { AddFollowUpButton } from './add-follow-up-button'
import { FollowUpCard } from './follow-up-card'
import { followUpActions } from './follow-up-actions'
import { notifyFollowUpsChanged } from './followup-events'
import { useToday } from './use-today'

const GROUPS: { key: FollowUpGroup; title: string; icon: LucideIcon; empty: string }[] = [
  { key: 'terlambat', title: 'Terlambat', icon: AlertTriangle, empty: 'Tidak ada follow-up yang terlambat.' },
  { key: 'hari-ini', title: 'Hari Ini', icon: CalendarCheck, empty: 'Tidak ada follow-up untuk hari ini.' },
  { key: 'besok', title: 'Besok', icon: Sunrise, empty: 'Belum ada follow-up untuk besok.' },
]

export function TodayScreen() {
  const { state, retry, reload } = useToday()
  const [pending, setPending] = useState<{ id: string; action: 'done' | 'skipped' } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const guard = useRef(createInFlightGuard())

  // Selesai / Lewati final (tanpa undo). Terkunci sampai respons + muat ulang selesai; setelah
  // berhasil layar langsung memuat ulang (tidak menunggu Realtime) dan badge ikut dihitung ulang.
  // Gagal (mis. 409 sudah berubah) → pesan tampil, layar tetap dimuat ulang supaya tidak basi.
  const act = (id: string, action: 'done' | 'skipped') =>
    guard.current.run(async () => {
      setPending({ id, action })
      setError(null)
      try {
        const res = await followUpActions.setStatus(id, action)
        if (!res.ok) setError(res.message)
        await reload()
        notifyFollowUpsChanged()
      } finally {
        setPending(null)
      }
    })

  if (state.status === 'loading') {
    return (
      <>
        <AppTopBar title="Hari Ini" subtitle="Memuat…" />
        <main className="flex-1 px-4 pb-28 pt-4" aria-busy="true" aria-label="Memuat follow-up">
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
          <div className="mt-6 flex flex-col gap-3">
            {[0, 1].map((i) => (
              <div key={i} className="h-40 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        </main>
      </>
    )
  }

  if (state.status === 'error') {
    return (
      <>
        <AppTopBar title="Hari Ini" />
        <main className="flex-1 pb-28">
          <ErrorState onRetry={retry} />
        </main>
      </>
    )
  }

  const { groups, now } = state
  const pendingNow = countDue(groups)
  const total = pendingNow + groups.besok.length

  return (
    <>
      <AppTopBar
        title="Hari Ini"
        subtitle={pendingNow > 0 ? `${pendingNow} follow-up perlu dikerjakan` : 'Semua follow-up beres'}
      />

      <main className="flex-1 pb-28">
        <div className="px-4 pt-4">
          <AddFollowUpButton onAdded={reload} />
        </div>

        {error && (
          <p role="alert" className="mx-4 mt-4 rounded-xl border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive">
            {error}
          </p>
        )}

        {total === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="Tidak ada follow-up"
            description="Pengingat otomatis (hari ke-3, 5, 7) muncul di sini. Anda juga bisa menjadwalkan sendiri lewat tombol Tambah follow-up di atas."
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
                const count = groups[g.key].length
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
              const list = groups[g.key]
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
                      {list.map((item) => (
                        <FollowUpCard
                          key={item.id}
                          item={item}
                          late={late}
                          now={now}
                          busy={pending !== null}
                          pendingAction={pending?.id === item.id ? pending.action : null}
                          onDone={() => act(item.id, 'done')}
                          onSkip={() => act(item.id, 'skipped')}
                        />
                      ))}
                    </ul>
                  )}
                </section>
              )
            })}
          </>
        )}
      </main>
    </>
  )
}
