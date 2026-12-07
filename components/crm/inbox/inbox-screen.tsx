'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ChevronRight, Flame, Inbox, MessageCircleOff, Plus, X } from 'lucide-react'
import { AppTopBar } from '@/components/crm/app-top-bar'
import { EmptyState, ErrorState } from '@/components/crm/state-views'
import { Button } from '@/components/ui/button'
import type { DemoState } from '@/lib/demo-state'
import {
  countByFilter,
  countSaranHot,
  INBOX_FILTERS as FILTERS,
  matchesFilter,
  type InboxFilter as Filter,
} from '@/lib/inbox'
import { cn } from '@/lib/utils'
import { AddLeadSheet } from './add-lead-sheet'
import { InboxRow, InboxRowSkeleton } from './inbox-row'
import { useInbox } from './use-inbox'

export function InboxScreen({ demoState }: { demoState?: DemoState }) {
  const router = useRouter()
  const { state, retry } = useInbox()
  const [filter, setFilter] = useState<Filter>('Semua')
  /** Tap ringkasan "X lead bisa masuk HOT" → hanya lead Saran HOT (tap lagi untuk kembali). */
  const [onlySaranHot, setOnlySaranHot] = useState(false)
  const [addOpen, setAddOpen] = useState(false)

  // ?state=loading|error|empty tetap dipakai untuk showcase tampilan (dari v0).
  const view = demoState ?? (state.status === 'ready' ? undefined : state.status)
  const sorted = demoState === 'empty' || state.status !== 'ready' ? [] : state.items
  const counts = countByFilter(sorted)
  const saranHotCount = countSaranHot(sorted)
  const showingSaranHot = onlySaranHot && saranHotCount > 0
  const visible = showingSaranHot ? sorted.filter((l) => l.saranHot) : sorted.filter((l) => matchesFilter(l, filter))
  const unread = sorted.reduce((sum, l) => sum + (l.unreadCount > 0 ? 1 : 0), 0)

  return (
    <>
      <AppTopBar
        title="Inbox"
        subtitle={view ? undefined : unread > 0 ? `${unread} chat belum dibaca` : 'Semua chat sudah dibaca'}
        actions={
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="flex h-12 shrink-0 items-center gap-1 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground"
          >
            <Plus className="size-5" aria-hidden />
            Lead
          </button>
        }
      />
      <AddLeadSheet open={addOpen} onOpenChange={setAddOpen} />

      <div
        role="toolbar"
        aria-label="Filter chat"
        className="no-scrollbar sticky top-16 z-20 flex gap-2 overflow-x-auto border-b bg-background px-4 py-3"
      >
        {FILTERS.map((f) => {
          const active = !showingSaranHot && filter === f
          return (
            <button
              key={f}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setFilter(f)
                setOnlySaranHot(false)
              }}
              className={cn(
                'flex h-12 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors',
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-foreground hover:bg-muted',
              )}
            >
              {f}
              {!view && (
                <span
                  className={cn(
                    'rounded-full px-1.5 text-xs tabular-nums',
                    active ? 'bg-primary-foreground/20' : 'bg-muted text-muted-foreground',
                  )}
                >
                  {counts[f]}
                </span>
              )}
            </button>
          )
        })}
      </div>

      <main className="flex-1">
        {!view && saranHotCount > 0 && (
          <button
            type="button"
            aria-pressed={showingSaranHot}
            onClick={() => setOnlySaranHot((v) => !v)}
            className="flex min-h-14 w-full items-center gap-2 border-b border-dashed border-hot-border bg-hot/40 px-4 py-2 text-left text-hot-foreground"
          >
            <Flame className="size-5 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">
                {showingSaranHot ? `Menampilkan ${saranHotCount} lead Saran HOT` : `${saranHotCount} lead bisa masuk HOT`}
              </span>
              <span className="block text-xs text-foreground">
                {showingSaranHot ? 'Ketuk untuk kembali ke semua chat' : 'Ada request khusus. Buka chat untuk memutuskan.'}
              </span>
            </span>
            {showingSaranHot ? <X className="size-5 shrink-0" aria-hidden /> : <ChevronRight className="size-5 shrink-0" aria-hidden />}
          </button>
        )}
        {view === 'loading' ? (
          <ul aria-busy="true" aria-label="Memuat chat">
            {Array.from({ length: 7 }, (_, i) => (
              <InboxRowSkeleton key={i} />
            ))}
          </ul>
        ) : view === 'error' ? (
          <ErrorState
            title="Chat gagal dimuat"
            description="Koneksi ke WhatsApp sedang bermasalah. Periksa internet Anda, lalu coba lagi."
            onRetry={demoState ? () => router.replace('/') : retry}
          />
        ) : sorted.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="Belum ada chat masuk"
            description="Chat dari calon jamaah akan muncul di sini begitu mereka menghubungi nomor WhatsApp Anda."
            action={
              <Button size="xl" onClick={() => router.push('/lainnya/simulator')}>
                Coba Mode Demo
              </Button>
            }
          />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={MessageCircleOff}
            title="Tidak ada chat di filter ini"
            description={
              filter === 'Belum dibalas'
                ? 'Mantap, semua chat sudah Anda balas.'
                : `Belum ada calon jamaah dengan kategori ${filter}.`
            }
            action={
              <Button size="xl" variant="outline" onClick={() => setFilter('Semua')}>
                Lihat semua chat
              </Button>
            }
          />
        ) : (
          <ul className="divide-y">
            {visible.map((lead) => (
              <InboxRow key={lead.id} lead={lead} />
            ))}
          </ul>
        )}
      </main>
    </>
  )
}
