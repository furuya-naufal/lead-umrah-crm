'use client'

import { useEffect, useRef } from 'react'
import { AlertCircle, Check, CheckCheck, ImageIcon, MapPin, Play } from 'lucide-react'
import type { ChatMessage } from '@/lib/chat'
import { dayDiffFromNow, formatDayLabel, formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'

const STATUS_LABEL = { sent: 'Terkirim', delivered: 'Diterima', read: 'Dibaca', failed: 'Gagal terkirim' } as const

// Tinggi batang "gelombang" VN (visual saja; prototype tidak memutar audio — keputusan 2 Des).
const WAVE = [6, 12, 18, 10, 16, 22, 14, 8, 18, 12, 20, 9, 15, 11, 6, 13, 19, 10, 7, 12]

function MessageBody({ m }: { m: ChatMessage }) {
  switch (m.kind) {
    case 'audio':
      return (
        <span className="flex items-center gap-2.5 py-1" aria-label="Pesan suara">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground" aria-hidden>
            <Play className="size-4 fill-current" />
          </span>
          <span className="flex h-6 items-center gap-[3px]" aria-hidden>
            {WAVE.map((h, i) => (
              <span key={i} className="w-[3px] rounded-full bg-muted-foreground/60" style={{ height: h }} />
            ))}
          </span>
          <span className="text-xs text-muted-foreground">Pesan suara</span>
        </span>
      )
    case 'image':
      return (
        <>
          <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
            <ImageIcon className="size-4" aria-hidden />
            [Gambar]
          </span>
          {m.text && <p className="mt-1 whitespace-pre-wrap break-words">{m.text}</p>}
        </>
      )
    case 'location':
      return (
        <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
          <MapPin className="size-4" aria-hidden />
          [Lokasi]
        </span>
      )
    case 'sticker':
      return <span className="font-medium text-muted-foreground">[Stiker]</span>
    case 'other':
      return <span className="font-medium text-muted-foreground">[Pesan]</span>
    default:
      return <p className="whitespace-pre-wrap break-words">{m.text}</p>
  }
}

function StatusIcon({ status }: { status: ChatMessage['status'] }) {
  if (status === 'received') return null
  if (status === 'failed') return <AlertCircle className="size-4 text-destructive" aria-label={STATUS_LABEL.failed} />
  if (status === 'sent') return <Check className="size-4" aria-label={STATUS_LABEL.sent} />
  return <CheckCheck className={cn('size-4', status === 'read' && 'text-primary')} aria-label={STATUS_LABEL[status]} />
}

export function MessageThread({ messages }: { messages: ChatMessage[] }) {
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  const now = new Date()
  let lastDay: number | null = null

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-chat px-3 py-4" aria-live="polite" aria-label="Percakapan">
      {messages.length === 0 && (
        <p className="mx-auto mt-10 max-w-64 text-center text-muted-foreground">Belum ada pesan di percakapan ini.</p>
      )}
      <ol className="flex flex-col gap-1.5">
        {messages.map((m, i) => {
          const day = dayDiffFromNow(m.createdAt, now)
          const showDay = day !== lastDay
          lastDay = day
          const out = m.direction === 'out'
          const grouped = i > 0 && messages[i - 1].direction === m.direction && !showDay
          return (
            <li key={m.id} className="contents">
              {showDay && (
                <div className="my-3 flex justify-center">
                  <span className="rounded-lg bg-card px-3 py-1 text-xs font-semibold text-muted-foreground shadow-soft">
                    {formatDayLabel(m.createdAt, now)}
                  </span>
                </div>
              )}
              <div className={cn('flex', out ? 'justify-end' : 'justify-start', !grouped && i > 0 && 'mt-2')}>
                <div
                  className={cn(
                    'relative max-w-[82%] rounded-2xl px-3.5 pt-2 pb-1.5 text-base leading-snug shadow-soft',
                    out ? 'bg-bubble-out' : 'bg-card',
                    !grouped && (out ? 'rounded-tr-md' : 'rounded-tl-md'),
                  )}
                >
                  <span className="sr-only">{out ? 'Anda: ' : 'Calon jamaah: '}</span>
                  <MessageBody m={m} />
                  <p className="mt-0.5 flex items-center justify-end gap-1 text-xs text-muted-foreground">
                    <time dateTime={m.createdAt}>{formatTime(m.createdAt)}</time>
                    {out && <StatusIcon status={m.status} />}
                  </p>
                </div>
              </div>
            </li>
          )
        })}
      </ol>
      <div ref={endRef} />
    </div>
  )
}
