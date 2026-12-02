import type { LucideIcon } from 'lucide-react'
import { RotateCw, WifiOff } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon
  title: string
  description: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center px-8 py-16 text-center">
      <span className="mb-4 flex size-16 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Icon className="size-8" aria-hidden />
      </span>
      <h2 className="text-lg font-semibold text-balance">{title}</h2>
      <p className="mt-1 max-w-xs text-pretty text-muted-foreground">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export function ErrorState({
  title = 'Gagal memuat data',
  description = 'Periksa koneksi internet Anda, lalu coba lagi.',
  onRetry,
}: {
  title?: string
  description?: string
  onRetry?: () => void
}) {
  return (
    <div role="alert" className="flex flex-col items-center px-8 py-16 text-center">
      <span className="mb-4 flex size-16 items-center justify-center rounded-full bg-destructive-soft text-destructive">
        <WifiOff className="size-8" aria-hidden />
      </span>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 max-w-xs text-pretty text-muted-foreground">{description}</p>
      <Button size="xl" variant="outline" className="mt-6" onClick={onRetry}>
        <RotateCw aria-hidden />
        Coba lagi
      </Button>
    </div>
  )
}
