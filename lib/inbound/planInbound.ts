// planInbound() — "otak" pesan masuk, tanpa DB (ATURAN 6).
// Menerima kondisi lead + pesan baru, menjalankan extractFields → mergeFields → classifyLead,
// lalu mengembalikan RENCANA perubahan: kolom lead yang berubah + activities yang perlu dicatat.
// processInbound() (Sesi 4b) hanya menyimpan rencana ini ke database.
//
// ATURAN 2: tidak pernah otomatis HOT (hanya kategori_saran).
// ATURAN 3: kolom manual agen tidak pernah ditimpa (lewat mergeFields + cek nama di bawah).

import { classifyLead, type CategoryRule, type Kategori } from "@/lib/core/classifyLead"
import { extractFields, type PackageOption, type Prioritas } from "@/lib/core/extractFields"
import { mergeFields, type FieldSources } from "@/lib/core/mergeFields"
import type { InboundKind } from "@/lib/waba/payload"

export type PlannableLead = {
  nama: string | null
  package_id: string | null
  jumlah_pax: number | null
  prioritas: Prioritas[]
  request_khusus: string | null
  field_sources: FieldSources
  kategori: Kategori
  kategori_override: boolean
  kategori_reason: string | null
  kategori_saran: Kategori | null
  kategori_saran_alasan: string | null
  kategori_saran_dismissed: boolean
}

export type InboundInput = {
  kind: InboundKind
  body: string | null
  profileName: string | null
}

export type LeadPatch = Partial<PlannableLead>

export type PlannedActivity =
  | {
      type: "field_updated"
      payload: { field: string; from: unknown; to: unknown; source: "auto" }
    }
  | {
      type: "category_changed"
      payload: { from: Kategori; to: Kategori; reason: string; by: "system" }
    }

export type InboundPlan = {
  /** Hanya kolom yang benar-benar berubah (kosong = tidak ada yang perlu di-update). */
  patch: LeadPatch
  activities: PlannedActivity[]
}

/** Keyword request khusus = keyword dari aturan HOT yang AKTIF (seed: 1 kamar, kursi roda, ...). */
export function hotKeywordsFrom(rules: readonly CategoryRule[]): string[] {
  return rules
    .filter((r) => r.aktif && r.rule_type === "keyword" && r.target_kategori === "HOT")
    .flatMap((r) => r.config.keywords ?? [])
}

const isEmpty = (v: string | null) => v === null || v.trim() === ""

export function planInbound(
  lead: PlannableLead,
  message: InboundInput,
  packages: readonly PackageOption[],
  rules: readonly CategoryRule[],
): InboundPlan {
  const patch: LeadPatch = {}
  const activities: PlannedActivity[] = []

  // Nama dari profil WA: hanya jika masih kosong dan bukan input manual agen.
  const profileName = message.profileName?.trim()
  let field_sources: FieldSources = { ...lead.field_sources }
  if (profileName && isEmpty(lead.nama) && lead.field_sources.nama !== "manual") {
    patch.nama = profileName
    field_sources.nama = "auto"
    activities.push({ type: "field_updated", payload: { field: "nama", from: lead.nama, to: profileName, source: "auto" } })
  }

  // Pesan non-teks (VN, gambar, dll.) tidak diproses rule engine (desain 3b).
  const text = message.kind === "text" ? (message.body ?? "").trim() : ""
  if (text === "") {
    if (patch.nama !== undefined) patch.field_sources = field_sources
    return { patch, activities }
  }

  // 1. Ekstraksi + gabung (mergeFields menjaga kolom manual).
  const extracted = extractFields(text, packages, hotKeywordsFrom(rules))
  const merged = mergeFields(
    {
      jumlah_pax: lead.jumlah_pax,
      package_id: lead.package_id,
      prioritas: lead.prioritas,
      request_khusus: lead.request_khusus,
      field_sources,
    },
    extracted,
  )
  field_sources = merged.field_sources

  for (const [field, to] of Object.entries(merged.changes)) {
    const from = lead[field as keyof PlannableLead]
    Object.assign(patch, { [field]: to })
    activities.push({ type: "field_updated", payload: { field, from, to, source: "auto" } })
  }

  // 2. Rule engine kategori pada lead SETELAH digabung.
  const after = { ...lead, ...patch }
  const result = classifyLead({
    lead: {
      nama: after.nama,
      package_id: after.package_id,
      jumlah_pax: after.jumlah_pax,
      kategori: lead.kategori,
      kategori_override: lead.kategori_override,
      request_khusus: after.request_khusus,
      kategori_saran_dismissed: lead.kategori_saran_dismissed,
    },
    rules,
    messageText: text,
    newRequestKhusus: merged.newRequestKhusus.length > 0,
  })

  if (result.kategori !== lead.kategori) {
    patch.kategori = result.kategori
    activities.push({
      type: "category_changed",
      payload: { from: lead.kategori, to: result.kategori, reason: result.kategori_reason, by: "system" },
    })
  }
  if (result.kategori_reason !== lead.kategori_reason) patch.kategori_reason = result.kategori_reason
  if (result.kategori_saran !== lead.kategori_saran) patch.kategori_saran = result.kategori_saran
  if (result.kategori_saran_alasan !== lead.kategori_saran_alasan) patch.kategori_saran_alasan = result.kategori_saran_alasan
  if (result.kategori_saran_dismissed !== lead.kategori_saran_dismissed) {
    patch.kategori_saran_dismissed = result.kategori_saran_dismissed
  }

  if (JSON.stringify(field_sources) !== JSON.stringify(lead.field_sources)) patch.field_sources = field_sources

  return { patch, activities }
}
