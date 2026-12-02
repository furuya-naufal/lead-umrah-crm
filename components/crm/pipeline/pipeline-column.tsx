'use client'

import { useDroppable } from '@dnd-kit/core'
import type { Lead, Tahap } from '@/lib/types'
import { cn } from '@/lib/utils'
import { PipelineCard } from './pipeline-card'

export function PipelineColumn({
  tahap,
  hint,
  leads,
  onMove,
}: {
  tahap: Tahap
  hint: string
  leads: Lead[]
  onMove: (lead: Lead) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: tahap })
  const muted = tahap === 'Batal'

  return (
    <section
      ref={setNodeRef}
      aria-labelledby={`col-${tahap}`}
      className={cn(
        'flex w-[272px] shrink-0 snap-start flex-col rounded-xl border-2 border-transparent bg-muted/70 p-2 transition-colors',
        isOver && 'border-primary bg-primary-soft',
      )}
    >
      <header className="flex items-center gap-2 px-2 pb-2 pt-1">
        <h2 id={`col-${tahap}`} className={cn('font-bold', muted && 'text-muted-foreground')}>
          {tahap}
        </h2>
        <span
          className={cn(
            'flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-bold tabular-nums',
            tahap === 'Closing' ? 'bg-primary text-primary-foreground' : 'bg-card text-foreground',
          )}
        >
          {leads.length}
          <span className="sr-only"> lead</span>
        </span>
      </header>
      <p className="px-2 pb-2 text-xs text-muted-foreground">{hint}</p>
      {leads.length === 0 ? (
        <p className="flex min-h-24 items-center justify-center rounded-xl border-2 border-dashed border-border px-3 text-center text-sm text-muted-foreground">
          Seret kartu ke sini
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {leads.map((lead) => (
            <PipelineCard key={lead.id} lead={lead} onMove={() => onMove(lead)} />
          ))}
        </ul>
      )}
    </section>
  )
}
