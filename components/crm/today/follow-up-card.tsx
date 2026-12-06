import Link from 'next/link'
import { Check, Clock, MessageCircle } from 'lucide-react'
import { CategoryBadge, StageChip } from '@/components/crm/badges'
import { LeadAvatar } from '@/components/crm/lead-avatar'
import { displayName, formatDateTimeShort, formatTime, getMockNow } from '@/lib/format'
import type { Lead } from '@/lib/types'
import { cn } from '@/lib/utils'

export function FollowUpCard({ lead, late, onDone }: { lead: Lead; late: boolean; onDone: () => void }) {
  const at = lead.followUpAt!
  const note = lead.followUpNote?.trim() || lead.keterangan.trim() || 'Tanyakan kabar dan lanjutkan obrolan.'
  const name = displayName(lead)

  return (
    <li
      className={cn(
        'overflow-hidden rounded-xl border bg-card shadow-soft',
        late && 'border-l-4 border-l-hot-foreground',
      )}
    >
      <div className="flex gap-3 p-4">
        <LeadAvatar nama={lead.nama} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <h3 className="min-w-0 flex-1 truncate text-base font-bold">{name}</h3>
            <CategoryBadge kategori={lead.kategori} />
          </div>
          <p
            className={cn(
              'mt-0.5 flex items-center gap-1.5 text-sm font-semibold tabular-nums',
              late ? 'text-hot-foreground' : 'text-primary',
            )}
          >
            <Clock className="size-4" aria-hidden />
            <time dateTime={at}>{late ? `Terlambat · ${formatDateTimeShort(at, getMockNow())}` : formatTime(at)}</time>
          </p>
          <p className="mt-2 text-pretty leading-snug">{note}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <StageChip tahap={lead.tahap} />
            {lead.jenisPaket && <span className="text-sm text-muted-foreground">{lead.jenisPaket}</span>}
          </div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t bg-muted/40 p-3">
        <Link
          href={`/chat/${lead.id}`}
          className="flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-primary bg-card font-semibold text-primary hover:bg-primary-soft"
        >
          <MessageCircle className="size-5" aria-hidden />
          Buka Chat
          <span className="sr-only"> dengan {name}</span>
        </Link>
        <button
          type="button"
          onClick={onDone}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground hover:bg-primary/90"
        >
          <Check className="size-5" aria-hidden />
          Selesai
          <span className="sr-only"> follow-up {name}</span>
        </button>
      </div>
    </li>
  )
}
