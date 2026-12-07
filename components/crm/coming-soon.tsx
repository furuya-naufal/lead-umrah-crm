import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'
import { AppTopBar } from '@/components/crm/app-top-bar'
import { EmptyState } from '@/components/crm/state-views'

export function ComingSoon({ title, icon, description, backHref }: { title: string; icon: LucideIcon; description: string; backHref?: string }) {
  return (
    <>
      <AppTopBar title={title} backHref={backHref} showSearch={!backHref} />
      <main className="flex-1">
        <EmptyState
          icon={icon}
          title="Segera hadir"
          description={description}
          action={
            <Link href="/" className="flex h-12 items-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground">
              Kembali ke Inbox
            </Link>
          }
        />
      </main>
    </>
  )
}
