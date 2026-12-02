'use client'

import Link from 'next/link'
import { useDraggable } from '@dnd-kit/core'
import { ArrowRightLeft, GripVertical, Users } from 'lucide-react'
import { CategoryBadge } from '@/components/crm/badges'
import { displayName } from '@/lib/format'
import type { Lead } from '@/lib/types'
import { cn } from '@/lib/utils'

export function PipelineCardBody({ lead, dragging }: { lead: Lead; dragging?: boolean }) {
  return (
    <div
      className={cn(
        'rounded-xl border bg-card shadow-soft',
        dragging && 'rotate-1 border-primary shadow-lg ring-2 ring-primary/30',
      )}
    >
      <div className="flex items-start gap-2 px-3 pt-3">
        <h3 className="min-w-0 flex-1 truncate font-bold">{displayName(lead)}</h3>
        <CategoryBadge kategori={lead.kategori} />
      </div>
      <p className={cn('px-3 pt-1 text-sm', lead.jenisPaket ? 'text-foreground' : 'italic text-muted-foreground')}>
        {lead.jenisPaket ?? 'Paket belum dipilih'}
      </p>
      <p className="flex items-center gap-1.5 px-3 pb-3 pt-1 text-sm text-muted-foreground">
        <Users className="size-4" aria-hidden />
        {lead.jumlahPax ? `${lead.jumlahPax} orang` : 'Pax belum diisi'}
      </p>
    </div>
  )
}

export function PipelineCard({ lead, onMove }: { lead: Lead; onMove: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: lead.id, data: { lead } })
  const name = displayName(lead)

  return (
    <li ref={setNodeRef} className={cn('relative', isDragging && 'opacity-40')}>
      <Link href={`/chat/${lead.id}`} className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
        <PipelineCardBody lead={lead} />
      </Link>
      <div className="flex gap-2 pt-1.5">
        <button
          type="button"
          {...listeners}
          {...attributes}
          aria-label={`Seret ${name} ke tahap lain`}
          className="flex h-12 flex-1 cursor-grab touch-none items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-muted-foreground hover:bg-muted active:cursor-grabbing"
        >
          <GripVertical className="size-5" aria-hidden />
          Seret
        </button>
        <button
          type="button"
          onClick={onMove}
          className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-primary hover:bg-primary-soft"
        >
          <ArrowRightLeft className="size-4" aria-hidden />
          Pindah
          <span className="sr-only"> tahap {name}</span>
        </button>
      </div>
    </li>
  )
}
