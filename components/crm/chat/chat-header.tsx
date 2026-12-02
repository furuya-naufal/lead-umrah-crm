'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowLeft, CalendarClock, ChevronDown, Pencil } from 'lucide-react'
import { CategoryBadge } from '@/components/crm/badges'
import { LeadAvatar } from '@/components/crm/lead-avatar'
import { displayName, formatDateTimeShort, formatPhone } from '@/lib/format'
import type { Lead } from '@/lib/types'
import { cn } from '@/lib/utils'
import { CategoryOverrideSheet } from './category-override-sheet'
import { FollowUpSheet } from './follow-up-sheet'
import { StageSheet } from './stage-sheet'

export function ChatHeader({ lead }: { lead: Lead }) {
  const [sheet, setSheet] = useState<'kategori' | 'tahap' | 'followup' | null>(null)
  const close = (open: boolean) => !open && setSheet(null)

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
        <LeadAvatar nama={lead.nama} size="sm" />
        <div className="ml-2 min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold leading-tight">{displayName(lead)}</h1>
          <p className="truncate text-sm text-muted-foreground">
            {lead.nama ? formatPhone(lead.noTelp) : 'Nama belum diketahui'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSheet('followup')}
          aria-label={lead.followUpAt ? `Follow-up: ${formatDateTimeShort(lead.followUpAt)}. Ubah jadwal` : 'Jadwalkan follow-up'}
          className={cn(
            'relative flex size-12 shrink-0 items-center justify-center rounded-xl hover:bg-muted',
            lead.followUpAt && 'text-primary',
          )}
        >
          <CalendarClock className="size-6" aria-hidden />
          {lead.followUpAt && <span className="absolute top-2.5 right-2.5 size-2.5 rounded-full bg-primary ring-2 ring-card" aria-hidden />}
        </button>
      </div>

      <div className="flex items-center gap-2 px-4 pt-1 pb-3">
        <button
          type="button"
          onClick={() => setSheet('kategori')}
          aria-label={`Kategori ${lead.kategori}. Ketuk untuk mengubah`}
          className="flex h-12 items-center gap-1.5 rounded-xl px-1 hover:bg-muted"
        >
          <CategoryBadge kategori={lead.kategori} size="md" />
          {lead.kategoriOverride && <span className="text-xs font-medium text-muted-foreground">manual</span>}
          <Pencil className="size-4 text-muted-foreground" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => setSheet('tahap')}
          aria-label={`Tahap ${lead.tahap}. Ketuk untuk mengubah`}
          className="ml-auto flex h-12 min-w-36 items-center justify-between gap-2 rounded-xl border bg-background px-4 text-base font-semibold hover:bg-muted"
        >
          <span>
            <span className="font-normal text-muted-foreground">Tahap: </span>
            {lead.tahap}
          </span>
          <ChevronDown className="size-5 text-muted-foreground" aria-hidden />
        </button>
      </div>

      {lead.followUpAt && (
        <button
          type="button"
          onClick={() => setSheet('followup')}
          className="flex min-h-12 w-full items-center gap-2 border-t bg-primary-soft px-4 py-2 text-left text-sm text-accent-foreground"
        >
          <CalendarClock className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            <span className="font-semibold">Follow-up {formatDateTimeShort(lead.followUpAt)}</span>
            {lead.followUpNote && ` · ${lead.followUpNote}`}
          </span>
          <span className="font-semibold underline underline-offset-2">Ubah</span>
        </button>
      )}

      <CategoryOverrideSheet lead={lead} open={sheet === 'kategori'} onOpenChange={close} />
      <StageSheet lead={lead} open={sheet === 'tahap'} onOpenChange={close} />
      <FollowUpSheet lead={lead} open={sheet === 'followup'} onOpenChange={close} />
    </header>
  )
}
