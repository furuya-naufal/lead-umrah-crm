'use client'

import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { AppTopBar } from '@/components/crm/app-top-bar'
import { LogoutButton } from '@/components/crm/logout-button'
import { ErrorState } from '@/components/crm/state-views'
import { Skeleton } from '@/components/ui/skeleton'
import type { ProfileView } from '@/lib/profile'
import { cn } from '@/lib/utils'
import { LAINNYA_MENU } from './menu'
import { useProfile } from './use-profile'

function ProfileCard({ view }: { view: ProfileView }) {
  const { wa } = view
  return (
    <section aria-label="Profil agen" className="rounded-2xl border bg-card p-4">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-bold text-primary-foreground"
        >
          {view.initials || '?'}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-lg font-bold leading-tight">{view.displayName}</h2>
            {view.isDemo && (
              <span className="rounded-full border border-warm-border bg-warm px-2 py-0.5 text-xs font-semibold text-warm-foreground">
                Akun demo
              </span>
            )}
          </div>
          {view.travel && <p className="truncate text-muted-foreground">{view.travel}</p>}
          {view.email && <p className="truncate text-sm text-muted-foreground">{view.email}</p>}
        </div>
      </div>
      <p className="mt-4 flex items-start gap-2 rounded-xl bg-muted px-3 py-2.5 text-sm">
        <span aria-hidden>{wa.connected ? '🟢' : '⚪'}</span>
        <span>
          <span className="font-semibold">{wa.connected ? 'Terhubung ke WhatsApp' : 'Belum terhubung ke WhatsApp'}</span>
          {wa.phone && <span className="block text-muted-foreground">{wa.phone}</span>}
          {wa.simulated && <span className="block text-muted-foreground">Mode demo (tanpa WhatsApp asli)</span>}
        </span>
      </p>
    </section>
  )
}

export function LainnyaScreen() {
  const { state, retry } = useProfile()

  return (
    <>
      <AppTopBar title="Lainnya" showSearch={false} />
      <main className="flex-1 space-y-4 px-4 py-4">
        {state.status === 'loading' && <Skeleton className="h-44 w-full rounded-2xl" />}
        {state.status === 'error' && <ErrorState onRetry={retry} />}
        {state.status === 'ready' && <ProfileCard view={state.view} />}

        <nav aria-label="Menu Lainnya">
          <ul className="overflow-hidden rounded-2xl border bg-card">
            {LAINNYA_MENU.map((item, i) => {
              const Icon = item.icon
              return (
                <li key={item.slug} className={cn(i > 0 && 'border-t')}>
                  <Link
                    href={`/lainnya/${item.slug}`}
                    className="flex min-h-16 items-center gap-3 px-4 py-3 hover:bg-muted"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{item.title}</span>
                      <span className="block truncate text-sm text-muted-foreground">{item.description}</span>
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <LogoutButton />
      </main>
    </>
  )
}
