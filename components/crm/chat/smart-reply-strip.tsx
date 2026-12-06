'use client'

import { Lightbulb } from 'lucide-react'
import { fillTemplate } from '@/lib/core/matchTemplates'
import type { Suggestion } from '@/lib/suggestions'

// Saran Balasan (maks 3). Tap = teks masuk ke kotak ketik saja. TIDAK pernah terkirim otomatis (aturan 1).
export function SmartReplyStrip({
  suggestions,
  vars,
  onPick,
}: {
  suggestions: Suggestion[]
  /** Nilai {nama} & {paket} dari data lead. */
  vars: { nama: string | null; paket: string | null }
  onPick: (text: string, templateId: string) => void
}) {
  if (suggestions.length === 0) return null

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
        {suggestions.map((s) => {
          const text = fillTemplate(s.jawaban, vars)
          return (
            <li key={s.templateId} className="w-64 shrink-0 snap-start">
              <button
                type="button"
                onClick={() => onPick(text, s.templateId)}
                className="flex h-full min-h-24 w-full flex-col gap-1.5 rounded-xl border-2 border-primary/25 bg-primary-soft/60 p-3 text-left transition-colors hover:border-primary active:bg-primary-soft"
              >
                <span className="font-semibold leading-tight">{s.judul}</span>
                <span className="flex flex-wrap items-center gap-1" aria-label={`Kata kunci cocok: ${s.matchedKeywords.join(', ')}`}>
                  {s.matchedKeywords.map((kw) => (
                    <mark key={kw} className="rounded bg-highlight px-1.5 text-xs font-bold text-highlight-foreground">
                      {kw}
                    </mark>
                  ))}
                </span>
                <span className="line-clamp-2 text-sm text-muted-foreground">{text}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
