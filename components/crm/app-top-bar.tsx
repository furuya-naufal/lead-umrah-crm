'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowLeft, Search } from 'lucide-react'
import { GlobalSearchSheet } from './global-search-sheet'

export function AppTopBar({
  title,
  subtitle,
  backHref,
  actions,
  showSearch = true,
}: {
  title: string
  subtitle?: string
  backHref?: string
  actions?: React.ReactNode
  showSearch?: boolean
}) {
  const [searchOpen, setSearchOpen] = useState(false)

  return (
    <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
      <div className="flex h-16 items-center gap-1 px-2">
        {backHref ? (
          <Link
            href={backHref}
            aria-label="Kembali"
            className="flex size-12 shrink-0 items-center justify-center rounded-xl hover:bg-muted"
          >
            <ArrowLeft className="size-6" aria-hidden />
          </Link>
        ) : (
          <span className="w-2" aria-hidden />
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl font-bold leading-tight">{title}</h1>
          {subtitle && <p className="truncate text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {actions}
        {showSearch && (
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Cari calon jamaah"
            className="flex size-12 shrink-0 items-center justify-center rounded-xl hover:bg-muted"
          >
            <Search className="size-6" aria-hidden />
          </button>
        )}
      </div>
      {showSearch && <GlobalSearchSheet open={searchOpen} onOpenChange={setSearchOpen} />}
    </header>
  )
}
