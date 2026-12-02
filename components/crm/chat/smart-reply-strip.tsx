'use client'

import { Lightbulb } from 'lucide-react'
import { fillTemplate, splitHighlight, type TemplateMatch } from '@/lib/smart-reply'
import type { Lead } from '@/lib/types'

export function SmartReplyStrip({
  lead,
  matches,
  onPick,
}: {
  lead: Lead
  matches: TemplateMatch[]
  onPick: (text: string, templateId: string) => void
}) {
  if (matches.length === 0) return null

  return (
    <section aria-labelledby="saran-balasan" className="border-t bg-card pt-2.5">
      <div className="flex items-center gap-1.5 px-4">
        <Lightbulb className="size-4 text-primary" aria-hidden />
        <h2 id="saran-balasan" className="text-sm font-bold">
          Saran Balasan
        </h2>
        <span className="text-xs text-muted-foreground">· ketuk untuk pakai, lalu edit</span>
      </div>
      <ul className="no-scrollbar flex snap-x gap-2 overflow-x-auto px-4 pt-2 pb-3">
        {matches.map(({ template, matchedKeywords }) => (
          <li key={template.id} className="w-64 shrink-0 snap-start">
            <button
              type="button"
              onClick={() => onPick(fillTemplate(template.jawaban, lead), template.id)}
              className="flex h-full min-h-24 w-full flex-col gap-1.5 rounded-xl border-2 border-primary/25 bg-primary-soft/60 p-3 text-left transition-colors hover:border-primary active:bg-primary-soft"
            >
              <span className="flex flex-wrap items-center gap-1">
                <span className="mr-1 font-semibold leading-tight">{template.judul}</span>
                {matchedKeywords.map((kw) => (
                  <mark key={kw} className="rounded bg-highlight px-1.5 text-xs font-bold text-highlight-foreground">
                    {kw}
                  </mark>
                ))}
              </span>
              <span className="line-clamp-2 text-sm text-muted-foreground">
                {splitHighlight(fillTemplate(template.jawaban, lead), matchedKeywords).map((part, i) =>
                  part.match ? (
                    <mark key={i} className="rounded bg-highlight px-0.5 text-highlight-foreground">
                      {part.text}
                    </mark>
                  ) : (
                    <span key={i}>{part.text}</span>
                  ),
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
