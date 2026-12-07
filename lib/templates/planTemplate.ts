// Template Smart Reply: validasi + rencana tulis (Sesi 9b) — fungsi murni, tanpa DB.
// Keyword & jawaban ditulis agen sendiri; sistem hanya mencocokkan dan menyarankan (aturan 1).
// Kotak "Coba pesan" memakai matcher yang sama persis dengan Chat (varian V2).

import { matchSuggestions, type Suggestion, type SuggestionTemplateRow } from "@/lib/suggestions"

export const MAX_JUDUL = 80
export const MAX_JAWABAN = 1000
export const MAX_KEYWORDS = 30
export const MAX_KEYWORD_LENGTH = 60
export const MAX_TRY_MESSAGE = 1000

export type TemplateInput = { judul: string; jawaban: string; keywords: readonly string[] }
export type TemplatePatchInput = Partial<TemplateInput> & { aktif?: boolean }

export type TemplateInsert = { judul: string; jawaban: string; keywords: string[]; aktif: true }
export type TemplatePatch = { judul?: string; jawaban?: string; keywords?: string[]; aktif?: boolean }

type Fail = { ok: false; message: string }

const squash = (s: string) => s.trim().replace(/\s+/g, " ")

/** Rapikan daftar keyword: trim, spasi ganda → satu, buang kosong & duplikat (tanpa peduli huruf besar/kecil). */
export function cleanKeywords(list: readonly string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of list) {
    const k = squash(raw)
    const key = k.toLowerCase()
    if (k === "" || seen.has(key)) continue
    seen.add(key)
    out.push(k)
  }
  return out
}

/** Teks dari kotak isian (dipisah koma atau baris baru) → daftar keyword rapi. */
export function parseKeywordInput(text: string): string[] {
  return cleanKeywords(text.split(/[,\n]/))
}

function checkJudul(v: string): { ok: true; value: string } | Fail {
  const judul = squash(v)
  if (judul === "") return { ok: false, message: "Judul template wajib diisi." }
  if (judul.length > MAX_JUDUL) return { ok: false, message: `Judul maksimal ${MAX_JUDUL} huruf.` }
  return { ok: true, value: judul }
}

function checkJawaban(v: string): { ok: true; value: string } | Fail {
  const jawaban = v.trim() // baris baru di jawaban dipertahankan
  if (jawaban === "") return { ok: false, message: "Jawaban wajib diisi." }
  if (jawaban.length > MAX_JAWABAN) return { ok: false, message: `Jawaban maksimal ${MAX_JAWABAN} huruf.` }
  return { ok: true, value: jawaban }
}

function checkKeywords(v: readonly string[]): { ok: true; value: string[] } | Fail {
  const keywords = cleanKeywords(v)
  if (keywords.length === 0) return { ok: false, message: "Isi minimal satu kata kunci, kalau tidak template tidak akan pernah disarankan." }
  if (keywords.length > MAX_KEYWORDS) return { ok: false, message: `Kata kunci maksimal ${MAX_KEYWORDS}.` }
  if (keywords.some((k) => k.length > MAX_KEYWORD_LENGTH))
    return { ok: false, message: `Satu kata kunci maksimal ${MAX_KEYWORD_LENGTH} huruf.` }
  return { ok: true, value: keywords }
}

export function planTemplateCreate(input: TemplateInput): { ok: true; insert: TemplateInsert } | Fail {
  const judul = checkJudul(input.judul)
  if (!judul.ok) return judul
  const jawaban = checkJawaban(input.jawaban)
  if (!jawaban.ok) return jawaban
  const keywords = checkKeywords(input.keywords)
  if (!keywords.ok) return keywords
  return { ok: true, insert: { judul: judul.value, jawaban: jawaban.value, keywords: keywords.value, aktif: true } }
}

export function planTemplateUpdate(input: TemplatePatchInput): { ok: true; patch: TemplatePatch } | Fail {
  const patch: TemplatePatch = {}
  if (input.judul !== undefined) {
    const r = checkJudul(input.judul)
    if (!r.ok) return r
    patch.judul = r.value
  }
  if (input.jawaban !== undefined) {
    const r = checkJawaban(input.jawaban)
    if (!r.ok) return r
    patch.jawaban = r.value
  }
  if (input.keywords !== undefined) {
    const r = checkKeywords(input.keywords)
    if (!r.ok) return r
    patch.keywords = r.value
  }
  if (input.aktif !== undefined) patch.aktif = input.aktif
  if (Object.keys(patch).length === 0) return { ok: false, message: "Tidak ada yang diubah." }
  return { ok: true, patch }
}

/** Kotak "Coba pesan": template mana yang akan disarankan untuk pesan ini (tanpa menyimpan apa pun). */
export function tryMessage(message: string, templates: readonly SuggestionTemplateRow[]): Suggestion[] {
  return matchSuggestions(message, templates)
}
