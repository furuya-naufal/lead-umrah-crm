import Link from 'next/link'
import { CheckCheck } from 'lucide-react'
import { CategoryBadge, StageChip } from '@/components/crm/badges'
import { LeadAvatar } from '@/components/crm/lead-avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { formatListTime, formatPhone } from '@/lib/format'
import type { InboxItem } from '@/lib/inbox'
import { cn } from '@/lib/utils'

export function InboxRow({ lead }: { lead: InboxItem }) {
  const unread = lead.unreadCount > 0
  const name = lead.nama?.trim() || formatPhone(lead.noTelp)
  return (
    <li>
      <Link
        href={`/chat/${lead.id}`}
        className="flex gap-3 bg-card px-4 py-3.5 transition-colors hover:bg-muted active:bg-muted"
      >
        <LeadAvatar nama={lead.nama ?? ''} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <h2 className={cn('min-w-0 flex-1 truncate text-base', unread ? 'font-bold' : 'font-semibold')}>
              {name}
            </h2>
            <time
              dateTime={lead.lastMessageAt}
              className={cn('shrink-0 text-sm tabular-nums', unread ? 'font-semibold text-primary' : 'text-muted-foreground')}
            >
              {formatListTime(lead.lastMessageAt)}
            </time>
          </div>
          <div className="mt-0.5 flex items-center gap-2">
            <p className={cn('min-w-0 flex-1 truncate', unread ? 'font-medium text-foreground' : 'text-muted-foreground')}>
              {lead.lastMessageDirection === 'out' && (
                <>
                  <CheckCheck className="mr-1 inline size-4 -translate-y-px text-primary" aria-hidden />
                  <span className="sr-only">Anda: </span>
                </>
              )}
              {lead.lastMessage}
            </p>
            {unread && (
              <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground">
                {lead.unreadCount}
                <span className="sr-only"> pesan belum dibaca</span>
              </span>
            )}
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            <CategoryBadge kategori={lead.kategori} />
            <StageChip tahap={lead.tahap} />
            {lead.saranHot && (
              <span className="inline-flex h-6 shrink-0 items-center rounded-md border border-dashed border-hot-border px-2 text-xs font-semibold text-hot-foreground">
                Saran HOT
              </span>
            )}
            {lead.lastMessageDirection === 'in' && !unread && (
              <span className="text-xs font-medium text-hot-foreground">Belum dibalas</span>
            )}
          </div>
        </div>
      </Link>
    </li>
  )
}

export function InboxRowSkeleton() {
  return (
    <li className="flex gap-3 border-b bg-card px-4 py-3.5">
      <Skeleton className="size-12 rounded-full" />
      <div className="flex-1 space-y-2 pt-1">
        <div className="flex justify-between">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-4 w-10" />
        </div>
        <Skeleton className="h-4 w-11/12" />
        <div className="flex gap-1.5">
          <Skeleton className="h-6 w-16 rounded-full" />
          <Skeleton className="h-6 w-20" />
        </div>
      </div>
    </li>
  )
}
