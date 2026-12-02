'use client'

import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { BottomNav } from './bottom-nav'

export function TabsShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const wide = pathname.startsWith('/rekap')

  return (
    <div
      className={cn(
        'mx-auto flex min-h-dvh w-full flex-col bg-background shadow-soft',
        wide ? 'max-w-6xl' : 'max-w-[480px]',
      )}
    >
      <div className="flex flex-1 flex-col">{children}</div>
      <BottomNav />
    </div>
  )
}
