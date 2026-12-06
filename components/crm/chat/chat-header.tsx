'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { ArrowLeft, CalendarClock, CalendarPlus, Check, ChevronDown, Loader2, Pencil, SkipForward } from 'lucide-react'
import { CategoryBadge } from '@/components/crm/badges'
import { LeadAvatar } from '@/components/crm/lead-avatar'
import type { ChatLead } from '@/lib/chat'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import { displayName, formatDateTimeShort, formatPhone } from '@/lib/format'
import type { Kategori, Tahap } from '@/lib/types'
import { AddFollowUpSheet } from '@/components/crm/today/add-follow-up-sheet'
import { followUpActions } from '@/components/crm/today/follow-up-actions'
import { notifyFollowUpsChanged } from '@/components/crm/today/followup-events'
import { CategoryOverrideSheet } from './category-override-sheet'
import { leadActions, type ActionResult } from './lead-actions'
import { StageSheet } from './stage-sheet'

// 5d: ubah kategori (manual, alasan wajib) & tahap lewat Route Handler + log activities.
// Follow-up (Sesi 6d): yang pending terdekat + Selesai / Lewati, dan Tambah follow-up manual.
// Tidak ada edit/hapus follow-up (keputusan 6 Des). Sistem hanya mengingatkan.
export function ChatHeader({ lead, onChanged }: { lead: ChatLead; onChanged: () => Promise<void> }) {
  const [sheet, setSheet] = useState<'kategori' | 'tahap' | null>(null)
  const [pending, setPending] = useState(false)
  const [pendingFu, setPendingFu] = useState<'done' | 'skipped' | null>(null)
  const [addOpen, setAddOpen] = useState(false)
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

  // Selesai / Lewati untuk follow-up pending terdekat. Terkunci sampai respons + muat ulang selesai.
  const resolveFollowUp = (action: 'done' | 'skipped') => {
    const fu = lead.nextFollowUp
    if (!fu) return
    return run(async () => {
      setPendingFu(action)
      try {
        const res = await followUpActions.setStatus(fu.id, action)
        if (res.ok) notifyFollowUpsChanged()
        else await onChanged() // mis. 409 (sudah berubah): muat ulang supaya strip tidak basi
        return res
      } finally {
        setPendingFu(null)
      }
    })
  }
  // Lead Closing/Batal: server menolak follow-up baru, jadi tombolnya disembunyikan.
  const canAddFollowUp = lead.tahap !== 'Closing' && lead.tahap !== 'Batal'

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

      {(lead.nextFollowUp || canAddFollowUp) && (
        <section aria-label="Follow-up" className="border-t bg-primary-soft px-4 py-2 text-accent-foreground">
          <p className="flex min-h-8 items-center gap-2 text-sm">
            <CalendarClock className="size-4 shrink-0" aria-hidden />
            {lead.nextFollowUp ? (
              <span className="min-w-0 flex-1 truncate">
                <span className="font-semibold">{formatDateTimeShort(lead.nextFollowUp.dueAt)}</span>
                {` · ${lead.nextFollowUp.label}`}
              </span>
            ) : (
              <span className="min-w-0 flex-1">Belum ada follow-up terjadwal</span>
            )}
          </p>
          {error && sheet === null && !addOpen && (
            <p role="alert" className="mt-1 text-sm font-medium text-destructive">
              {error}
            </p>
          )}
          <div className={lead.nextFollowUp ? 'mt-1 grid grid-cols-3 gap-2' : 'mt-1 grid grid-cols-1 gap-2'}>
            {lead.nextFollowUp && (
              <>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => resolveFollowUp('skipped')}
                  className="flex h-12 items-center justify-center gap-1.5 rounded-xl border-2 border-border bg-card text-sm font-semibold hover:bg-muted disabled:opacity-60"
                >
                  {pendingFu === 'skipped' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <SkipForward className="size-4" aria-hidden />}
                  Lewati
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => resolveFollowUp('done')}
                  className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                >
                  {pendingFu === 'done' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />}
                  Selesai
                </button>
              </>
            )}
            {canAddFollowUp && (
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setError(null)
                  setAddOpen(true)
                }}
                className="flex h-12 items-center justify-center gap-1.5 rounded-xl border-2 border-primary bg-card text-sm font-semibold text-primary hover:bg-primary-soft disabled:opacity-60"
              >
                <CalendarPlus className="size-4" aria-hidden />
                {lead.nextFollowUp ? 'Tambah' : 'Tambah follow-up'}
              </button>
            )}
          </div>
        </section>
      )}

      <AddFollowUpSheet
        leadId={lead.id}
        leadName={displayName(lead)}
        open={addOpen}
        onOpenChange={setAddOpen}
        onAdded={onChanged}
      />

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
