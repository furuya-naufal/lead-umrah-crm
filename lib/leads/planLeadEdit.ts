// planLeadEdit() — agen mengedit panel Data Lead (endpoint #6, Sesi 5e). Fungsi murni (tanpa DB).
//
// ATURAN 3: setiap kolom yang BENAR-BENAR berubah → field_sources[kolom] = "manual", sehingga
//   ekstraksi otomatis tidak pernah menimpanya lagi (mergeFields / planInbound).
//   - Kolom yang tidak berubah tetap dengan sumber lamanya (badge "otomatis" tetap).
//   - Mengosongkan kolom juga = manual (kosong): sistem tidak mengisinya lagi (keputusan 6 Des).
// Setelah itu kategori dihitung ulang dengan classifyLead (COLD ↔ WARM otomatis; override &
//   HOT tidak diubah; saran HOT ikut dihitung ulang). Status "Abaikan" TIDAK di-reset oleh
//   edit manual (newRequestKhusus = false) — reset hanya dari keyword baru di pesan masuk.
//
// Client hanya mengirim kolom yang diubah agen (dibanding isi form saat sheet dibuka), supaya
// nilai lama di form tidak menimpa kolom yang baru saja diisi otomatis oleh pesan masuk.

import { classifyLead, type CategoryRule } from "@/lib/core/classifyLead"
import type { Prioritas } from "@/lib/core/extractFields"
import type { FieldSources } from "@/lib/core/mergeFields"
import { classificationPatch, type ClassificationPatch, type ClassifiedLead } from "./classificationPatch"

export type Sumber = "Referral" | "Meta Ads" | "Repeat Order"

export const SUMBER_VALUES: readonly Sumber[] = ["Referral", "Meta Ads", "Repeat Order"]
export const PRIORITAS_VALUES: readonly Prioritas[] = ["Jadwal", "Harga", "Fasilitas"]

/** Kolom yang bisa diedit agen di panel Data Lead (No Telp & Tanggal Masuk tidak). */
export const EDITABLE_FIELDS = [
  "nama",
  "package_id",
  "jumlah_pax",
  "daerah",
  "sumber",
  "prioritas",
  "request_khusus",
  "keterangan",
] as const
export type EditableField = (typeof EDITABLE_FIELDS)[number]

export const LIMITS = {
  nama: 80,
  daerah: 80,
  request_khusus: 300,
  keterangan: 1000,
  paxMin: 1,
  paxMax: 99,
} as const

export type EditableValues = {
  nama: string | null
  package_id: string | null
  jumlah_pax: number | null
  daerah: string | null
  sumber: Sumber | null
  prioritas: Prioritas[]
  request_khusus: string | null
  keterangan: string | null
}

export type EditableLead = EditableValues &
  ClassifiedLead & {
    field_sources: FieldSources
  }

export type LeadEdits = Partial<EditableValues>

export type EditPatch = Partial<EditableValues> & ClassificationPatch & { field_sources?: FieldSources }

export type EditActivity =
  | {
      type: "field_updated"
      payload: {
        field: EditableField
        from: unknown
        to: unknown
        source: "manual"
        /** Nama paket (khusus package_id), supaya log terbaca. */
        from_label?: string | null
        to_label?: string | null
      }
    }
  | { type: "category_changed"; payload: { from: string; to: string; reason: string; by: "system" } }

export type EditPlan = { ok: false; code: "no_change" } | { ok: true; patch: EditPatch; activities: EditActivity[] }

/** Teks: dirapikan, kosong → null. */
function cleanText(v: string | null | undefined): string | null {
  const t = v?.replace(/\s+/g, " ").trim() ?? ""
  return t === "" ? null : t
}

/** Keterangan boleh multi-baris: hanya dirapikan ujungnya. */
function cleanMultiline(v: string | null | undefined): string | null {
  const t = v?.trim() ?? ""
  return t === "" ? null : t
}

/** Prioritas: tanpa duplikat, urutan tetap Jadwal · Harga · Fasilitas. */
function cleanPrioritas(v: readonly Prioritas[]): Prioritas[] {
  return PRIORITAS_VALUES.filter((p) => v.includes(p))
}

/** Rapikan satu nilai kolom (dipakai juga oleh planLeadCreate). */
export function normalizeEdit<K extends EditableField>(field: K, value: EditableValues[K]): EditableValues[K] {
  switch (field) {
    case "keterangan":
      return cleanMultiline(value as string | null) as EditableValues[K]
    case "nama":
    case "daerah":
    case "request_khusus":
      return cleanText(value as string | null) as EditableValues[K]
    case "prioritas":
      return cleanPrioritas(value as Prioritas[]) as EditableValues[K]
    default:
      return value
  }
}

function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => x === b[i])
  return (a ?? null) === (b ?? null)
}

export function planLeadEdit(
  lead: EditableLead,
  edits: LeadEdits,
  rules: readonly CategoryRule[],
  packageNames: Readonly<Record<string, string>> = {},
): EditPlan {
  const patch: EditPatch = {}
  const activities: EditActivity[] = []
  const field_sources: FieldSources = { ...lead.field_sources }

  for (const field of EDITABLE_FIELDS) {
    if (!(field in edits)) continue
    const to = normalizeEdit(field, edits[field] as EditableValues[typeof field])
    const from = lead[field]
    const fromCompare = field === "prioritas" ? cleanPrioritas(from as Prioritas[]) : from
    if (sameValue(fromCompare, to)) continue

    Object.assign(patch, { [field]: to })
    field_sources[field] = "manual"
    activities.push({
      type: "field_updated",
      payload: {
        field,
        from,
        to,
        source: "manual",
        ...(field === "package_id"
          ? {
              from_label: from ? (packageNames[from as string] ?? null) : null,
              to_label: to ? (packageNames[to as string] ?? null) : null,
            }
          : {}),
      },
    })
  }

  if (activities.length === 0) return { ok: false, code: "no_change" }
  patch.field_sources = field_sources

  // Hitung ulang kategori pada lead SETELAH diedit (tanpa messageText: keyword WARM hanya dari pesan).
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
    newRequestKhusus: false,
  })
  const classified = classificationPatch(lead, result)
  Object.assign(patch, classified.patch)
  if (classified.categoryChange) {
    activities.push({ type: "category_changed", payload: { ...classified.categoryChange, by: "system" } })
  }

  return { ok: true, patch, activities }
}
