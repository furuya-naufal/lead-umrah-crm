import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Columns3,
  FilePen,
  Tag,
  UserPlus,
  type LucideIcon,
} from 'lucide-react'
import type { ActivityIcon, ChatActivity } from '@/lib/chat'
import { formatDateTimeShort } from '@/lib/format'

const ICONS: Record<ActivityIcon, LucideIcon> = {
  lead: UserPlus,
  in: ArrowDownLeft,
  out: ArrowUpRight,
  tahap: Columns3,
  kategori: Tag,
  followup: CalendarClock,
  data: FilePen,
}

/** `activities` sudah urut terbaru di atas (buildActivities). */
export function ActivityLog({ activities }: { activities: ChatActivity[] }) {
  if (activities.length === 0) {
    return <p className="p-8 text-center text-muted-foreground">Belum ada aktivitas.</p>
  }
  const now = new Date()
  return (
    <ol className="relative px-4 py-5">
      {activities.map((a, i) => {
        const Icon = ICONS[a.icon]
        return (
          <li key={a.id} className="relative flex gap-3 pb-5">
            {i < activities.length - 1 && <span className="absolute top-10 bottom-0 left-5 w-px bg-border" aria-hidden />}
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border bg-card text-primary">
              <Icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 pt-1">
              <p className="leading-snug">{a.description}</p>
              <time dateTime={a.createdAt} className="text-sm text-muted-foreground">
                {formatDateTimeShort(a.createdAt, now)}
              </time>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
