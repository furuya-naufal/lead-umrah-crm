'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { UserX } from 'lucide-react'
import { ErrorState, EmptyState } from '@/components/crm/state-views'
import { Skeleton } from '@/components/ui/skeleton'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import { isWithinReplyWindow, waMeLink } from '@/lib/messages/planSend'
import { cn } from '@/lib/utils'
import { ActivityLog } from './activity-log'
import { ChatHeader } from './chat-header'
import { Composer } from './composer'
import { LeadDataPanel } from './lead-data-panel'
import { MessageThread } from './message-thread'
import { SaranHotBanner } from './saran-hot-banner'
import { SmartReplyStrip } from './smart-reply-strip'
import { useChat, useMarkRead } from './use-chat'
import { useSuggestions } from './use-suggestions'

type Tab = 'chat' | 'aktivitas'

const SHELL = 'mx-auto flex h-dvh w-full max-w-[480px] flex-col bg-background shadow-soft'

// Sesi 5a: baca lead + pesan + aktivitas dari Supabase (RLS) + Realtime; buka chat → unread 0.
// Sesi 5b: Saran Balasan (maks 3) untuk pesan terakhir; tap → isi kotak ketik (tidak terkirim).
// Sesi 5c: Kirim (hanya saat agen menekan Kirim, aturan 1) lewat POST /api/messages/send; lewat 24 jam
//          sejak pesan masuk terakhir → "Buka di WhatsApp" (wa.me). Server tetap mengecek ulang (422).
// Sesi 5d: banner Saran HOT (Jadikan HOT / Abaikan) + ubah kategori & tahap dari header.
// Edit Data Lead = 5e.
// Sesi 10b: lead simulasi → server memalsukan centang delivered/read (±5 dtk) lewat after().
//           Realtime memuat ulang saat status berubah; sebagai cadangan layar memuat ulang sekali
//           STATUS_RELOAD_MS setelah kirim (Realtime pernah terlambat, lihat catatan Sesi 5).

/** Lebih lama dari jeda delivered + read di server (2 + 3 dtk) + waktu proses. */
const STATUS_RELOAD_MS = 8_000

/** Jam yang diperbarui tiap menit, supaya status jendela 24 jam ikut berubah saat chat dibiarkan terbuka. */
function useMinuteClock(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])
  return now
}

export function ChatScreen({ leadId }: { leadId: string }) {
  const { state, retry, reload } = useChat(leadId)
  const [tab, setTab] = useState<Tab>('chat')
  const [draft, setDraft] = useState('')
  /** Template asal teks di kotak ketik (untuk usage_count saat Kirim, 5c). */
  const [draftTemplateId, setDraftTemplateId] = useState<string | undefined>()

  const [sending, setSending] = useState(false)
  /** Kunci sinkron: tap Kirim kedua diabaikan sampai respons + muat ulang selesai. */
  const sendGuard = useRef(createInFlightGuard())
  const [sendError, setSendError] = useState<string | null>(null)
  /** Server menolak (422 outside_window) untuk last_inbound_at ini. Pesan masuk baru → jendela terbuka lagi. */
  const [rejectedFor, setRejectedFor] = useState<string | null | undefined>(undefined)
  const now = useMinuteClock()

  /** Timer reload cadangan untuk centang palsu; dibersihkan saat layar ditutup. */
  const statusReloadTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(statusReloadTimer.current), [])

  const ready = state.status === 'ready' ? state : null
  useMarkRead(leadId, ready?.lead.unreadCount)
  const suggestions = useSuggestions(leadId, ready?.messages.at(-1)?.id ?? null)

  const send = (text: string) => {
    if (!ready) return
    const lastInboundAt = ready.lead.lastInboundAt
    void sendGuard.current.run(async () => {
      setSending(true)
      setSendError(null)
      try {
        const res = await fetch('/api/messages/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lead_id: leadId, body: text, template_id: draftTemplateId ?? null }),
        })
        if (res.ok) {
          setDraft('')
          setDraftTemplateId(undefined)
          const sent = (await res.json().catch(() => null)) as { simulated_status?: boolean } | null
          if (sent?.simulated_status) {
            clearTimeout(statusReloadTimer.current)
            statusReloadTimer.current = setTimeout(() => void reload(), STATUS_RELOAD_MS)
          }
          // Jangan menunggu Realtime: muat ulang sekarang, tombol tetap terkunci sampai selesai.
          await reload()
          return
        }
        const data = (await res.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null
        if (data?.error?.code === 'outside_window') {
          setRejectedFor(lastInboundAt)
          return
        }
        setSendError(data?.error?.message ?? 'Pesan gagal dikirim. Coba lagi.')
      } catch {
        setSendError('Pesan gagal dikirim. Periksa internet Anda, lalu coba lagi.')
      } finally {
        setSending(false)
      }
    })
  }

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
  const outsideWindow = !isWithinReplyWindow(lead.lastInboundAt, now) || rejectedFor === lead.lastInboundAt

  return (
    <div className={SHELL}>
      <ChatHeader lead={lead} onChanged={reload} />
      <SaranHotBanner lead={lead} onChanged={reload} />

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
          <LeadDataPanel lead={lead} onChanged={reload} />
          <MessageThread messages={messages} />
          <SmartReplyStrip
            suggestions={sending ? [] : suggestions}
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
              setSendError(null)
              if (!v) setDraftTemplateId(undefined)
            }}
            onSubmit={send}
            sending={sending}
            error={sendError}
            outsideWindowHref={outsideWindow ? waMeLink(lead.noTelp, draft) : undefined}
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
