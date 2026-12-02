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
import { formatDateTimeShort } from '@/lib/format'
import type { Activity, ActivityType } from '@/lib/types'

const ICONS: Record<ActivityType, LucideIcon> = {
  lead_masuk: UserPlus,
  pesan_masuk: ArrowDownLeft,
  pesan_keluar: ArrowUpRight,
  tahap: Columns3,
  kategori: Tag,
  follow_up: CalendarClock,
  data: FilePen,
}

export function ActivityLog({ activities }: { activities: Activity[] }) {
  const sorted = [...activities].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  if (sorted.length === 0) {
    return <p className="p-8 text-center text-muted-foreground">Belum ada aktivitas.</p>
  }
  return (
    <ol className="relative px-4 py-5">
      {sorted.map((a, i) => {
        const Icon = ICONS[a.type]
        return (
          <li key={a.id} className="relative flex gap-3 pb-5">
            {i < sorted.length - 1 && <span className="absolute top-10 bottom-0 left-5 w-px bg-border" aria-hidden />}
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border bg-card text-primary">
              <Icon className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 pt-1">
              <p className="leading-snug">{a.description}</p>
              <time dateTime={a.createdAt} className="text-sm text-muted-foreground">
                {formatDateTimeShort(a.createdAt)}
              </time>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
