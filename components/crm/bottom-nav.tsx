'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { CalendarCheck, Columns3, Ellipsis, MessageCircle, Table2 } from 'lucide-react'
import { useCrm } from '@/lib/store'
import { dayDiffFromNow, getMockNow } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useUnreadChats } from './use-unread-chats'

const TABS = [
  { href: '/', label: 'Inbox', icon: MessageCircle, match: (p: string) => p === '/' },
  { href: '/hari-ini', label: 'Hari Ini', icon: CalendarCheck, match: (p: string) => p.startsWith('/hari-ini') },
  { href: '/pipeline', label: 'Pipeline', icon: Columns3, match: (p: string) => p.startsWith('/pipeline') },
  { href: '/rekap', label: 'Rekap', icon: Table2, match: (p: string) => p.startsWith('/rekap') },
  { href: '/lainnya', label: 'Lainnya', icon: Ellipsis, match: (p: string) => p.startsWith('/lainnya') },
]

export function BottomNav() {
  const pathname = usePathname()
  const { leads } = useCrm()
  // Inbox: data Supabase (Sesi 5b). Hari Ini: masih mock sampai Sesi 6.
  const unreadChats = useUnreadChats()
  const dueToday = leads.filter((l) => l.followUpAt && dayDiffFromNow(l.followUpAt, getMockNow()) <= 0).length

  const badges: Record<string, number> = { '/': unreadChats, '/hari-ini': dueToday }

  return (
    <nav
      aria-label="Navigasi utama"
      className="sticky bottom-0 z-30 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto grid max-w-[480px] grid-cols-5">
        {TABS.map((tab) => {
          const active = tab.match(pathname)
          const Icon = tab.icon
          const badge = badges[tab.href] ?? 0
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors',
                  active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span
                  className={cn(
                    'relative flex h-8 w-14 items-center justify-center rounded-full transition-colors',
                    active && 'bg-primary-soft',
                  )}
                >
                  <Icon className="size-6" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                  {badge > 0 && (
                    <span className="absolute -top-1 right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-bold text-primary-foreground">
                      {badge}
                      <span className="sr-only">
                        {tab.href === '/' ? ' chat belum dibaca' : ' follow-up jatuh tempo'}
                      </span>
                    </span>
                  )}
                </span>
                {tab.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
