import Link from 'next/link'
import { Check, Clock, Loader2, SkipForward } from 'lucide-react'
import { CategoryBadge, StageChip } from '@/components/crm/badges'
import { LeadAvatar } from '@/components/crm/lead-avatar'
import { displayName, formatDateTimeShort, formatTime } from '@/lib/format'
import type { TodayItem } from '@/lib/followups/today'
import { cn } from '@/lib/utils'

// Tap area atas = buka Chat lead. Selesai / Lewati = aksi agen (sistem hanya mengingatkan,
// tidak mengirim pesan). `busy` = ada aksi berjalan di layar → semua tombol terkunci.
export function FollowUpCard({
  item,
  late,
  now,
  busy,
  pendingAction,
  onDone,
  onSkip,
}: {
  item: TodayItem
  late: boolean
  now: Date
  busy: boolean
  pendingAction: 'done' | 'skipped' | null
  onDone: () => void
  onSkip: () => void
}) {
  const name = displayName({ nama: item.nama, noTelp: item.noTelp })

  return (
    <li
      className={cn(
        'overflow-hidden rounded-xl border bg-card shadow-soft',
        late && 'border-l-4 border-l-hot-foreground',
      )}
    >
      <Link href={`/chat/${item.leadId}`} className="flex gap-3 p-4 hover:bg-muted/40">
        <LeadAvatar nama={item.nama ?? ''} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <h3 className="min-w-0 flex-1 truncate text-base font-bold">
              {name}
              <span className="sr-only"> — buka chat</span>
            </h3>
            <CategoryBadge kategori={item.kategori} />
          </div>
          <p
            className={cn(
              'mt-0.5 flex items-center gap-1.5 text-sm font-semibold tabular-nums',
              late ? 'text-hot-foreground' : 'text-primary',
            )}
          >
            <Clock className="size-4" aria-hidden />
            <time dateTime={item.dueAt}>
              {late ? `Terlambat · ${formatDateTimeShort(item.dueAt, now)}` : formatTime(item.dueAt)}
            </time>
            <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{item.label}</span>
          </p>
          <p className="mt-2 text-pretty leading-snug">{item.note}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <StageChip tahap={item.tahap} />
            {item.paket && <span className="text-sm text-muted-foreground">{item.paket}</span>}
          </div>
        </div>
      </Link>
      <div className="grid grid-cols-2 gap-2 border-t bg-muted/40 p-3">
        <button
          type="button"
          disabled={busy}
          onClick={onSkip}
          className="flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-border bg-card font-semibold hover:bg-muted disabled:opacity-60"
        >
          {pendingAction === 'skipped' ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <SkipForward className="size-5" aria-hidden />}
          Lewati
          <span className="sr-only"> follow-up {name}</span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onDone}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {pendingAction === 'done' ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Check className="size-5" aria-hidden />}
          Selesai
          <span className="sr-only"> follow-up {name}</span>
        </button>
      </div>
    </li>
  )
}
