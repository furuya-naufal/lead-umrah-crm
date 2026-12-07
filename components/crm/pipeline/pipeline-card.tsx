'use client'

import Link from 'next/link'
import { useDraggable } from '@dnd-kit/core'
import { ArrowRightLeft, GripVertical, Loader2, Users } from 'lucide-react'
import { CategoryBadge } from '@/components/crm/badges'
import { displayName } from '@/lib/format'
import type { PipelineCard as Card } from '@/lib/pipeline'
import { cn } from '@/lib/utils'

export function PipelineCardBody({ lead, dragging, saving }: { lead: Card; dragging?: boolean; saving?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-xl border bg-card shadow-soft',
        dragging && 'rotate-1 border-primary shadow-lg ring-2 ring-primary/30',
        saving && 'opacity-60',
      )}
    >
      <div className="flex items-start gap-2 px-3 pt-3">
        <h3 className="min-w-0 flex-1 truncate font-bold">{displayName(lead)}</h3>
        <CategoryBadge kategori={lead.kategori} />
      </div>
      {lead.saranHot && (
        <p className="px-3 pt-1.5">
          <span className="inline-flex h-6 items-center rounded-md border border-dashed border-hot-border px-2 text-xs font-semibold text-hot-foreground">
            Saran HOT
          </span>
        </p>
      )}
      <p className={cn('px-3 pt-1 text-sm', lead.paket ? 'text-foreground' : 'italic text-muted-foreground')}>
        {lead.paket ?? 'Paket belum dipilih'}
      </p>
      <p className="flex items-center gap-1.5 px-3 pb-3 pt-1 text-sm text-muted-foreground">
        {saving ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Menyimpan…
          </>
        ) : (
          <>
            <Users className="size-4" aria-hidden />
            {lead.jumlahPax ? `${lead.jumlahPax} orang` : 'Pax belum diisi'}
          </>
        )}
      </p>
    </div>
  )
}

export function PipelineCard({
  lead,
  onMove,
  locked,
  saving,
}: {
  lead: Card
  onMove: () => void
  /** Ada aksi pindah yang sedang berjalan → semua kartu terkunci sampai respons + muat ulang selesai. */
  locked: boolean
  /** Kartu inilah yang sedang disimpan. */
  saving: boolean
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: lead.id, data: { lead }, disabled: locked })
  const name = displayName(lead)

  return (
    <li ref={setNodeRef} className={cn('relative', isDragging && 'opacity-40')} aria-busy={saving}>
      <Link href={`/chat/${lead.id}`} className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <PipelineCardBody lead={lead} saving={saving} />
      </Link>
      <div className="flex gap-2 pt-1.5">
        <button
          type="button"
          {...listeners}
          {...attributes}
          disabled={locked}
          aria-label={`Seret ${name} ke tahap lain`}
          className="flex h-12 flex-1 cursor-grab touch-none items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-muted-foreground hover:bg-muted active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-50"
        >
          <GripVertical className="size-5" aria-hidden />
          Seret
        </button>
        <button
          type="button"
          onClick={onMove}
          disabled={locked}
          className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-primary hover:bg-primary-soft disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ArrowRightLeft className="size-4" aria-hidden />
          Pindah
          <span className="sr-only"> tahap {name}</span>
        </button>
      </div>
    </li>
  )
}
