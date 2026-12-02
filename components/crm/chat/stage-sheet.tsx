'use client'

import { Check } from 'lucide-react'
import { BottomSheet } from '@/components/crm/bottom-sheet'
import { STAGES } from '@/lib/stages'
import { useCrm } from '@/lib/store'
import type { Lead } from '@/lib/types'
import { cn } from '@/lib/utils'

export function StageSheet({
  lead,
  open,
  onOpenChange,
}: {
  lead: Lead
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { setStage } = useCrm()
  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="Ubah tahap" description="Di tahap mana calon jamaah ini sekarang?">
      <ul className="flex flex-col gap-2">
        {STAGES.map((s, i) => {
          const active = s.tahap === lead.tahap
          return (
            <li key={s.tahap}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setStage(lead.id, s.tahap)
                  onOpenChange(false)
                }}
                className={cn(
                  'flex min-h-14 w-full items-center gap-3 rounded-xl border-2 px-4 text-left transition-colors',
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
                  <span className="block text-sm text-muted-foreground">{s.hint}</span>
                </span>
                {active && <Check className="size-5 text-primary" aria-hidden />}
              </button>
            </li>
          )
        })}
      </ul>
    </BottomSheet>
  )
}
