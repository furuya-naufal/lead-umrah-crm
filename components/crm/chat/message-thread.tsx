'use client'

import { useEffect, useRef } from 'react'
import { Check, CheckCheck } from 'lucide-react'
import { dayDiffFromNow, formatDayLabel, formatTime } from '@/lib/format'
import type { Message } from '@/lib/types'
import { cn } from '@/lib/utils'

const STATUS_LABEL = { sent: 'Terkirim', delivered: 'Diterima', read: 'Dibaca' } as const

export function MessageThread({ messages }: { messages: Message[] }) {
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  let lastDay: number | null = null

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-chat px-3 py-4" aria-live="polite" aria-label="Percakapan">
      {messages.length === 0 && (
        <p className="mx-auto mt-10 max-w-64 text-center text-muted-foreground">Belum ada pesan di percakapan ini.</p>
      )}
      <ol className="flex flex-col gap-1.5">
        {messages.map((m, i) => {
          const day = dayDiffFromNow(m.createdAt)
          const showDay = day !== lastDay
          lastDay = day
          const out = m.direction === 'out'
          const grouped = i > 0 && messages[i - 1].direction === m.direction && !showDay
          return (
            <li key={m.id} className="contents">
              {showDay && (
                <div className="my-3 flex justify-center">
                  <span className="rounded-lg bg-card px-3 py-1 text-xs font-semibold text-muted-foreground shadow-soft">
                    {formatDayLabel(m.createdAt)}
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
                  <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  <p className="mt-0.5 flex items-center justify-end gap-1 text-xs text-muted-foreground">
                    <time dateTime={m.createdAt}>{formatTime(m.createdAt)}</time>
                    {out &&
                      (m.status === 'sent' ? (
                        <Check className="size-4" aria-label={STATUS_LABEL.sent} />
                      ) : (
                        <CheckCheck
                          className={cn('size-4', m.status === 'read' && 'text-primary')}
                          aria-label={STATUS_LABEL[m.status]}
                        />
                      ))}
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
