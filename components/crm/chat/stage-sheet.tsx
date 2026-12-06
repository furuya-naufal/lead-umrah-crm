'use client'

import { Check, Loader2 } from 'lucide-react'
import { BottomSheet } from '@/components/crm/bottom-sheet'
import { STAGES } from '@/lib/stages'
import type { Tahap } from '@/lib/types'
import { cn } from '@/lib/utils'

// Tampilan saja: yang menyimpan adalah pemanggil (Chat → PATCH /api/leads/:id/stage; Pipeline mock → store).
export function StageSheet({
  current,
  open,
  onOpenChange,
  onPick,
  pending = false,
  error,
}: {
  current: Tahap
  open: boolean
  onOpenChange: (open: boolean) => void
  onPick: (tahap: Tahap) => void
  pending?: boolean
  error?: string | null
}) {
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="Ubah tahap" description="Di tahap mana calon jamaah ini sekarang?">
      {error && (
        <p role="alert" className="mb-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <ul className="flex flex-col gap-2" aria-busy={pending}>
        {STAGES.map((s, i) => {
          const active = s.tahap === current
          return (
            <li key={s.tahap}>
              <button
                type="button"
                aria-pressed={active}
                disabled={pending}
                onClick={() => (active ? onOpenChange(false) : onPick(s.tahap))}
                className={cn(
                  'flex min-h-14 w-full items-center gap-3 rounded-xl border-2 px-4 text-left transition-colors disabled:opacity-60',
                  active ? 'border-primary bg-primary-soft' : 'border-border bg-card hover:bg-muted',
                )}
              >
                <span
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                    active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                  )}
                  aria-hidden
                >
                  {s.tahap === 'Batal' ? '–' : i + 1}
                </span>
                <span className="flex-1">
                  <span className="block font-semibold">{s.tahap}</span>
                  <span className="block text-sm text-muted-foreground">
                    {s.hint}
                    {(s.tahap === 'Closing' || s.tahap === 'Batal') && ' · follow-up dibatalkan'}
                  </span>
                </span>
                {active && <Check className="size-5 text-primary" aria-hidden />}
              </button>
            </li>
          )
        })}
      </ul>
      {pending && (
        <p className="mt-3 flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Menyimpan…
        </p>
      )}
    </BottomSheet>
  )
}
