'use client'

import Link from 'next/link'
import { ArrowLeft, CalendarClock } from 'lucide-react'
import { CategoryBadge } from '@/components/crm/badges'
import { LeadAvatar } from '@/components/crm/lead-avatar'
import type { ChatLead } from '@/lib/chat'
import { displayName, formatDateTimeShort, formatPhone } from '@/lib/format'

// 5a: kategori & tahap hanya ditampilkan. Ubah kategori/tahap = Sesi 5d.
// Follow-up: hanya yang pending terdekat (baca saja). Tambah/ubah = Sesi 6.
export function ChatHeader({ lead }: { lead: ChatLead }) {
  return (
    <header className="z-20 border-b bg-card">
      <div className="flex items-center gap-1 px-2 pt-2">
        <Link
          href="/"
          aria-label="Kembali ke Inbox"
          className="flex size-12 shrink-0 items-center justify-center rounded-xl hover:bg-muted"
        >
          <ArrowLeft className="size-6" aria-hidden />
        </Link>
        <LeadAvatar nama={lead.nama ?? ''} size="sm" />
        <div className="ml-2 min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold leading-tight">{displayName(lead)}</h1>
          <p className="truncate text-sm text-muted-foreground">
            {lead.nama?.trim() ? formatPhone(lead.noTelp) : 'Nama belum diketahui'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 px-4 pt-1 pb-3">
        <span className="flex h-12 items-center gap-1.5 px-1">
          <span className="sr-only">Kategori </span>
          <CategoryBadge kategori={lead.kategori} size="md" />
          {lead.kategoriOverride && <span className="text-xs font-medium text-muted-foreground">manual</span>}
        </span>
        <span className="ml-auto flex h-12 min-w-36 items-center rounded-xl border bg-background px-4 text-base font-semibold">
          <span className="font-normal text-muted-foreground">Tahap:&nbsp;</span>
          {lead.tahap}
        </span>
      </div>

      {lead.nextFollowUp && (
        <p className="flex min-h-12 w-full items-center gap-2 border-t bg-primary-soft px-4 py-2 text-sm text-accent-foreground">
          <CalendarClock className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            <span className="font-semibold">{formatDateTimeShort(lead.nextFollowUp.dueAt)}</span>
            {` · ${lead.nextFollowUp.label}`}
          </span>
        </p>
      )}
    </header>
  )
}
