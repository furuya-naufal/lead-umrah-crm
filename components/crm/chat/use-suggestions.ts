'use client'

// Saran Smart Reply: diambil dari GET /api/leads/:id/suggestions setiap kali pesan terakhir berubah
// (desain 3b: dihitung saat chat dibuka, tidak disimpan). Server yang memutuskan apakah pesan
// terakhir memenuhi syarat (pesan masuk berupa teks). Hasil hanya ditampilkan bila masih untuk
// pesan terakhir yang sama (mencegah saran basi saat pesan baru masuk).

import { useEffect, useState } from 'react'
import type { Suggestion } from '@/lib/suggestions'

type ApiResponse = {
  message_id: string | null
  suggestions: { template_id: string; judul: string; jawaban: string; matched_keywords: string[]; score: number }[]
}

export function useSuggestions(leadId: string, lastMessageId: string | null): Suggestion[] {
  const [result, setResult] = useState<{ forMessageId: string; items: Suggestion[] } | null>(null)

  useEffect(() => {
    if (!lastMessageId) return
    const controller = new AbortController()
    fetch(`/api/leads/${leadId}/suggestions`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = (await res.json()) as ApiResponse
        setResult({
          forMessageId: lastMessageId,
          items:
            data.message_id === lastMessageId
              ? data.suggestions.map((s) => ({
                  templateId: s.template_id,
                  judul: s.judul,
                  jawaban: s.jawaban,
                  matchedKeywords: s.matched_keywords,
                  score: s.score,
                }))
              : [],
        })
      })
      .catch((err) => {
        if (!controller.signal.aborted) console.error('[chat] gagal memuat saran balasan', err)
      })
    return () => controller.abort()
  }, [leadId, lastMessageId])

  return result && result.forMessageId === lastMessageId ? result.items : []
}
