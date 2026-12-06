'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { ArrowLeft, CalendarClock, ChevronDown, Pencil } from 'lucide-react'
import { CategoryBadge } from '@/components/crm/badges'
import { LeadAvatar } from '@/components/crm/lead-avatar'
import type { ChatLead } from '@/lib/chat'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import { displayName, formatDateTimeShort, formatPhone } from '@/lib/format'
import type { Kategori, Tahap } from '@/lib/types'
import { CategoryOverrideSheet } from './category-override-sheet'
import { leadActions, type ActionResult } from './lead-actions'
import { StageSheet } from './stage-sheet'

// 5d: ubah kategori (manual, alasan wajib) & tahap lewat Route Handler + log activities.
// Follow-up: hanya yang pending terdekat (baca saja). Tambah/ubah = Sesi 6.
export function ChatHeader({ lead, onChanged }: { lead: ChatLead; onChanged: () => Promise<void> }) {
  const [sheet, setSheet] = useState<'kategori' | 'tahap' | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const guard = useRef(createInFlightGuard())

  const openSheet = (s: 'kategori' | 'tahap' | null) => {
    setError(null)
    setSheet(s)
  }
  // Terkunci sampai respons + muat ulang selesai (tidak menunggu Realtime).
  const run = (action: () => Promise<ActionResult>) =>
    guard.current.run(async () => {
      setPending(true)
      setError(null)
      try {
        const res = await action()
        if (res.ok) {
          await onChanged()
          setSheet(null)
        } else setError(res.message)
      } finally {
        setPending(false)
      }
    })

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
        <button
          type="button"
          onClick={() => openSheet('kategori')}
          aria-label={`Kategori ${lead.kategori}${lead.kategoriOverride ? ' (manual)' : ''}. Ketuk untuk mengubah`}
          className="flex h-12 items-center gap-1.5 rounded-xl px-1 hover:bg-muted"
        >
          <CategoryBadge kategori={lead.kategori} size="md" />
          {lead.kategoriOverride && <span className="text-xs font-medium text-muted-foreground">manual</span>}
          <Pencil className="size-4 text-muted-foreground" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => openSheet('tahap')}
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

      {lead.nextFollowUp && (
        <p className="flex min-h-12 w-full items-center gap-2 border-t bg-primary-soft px-4 py-2 text-sm text-accent-foreground">
          <CalendarClock className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate">
            <span className="font-semibold">{formatDateTimeShort(lead.nextFollowUp.dueAt)}</span>
            {` · ${lead.nextFollowUp.label}`}
          </span>
        </p>
      )}

      <CategoryOverrideSheet
        current={lead.kategori as Kategori}
        open={sheet === 'kategori'}
        onOpenChange={(o) => !o && !pending && openSheet(null)}
        onSave={(kategori, alasan) => run(() => leadActions.setCategory(lead.id, kategori, alasan))}
        pending={pending}
        error={error}
      />
      <StageSheet
        current={lead.tahap as Tahap}
        open={sheet === 'tahap'}
        onOpenChange={(o) => !o && !pending && openSheet(null)}
        onPick={(tahap) => run(() => leadActions.setStage(lead.id, tahap))}
        pending={pending}
        error={error}
      />
    </header>
  )
}
