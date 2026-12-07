// Aturan Kategori: validasi + rencana tulis (Sesi 9g, endpoint #19 & #20) — fungsi murni, tanpa DB.
//
// Tiga aturan bawaan: (1) kelengkapan Nama + Jenis Paket + Jumlah Pax → WARM (hanya bisa on/off),
// (2) keyword request khusus → SARAN HOT (aturan 2: tidak pernah otomatis HOT), (3) keyword minat → WARM.
// Perubahan berlaku untuk pesan masuk & edit BERIKUTNYA; kategori lead yang sudah ada tidak dihitung ulang.
// Keyword dicocokkan setelah normalisasi yang sama dengan pesan (lib/core/normalize).

import { toPhrase } from "@/lib/core/normalize"
import { cleanKeywords } from "@/lib/templates/planTemplate"

export const MAX_RULE_KEYWORDS = 50
export const MAX_RULE_KEYWORD_LENGTH = 60

export type RuleKategori = "HOT" | "WARM"

export type RuleRow = {
  id: string
  nama: string
  rule_type: "completeness" | "keyword"
  target_kategori: "COLD" | "WARM" | "HOT"
  config: Record<string, unknown>
  priority: number
  aktif: boolean
}

export type RuleGroups = { completeness?: RuleRow; hot?: RuleRow; warm?: RuleRow }

export type RulePatch = { config?: Record<string, unknown>; aktif?: boolean }
export type RuleInsert = {
  nama: string
  rule_type: "keyword"
  target_kategori: RuleKategori
  config: { keywords: string[] }
  priority: number
  aktif: true
}

type Fail = { ok: false; code: "no_change" | "invalid_rule" | "invalid_keywords" | "duplicate"; message: string }

/** Pilih aturan untuk layar: kelengkapan, keyword HOT, keyword WARM. */
export function groupRules(rules: readonly RuleRow[]): RuleGroups {
  return {
    completeness: rules.find((r) => r.rule_type === "completeness"),
    hot: rules.find((r) => r.rule_type === "keyword" && r.target_kategori === "HOT"),
    warm: rules.find((r) => r.rule_type === "keyword" && r.target_kategori === "WARM"),
  }
}

export function keywordsOf(rule: Pick<RuleRow, "config">): string[] {
  const k = rule.config.keywords
  return Array.isArray(k) ? k.filter((x): x is string => typeof x === "string") : []
}

function checkKeywords(input: readonly string[]): { ok: true; value: string[] } | Fail {
  const keywords = cleanKeywords(input)
  if (keywords.length > MAX_RULE_KEYWORDS) {
    return { ok: false, code: "invalid_keywords", message: `Kata kunci maksimal ${MAX_RULE_KEYWORDS}.` }
  }
  const tooLong = keywords.find((k) => k.length > MAX_RULE_KEYWORD_LENGTH)
  if (tooLong) {
    return { ok: false, code: "invalid_keywords", message: `Satu kata kunci maksimal ${MAX_RULE_KEYWORD_LENGTH} huruf.` }
  }
  // Kata kunci yang kosong setelah dinormalkan (hanya tanda baca/emoji) tidak akan pernah cocok.
  const empty = keywords.find((k) => toPhrase(k).length === 0)
  if (empty !== undefined) {
    return { ok: false, code: "invalid_keywords", message: `Kata kunci "${empty}" tidak berisi huruf atau angka.` }
  }
  return { ok: true, value: keywords }
}

const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i])

export function planRuleUpdate(
  rule: RuleRow,
  input: { keywords?: readonly string[]; aktif?: boolean },
): { ok: true; patch: RulePatch } | Fail {
  const patch: RulePatch = {}

  if (input.keywords !== undefined) {
    if (rule.rule_type !== "keyword") {
      return { ok: false, code: "invalid_rule", message: "Aturan ini tidak memakai kata kunci." }
    }
    const checked = checkKeywords(input.keywords)
    if (!checked.ok) return checked
    if (!same(checked.value, keywordsOf(rule))) patch.config = { ...rule.config, keywords: checked.value }
  }
  if (input.aktif !== undefined && input.aktif !== rule.aktif) patch.aktif = input.aktif

  if (Object.keys(patch).length === 0) return { ok: false, code: "no_change", message: "Tidak ada yang diubah." }
  return { ok: true, patch }
}

const DEFAULTS: Record<RuleKategori, { nama: string; priority: number }> = {
  HOT: { nama: "Request khusus → saran HOT", priority: 2 },
  WARM: { nama: "Keyword minat → WARM", priority: 3 },
}

/** Buat aturan keyword HOT/WARM jika belum ada (aturan bawaan normalnya sudah ada dari seed). */
export function planRuleCreate(
  target: RuleKategori,
  keywords: readonly string[],
  existing: readonly RuleRow[],
): { ok: true; insert: RuleInsert } | Fail {
  const groups = groupRules(existing)
  if ((target === "HOT" ? groups.hot : groups.warm) !== undefined) {
    return { ok: false, code: "duplicate", message: "Aturan ini sudah ada. Ubah kata kuncinya saja." }
  }
  const checked = checkKeywords(keywords)
  if (!checked.ok) return checked
  return {
    ok: true,
    insert: {
      ...DEFAULTS[target],
      rule_type: "keyword",
      target_kategori: target,
      config: { keywords: checked.value },
      aktif: true,
    },
  }
}
