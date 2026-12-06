// 5d. classifyLead — rule engine kategori COLD/WARM/HOT (rule-based & explainable).
// Fungsi murni (tanpa DB). Urutan evaluasi berhenti pada langkah yang menentukan:
//   1. Override manual → kategori tidak diubah (saran HOT tetap boleh, langkah 5).
//   2. HOT tidak pernah turun.
//   3. Keyword WARM buatan agen (butuh messageText; keputusan 6 Des) → COLD jadi WARM.
//   4. Kelengkapan Nama + Jenis Paket + Jumlah Pax → WARM, selain itu COLD.
//   5. Saran HOT: WARM + request khusus + belum di-Abaikan → kategori_saran = HOT.
// ATURAN 2: hasil TIDAK PERNAH HOT kecuali lead sudah HOT (dipilih agen).

import { containsPhrase, normalize, toPhrase } from "./normalize"

export type Kategori = "COLD" | "WARM" | "HOT"

export type CategoryRule = {
  nama?: string
  rule_type: "completeness" | "keyword"
  target_kategori: Kategori
  config: { fields?: readonly string[]; keywords?: readonly string[] }
  priority: number
  aktif: boolean
}

export type ClassifiableLead = {
  nama: string | null
  package_id: string | null
  jumlah_pax: number | null
  kategori: Kategori
  kategori_override: boolean
  request_khusus: string | null
  kategori_saran_dismissed: boolean
}

export type ClassifyInput = {
  lead: ClassifiableLead
  rules: readonly CategoryRule[]
  /** Pesan masuk terbaru (opsional) untuk aturan keyword WARM. */
  messageText?: string
  /** true jika ada keyword request khusus baru (dari mergeFields) → status Abaikan di-reset. */
  newRequestKhusus?: boolean
}

export type ClassifyResult = {
  kategori: Kategori
  kategori_reason: string
  kategori_saran: Kategori | null
  kategori_saran_alasan: string | null
  kategori_saran_dismissed: boolean
}

const DEFAULT_REQUIRED_FIELDS = ["nama", "package_id", "jumlah_pax"] as const

const FIELD_LABELS: Record<string, string> = {
  nama: "Nama",
  package_id: "Jenis Paket",
  jumlah_pax: "Jumlah Pax",
}

function isFilled(value: unknown): boolean {
  if (value === null || value === undefined) return false
  if (typeof value === "string") return value.trim() !== ""
  return true
}

function decideKategori(
  lead: ClassifiableLead,
  rules: readonly CategoryRule[],
  messageText: string | undefined,
): { kategori: Kategori; reason: string } {
  // 1. Override manual.
  if (lead.kategori_override) {
    return { kategori: lead.kategori, reason: `${lead.kategori}: diatur manual oleh agen` }
  }

  // 2. HOT tidak pernah turun.
  if (lead.kategori === "HOT") {
    return { kategori: "HOT", reason: "HOT: dipilih agen" }
  }

  const active = [...rules].filter((r) => r.aktif).sort((a, b) => a.priority - b.priority)

  // 3. Keyword WARM buatan agen.
  if (messageText) {
    const tokens = normalize(messageText).tokens
    for (const rule of active) {
      if (rule.rule_type !== "keyword" || rule.target_kategori !== "WARM") continue
      const hit = (rule.config.keywords ?? []).find((k) => containsPhrase(tokens, toPhrase(k)))
      if (hit) return { kategori: "WARM", reason: `WARM: pesan memuat keyword '${hit}'` }
    }
  }

  // 4. Kelengkapan.
  const completeness = active.find((r) => r.rule_type === "completeness")
  if (!completeness) {
    return { kategori: lead.kategori, reason: `${lead.kategori}: aturan kelengkapan nonaktif` }
  }
  const fields = completeness.config.fields?.length ? completeness.config.fields : DEFAULT_REQUIRED_FIELDS
  const label = (f: string) => FIELD_LABELS[f] ?? f
  const missing = fields.filter((f) => !isFilled(lead[f as keyof ClassifiableLead]))

  return missing.length === 0
    ? { kategori: "WARM", reason: `WARM: ${fields.map(label).join(", ")} lengkap` }
    : { kategori: "COLD", reason: `COLD: ${missing.map(label).join(", ")} belum ada` }
}

export function classifyLead({ lead, rules, messageText, newRequestKhusus = false }: ClassifyInput): ClassifyResult {
  const { kategori, reason } = decideKategori(lead, rules, messageText)

  // Request khusus baru → saran yang pernah di-Abaikan boleh muncul lagi.
  const dismissed = newRequestKhusus ? false : lead.kategori_saran_dismissed

  // 5. Saran HOT (tidak pernah otomatis).
  const hotRuleActive = rules.some((r) => r.aktif && r.rule_type === "keyword" && r.target_kategori === "HOT")
  const request = lead.request_khusus?.trim() ?? ""
  const suggestHot = kategori === "WARM" && request !== "" && !dismissed && hotRuleActive

  return {
    kategori,
    kategori_reason: reason,
    kategori_saran: suggestHot ? "HOT" : null,
    kategori_saran_alasan: suggestHot ? `Ada request khusus: '${request}'` : null,
    kategori_saran_dismissed: dismissed,
  }
}
