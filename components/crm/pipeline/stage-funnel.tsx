import type { Tahap } from '@/lib/types'
import { cn } from '@/lib/utils'

export function StageFunnel({ counts, order }: { counts: Record<Tahap, number>; order: Tahap[] }) {
  const max = Math.max(1, ...order.map((t) => counts[t]))
  const active = order.filter((t) => t !== 'Batal').reduce((s, t) => s + counts[t], 0)
  const won = counts.DP + counts.Closing

  return (
    <section aria-labelledby="funnel-title" className="rounded-xl border bg-card p-4 shadow-soft">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 id="funnel-title" className="text-base font-bold">
          Corong penjualan
        </h2>
        <p className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground tabular-nums">{won}</span> DP/Closing dari{' '}
          <span className="tabular-nums">{active}</span> aktif
        </p>
      </div>
      <ul className="flex flex-col gap-1.5">
        {order.map((tahap) => {
          const count = counts[tahap]
          const pct = (count / max) * 100
          const batal = tahap === 'Batal'
          return (
            <li key={tahap} className="flex items-center gap-3">
              <span className={cn('w-20 shrink-0 text-sm font-medium', batal && 'text-muted-foreground')}>{tahap}</span>
              <div className="h-6 flex-1 overflow-hidden rounded-md bg-muted" aria-hidden>
                <div
                  className={cn(
                    'h-full rounded-md transition-[width] duration-300',
                    batal ? 'bg-muted-foreground/40' : tahap === 'Closing' ? 'bg-primary' : 'bg-primary/70',
                  )}
                  style={{ width: `${count === 0 ? 0 : Math.max(pct, 6)}%` }}
                />
              </div>
              <span className="w-6 shrink-0 text-right text-sm font-bold tabular-nums">
                {count}
                <span className="sr-only"> lead</span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
