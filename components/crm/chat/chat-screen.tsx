'use client'

import Link from 'next/link'
import { useState } from 'react'
import { UserX } from 'lucide-react'
import { ErrorState, EmptyState } from '@/components/crm/state-views'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { ActivityLog } from './activity-log'
import { ChatHeader } from './chat-header'
import { Composer } from './composer'
import { LeadDataPanel } from './lead-data-panel'
import { MessageThread } from './message-thread'
import { SmartReplyStrip } from './smart-reply-strip'
import { useChat, useMarkRead } from './use-chat'
import { useSuggestions } from './use-suggestions'

type Tab = 'chat' | 'aktivitas'

const SHELL = 'mx-auto flex h-dvh w-full max-w-[480px] flex-col bg-background shadow-soft'

// Sesi 5a: baca lead + pesan + aktivitas dari Supabase (RLS) + Realtime; buka chat → unread 0.
// Sesi 5b: Saran Balasan (maks 3) untuk pesan terakhir; tap → isi kotak ketik (tidak terkirim).
// Kirim balasan = 5c, Saran HOT & ubah kategori/tahap = 5d, edit Data Lead = 5e.
export function ChatScreen({ leadId }: { leadId: string }) {
  const { state, retry } = useChat(leadId)
  const [tab, setTab] = useState<Tab>('chat')
  const [draft, setDraft] = useState('')
  /** Template asal teks di kotak ketik (untuk usage_count saat Kirim, 5c). */
  const [draftTemplateId, setDraftTemplateId] = useState<string | undefined>()

  const ready = state.status === 'ready' ? state : null
  useMarkRead(leadId, ready?.lead.unreadCount)
  const suggestions = useSuggestions(leadId, ready?.messages.at(-1)?.id ?? null)

  if (state.status === 'loading') {
    return (
      <div className={SHELL} aria-busy="true" aria-label="Memuat chat">
        <div className="flex items-center gap-3 border-b bg-card px-4 py-4">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-28" />
          </div>
        </div>
        <div className="flex-1 space-y-3 bg-chat p-4">
          <Skeleton className="h-14 w-3/4 rounded-2xl" />
          <Skeleton className="ml-auto h-14 w-2/3 rounded-2xl" />
          <Skeleton className="h-10 w-1/2 rounded-2xl" />
        </div>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className={cn(SHELL, 'justify-center')}>
        <ErrorState title="Chat gagal dimuat" onRetry={retry} />
      </div>
    )
  }

  if (state.status === 'not_found') {
    return (
      <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col justify-center bg-background">
        <EmptyState
          icon={UserX}
          title="Calon jamaah tidak ditemukan"
          description="Tautannya salah atau data ini bukan milik akun Anda."
          action={
            <Link href="/" className="flex h-12 items-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground">
              Kembali ke Inbox
            </Link>
          }
        />
      </div>
    )
  }

  const { lead, messages, activities } = state

  return (
    <div className={SHELL}>
      <ChatHeader lead={lead} />

      <div role="tablist" aria-label="Tampilan" className="grid grid-cols-2 border-b bg-card px-2">
        {(['chat', 'aktivitas'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            aria-controls={`panel-${t}`}
            onClick={() => setTab(t)}
            className={cn(
              'relative h-12 text-base font-semibold transition-colors',
              tab === t ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {t === 'chat' ? 'Chat' : `Aktivitas (${activities.length})`}
            {tab === t && <span className="absolute inset-x-6 bottom-0 h-1 rounded-t-full bg-primary" aria-hidden />}
          </button>
        ))}
      </div>

      {tab === 'chat' ? (
        <div id="panel-chat" role="tabpanel" className="flex min-h-0 flex-1 flex-col">
          <LeadDataPanel lead={lead} />
          <MessageThread messages={messages} />
          <SmartReplyStrip
            suggestions={suggestions}
            vars={{ nama: lead.nama, paket: lead.paket }}
            onPick={(text, templateId) => {
              setDraft(text)
              setDraftTemplateId(templateId)
            }}
          />
          <Composer
            value={draft}
            templateId={draftTemplateId}
            onChange={(v) => {
              setDraft(v)
              if (!v) setDraftTemplateId(undefined)
            }}
            disabledReason="Kirim balasan belum aktif (dikerjakan di langkah 5c)."
          />
        </div>
      ) : (
        <div id="panel-aktivitas" role="tabpanel" className="min-h-0 flex-1 overflow-y-auto">
          <ActivityLog activities={activities} />
        </div>
      )}
    </div>
  )
}
