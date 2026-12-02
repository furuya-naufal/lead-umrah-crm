import { cn } from '@/lib/utils'
import type { Kategori, Tahap } from '@/lib/types'

const KATEGORI_STYLES: Record<Kategori, string> = {
  COLD: 'bg-cold text-cold-foreground border-cold-border',
  WARM: 'bg-warm text-warm-foreground border-warm-border',
  HOT: 'bg-hot text-hot-foreground border-hot-border',
}

const KATEGORI_DOT: Record<Kategori, string> = {
  COLD: 'bg-cold-foreground',
  WARM: 'bg-warm-foreground',
  HOT: 'bg-hot-foreground',
}

export function CategoryBadge({
  kategori,
  size = 'sm',
  className,
}: {
  kategori: Kategori
  size?: 'sm' | 'md'
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full border font-bold tracking-wide',
        size === 'sm' ? 'h-6 px-2 text-xs' : 'h-8 px-3 text-sm',
        KATEGORI_STYLES[kategori],
        className,
      )}
    >
      <span aria-hidden className={cn('size-1.5 rounded-full', KATEGORI_DOT[kategori])} />
      {kategori}
    </span>
  )
}

export function StageChip({ tahap, className }: { tahap: Tahap; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center rounded-md px-2 text-xs font-medium',
        tahap === 'Batal'
          ? 'bg-muted text-muted-foreground line-through decoration-1'
          : tahap === 'Closing'
            ? 'bg-primary text-primary-foreground'
            : 'bg-primary-soft text-accent-foreground',
        className,
      )}
    >
      {tahap}
    </span>
  )
}

export function AutoTag() {
  return (
    <span className="inline-flex h-5 items-center rounded bg-primary-soft px-1.5 text-[11px] font-semibold uppercase tracking-wide text-accent-foreground">
      otomatis
    </span>
  )
}
