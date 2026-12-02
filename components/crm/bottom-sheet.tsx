'use client'

import { X } from 'lucide-react'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className={cn(
          'mx-auto max-h-[88dvh] w-full max-w-[480px] gap-0 rounded-t-2xl border-x pb-[env(safe-area-inset-bottom)] text-base',
          className,
        )}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-border" aria-hidden />
        <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-2">
          <div className="min-w-0">
            <SheetTitle className="text-lg font-semibold">{title}</SheetTitle>
            {description && (
              <SheetDescription className="mt-0.5 text-sm text-muted-foreground">
                {description}
              </SheetDescription>
            )}
          </div>
          <SheetClose
            className="-mr-2 flex size-12 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted"
            aria-label="Tutup"
          >
            <X className="size-6" aria-hidden />
          </SheetClose>
        </div>
        <div className="overflow-y-auto px-5 pb-6">{children}</div>
      </SheetContent>
    </Sheet>
  )
}
