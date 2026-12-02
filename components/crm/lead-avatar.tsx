import { Phone } from 'lucide-react'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'

export function LeadAvatar({
  nama,
  size = 'md',
  className,
}: {
  nama: string
  size?: 'sm' | 'md'
  className?: string
}) {
  const text = nama.trim() ? initials(nama) : ''
  return (
    <span
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-semibold',
        size === 'md' ? 'size-12 text-base' : 'size-10 text-sm',
        text ? 'bg-primary-soft text-accent-foreground' : 'bg-muted text-muted-foreground',
        className,
      )}
    >
      {text || <Phone className="size-5" />}
    </span>
  )
}
