// Saran Smart Reply untuk satu lead (endpoint #10, Sesi 5b) — fungsi murni (tanpa DB).
// Desain 3b: dihitung saat chat dibuka (tidak disimpan), input = pesan masuk terakhir.
// Keputusan 6 Des: saran hanya muncul jika PESAN TERAKHIR di chat = pesan masuk berupa teks
// (belum dibalas). VN/gambar/lokasi/stiker → tanpa saran.
// Sistem hanya MENYARANKAN (maks 3); agen yang memilih, mengedit, dan menekan Kirim (aturan 1).

import { matchTemplates, type MatchOptions } from "./core/matchTemplates"
import { messageKind } from "./inbox"

/** Varian yang dipakai di app = V2 (suffix stripping), sama dengan hasil eval terbaik (7d). */
export const SMART_REPLY_OPTIONS: MatchOptions = { stripSuffix: true }

export type LastMessageRow = {
  id: string
  direction: "in" | "out"
  body: string | null
  raw: unknown
}

export type SuggestionTemplateRow = {
  id: string
  judul: string
  jawaban: string
  keywords: string[]
  aktif: boolean
  usage_count: number
}

export type Suggestion = {
  templateId: string
  judul: string
  /** Jawaban mentah (masih berisi {nama}/{paket}); diisi fillTemplate saat agen tap. */
  jawaban: string
  /** Keyword (teks asli agen) yang cocok, untuk highlight. */
  matchedKeywords: string[]
  score: number
}

export type SuggestionResult = {
  /** Pesan yang dipakai sebagai input (null = tidak ada saran karena syarat tidak terpenuhi). */
  messageId: string | null
  suggestions: Suggestion[]
}

/** Teks input matcher, atau null jika pesan terakhir bukan pesan masuk berupa teks. */
export function suggestionInput(last: LastMessageRow | null): { messageId: string; text: string } | null {
  if (!last || last.direction !== "in") return null
  if (messageKind(last.raw) !== "text") return null
  const text = last.body?.trim() ?? ""
  if (text === "") return null
  return { messageId: last.id, text }
}

/** Cocokkan teks ke template aktif (V2, maks 3). Dipakai Chat dan kotak "Coba pesan" (Sesi 9b). */
export function matchSuggestions(text: string, templates: readonly SuggestionTemplateRow[]): Suggestion[] {
  return matchTemplates(text, templates, SMART_REPLY_OPTIONS).map(({ template, score, matchedKeywords }) => ({
    templateId: template.id,
    judul: template.judul,
    jawaban: template.jawaban,
    matchedKeywords,
    score,
  }))
}

export function buildSuggestions(
  last: LastMessageRow | null,
  templates: readonly SuggestionTemplateRow[],
): SuggestionResult {
  const input = suggestionInput(last)
  if (!input) return { messageId: null, suggestions: [] }
  return { messageId: input.messageId, suggestions: matchSuggestions(input.text, templates) }
}
