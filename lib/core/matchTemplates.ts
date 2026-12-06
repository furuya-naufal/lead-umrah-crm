// 5e. matchTemplates(message, templates, opts) — keyword matcher Smart Reply.
// Fungsi murni (tanpa DB). Sistem hanya MENYARANKAN (maks 3); agen yang memilih & menekan Kirim.
//   1. Normalisasi pesan & semua keyword template aktif (5a), opsi suffix stripping on/off.
//   2. Keyword (kata/frasa) cocok bila seluruh tokennya muncul berurutan (batas kata).
//   3. Skor template = Σ jumlah token tiap keyword yang cocok (frasa panjang = lebih spesifik).
//   4. Ambil skor ≥ 1, urutkan skor ↓ lalu usage_count ↓ (lalu urutan asli), maks `limit`.
// Tanpa fuzzy/typo matching (saran pengembangan BAB 5).

import { containsPhrase, normalize, toPhrase, type NormalizeOptions } from "./normalize"

export type MatchableTemplate = {
  id: string
  keywords: readonly string[]
  /** Default true. */
  aktif?: boolean
  /** Default 0. */
  usage_count?: number
}

export type MatchOptions = NormalizeOptions & {
  /** Jumlah saran maksimal (default 3). */
  limit?: number
}

export type TemplateMatch<T extends MatchableTemplate = MatchableTemplate> = {
  template: T
  score: number
  /** Keyword (teks asli) yang cocok, untuk highlight di UI. */
  matchedKeywords: string[]
}

export const DEFAULT_SUGGESTION_LIMIT = 3

export function matchTemplates<T extends MatchableTemplate>(
  message: string,
  templates: readonly T[],
  options: MatchOptions = {},
): TemplateMatch<T>[] {
  const { limit = DEFAULT_SUGGESTION_LIMIT, ...normalizeOptions } = options
  const tokens = normalize(message, normalizeOptions).tokens
  if (tokens.length === 0) return []

  const matches: (TemplateMatch<T> & { order: number })[] = []

  templates.forEach((template, order) => {
    if (template.aktif === false) return

    let score = 0
    const matchedKeywords: string[] = []
    const counted = new Set<string>() // keyword yang sama setelah normalisasi dihitung sekali

    for (const keyword of template.keywords) {
      const phrase = toPhrase(keyword, normalizeOptions)
      const key = phrase.join(" ")
      if (phrase.length === 0 || counted.has(key)) continue
      if (containsPhrase(tokens, phrase)) {
        counted.add(key)
        score += phrase.length
        matchedKeywords.push(keyword)
      }
    }

    if (score >= 1) matches.push({ template, score, matchedKeywords, order })
  })

  return matches
    .sort(
      (a, b) =>
        b.score - a.score ||
        (b.template.usage_count ?? 0) - (a.template.usage_count ?? 0) ||
        a.order - b.order,
    )
    .slice(0, Math.max(0, limit))
    .map(({ template, score, matchedKeywords }) => ({ template, score, matchedKeywords }))
}

export type TemplateVariables = {
  nama?: string | null
  paket?: string | null
}

/** Isi {nama} & {paket} saat agen memilih saran. Variabel kosong dihapus rapi. */
export function fillTemplate(jawaban: string, vars: TemplateVariables): string {
  const filled = jawaban
    .replaceAll("{nama}", vars.nama?.trim() ?? "")
    .replaceAll("{paket}", vars.paket?.trim() ?? "")

  return filled
    .split("\n")
    .map((line) =>
      line
        .replace(/[ \t]{2,}/g, " ") // spasi ganda
        .replace(/[ \t]+([,.!?;:])/g, "$1") // spasi sebelum tanda baca
        .trim(),
    )
    .join("\n")
}
