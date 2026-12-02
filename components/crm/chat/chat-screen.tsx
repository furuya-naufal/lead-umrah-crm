'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { UserX } from 'lucide-react'
import { EmptyState } from '@/components/crm/state-views'
import { useCrm } from '@/lib/store'
import { matchTemplates } from '@/lib/smart-reply'
import { cn } from '@/lib/utils'
import { ActivityLog } from './activity-log'
import { ChatHeader } from './chat-header'
import { Composer } from './composer'
import { LeadDataPanel } from './lead-data-panel'
import { MessageThread } from './message-thread'
import { SmartReplyStrip } from './smart-reply-strip'

type Tab = 'chat' | 'aktivitas'

export function ChatScreen({ leadId }: { leadId: string }) {
  const { leads, messages, templates, activities, markRead } = useCrm()
  const lead = leads.find((l) => l.id === leadId)
  const [tab, setTab] = useState<Tab>('chat')
  const [draft, setDraft] = useState('')
  const [draftTemplateId, setDraftTemplateId] = useState<string | undefined>()

  const thread = useMemo(
    () =>
      messages
        .filter((m) => m.leadId === leadId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [messages, leadId],
  )

  const pendingInbound = useMemo(() => {
    const lastOut = thread.findLastIndex((m) => m.direction === 'out')
    return thread
      .slice(lastOut + 1)
      .filter((m) => m.direction === 'in')
      .map((m) => m.text)
      .join(' ')
  }, [thread])

  const matches = useMemo(() => matchTemplates(pendingInbound, templates), [pendingInbound, templates])
  const leadActivities = activities.filter((a) => a.leadId === leadId)

  useEffect(() => {
    if (lead && lead.unreadCount > 0) markRead(lead.id)
  }, [lead, markRead])

  if (!lead) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col justify-center bg-background">
        <EmptyState
          icon={UserX}
          title="Calon jamaah tidak ditemukan"
          description="Data ini mungkin sudah dihapus atau tautannya salah."
          action={
            <Link href="/" className="flex h-12 items-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground">
              Kembali ke Inbox
            </Link>
          }
        />
      </div>
    )
  }

  return (
    <div className="mx-auto flex h-dvh w-full max-w-[480px] flex-col bg-background shadow-soft">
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
            {t === 'chat' ? 'Chat' : `Aktivitas (${leadActivities.length})`}
            {tab === t && <span className="absolute inset-x-6 bottom-0 h-1 rounded-t-full bg-primary" aria-hidden />}
          </button>
        ))}
      </div>

      {tab === 'chat' ? (
        <div id="panel-chat" role="tabpanel" className="flex min-h-0 flex-1 flex-col">
          <LeadDataPanel lead={lead} />
          <MessageThread messages={thread} />
          <SmartReplyStrip
            lead={lead}
            matches={matches}
            onPick={(text, templateId) => {
              setDraft(text)
              setDraftTemplateId(templateId)
            }}
          />
          <Composer
            leadId={lead.id}
            value={draft}
            templateId={draftTemplateId}
            onChange={(v) => {
              setDraft(v)
              if (!v) setDraftTemplateId(undefined)
            }}
            onSent={() => {
              setDraft('')
              setDraftTemplateId(undefined)
            }}
          />
        </div>
      ) : (
        <div id="panel-aktivitas" role="tabpanel" className="min-h-0 flex-1 overflow-y-auto">
          <ActivityLog activities={leadActivities} />
        </div>
      )}
    </div>
  )
}
