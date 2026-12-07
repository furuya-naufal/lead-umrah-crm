// planLeadCreate() — agen menambah lead MANUAL (endpoint #5, Sesi 9c). Fungsi murni (tanpa DB).
//
// ATURAN 3: kolom yang DIISI agen → field_sources = "manual" (tidak pernah ditimpa ekstraksi).
//   Kolom yang dibiarkan kosong tidak dicatat, jadi pesan masuk nanti boleh mengisinya otomatis.
// ATURAN 2: kategori dihitung classifyLead (COLD ↔ WARM otomatis). Tidak pernah otomatis HOT;
//   request khusus pada lead WARM hanya memunculkan SARAN HOT.
// Tahap awal = Baru (default DB). Follow-up 3/5/7 dibuat trigger database dari tanggal_masuk.
// Lead manual: wa_account_id = null, bukan simulasi (nomor & datanya diketik agen sendiri).

import { classifyLead, type CategoryRule, type Kategori } from "@/lib/core/classifyLead"
import type { FieldSources } from "@/lib/core/mergeFields"
import { normalizePhone } from "@/lib/waba/payload"
import { EDITABLE_FIELDS, normalizeEdit, type EditableValues, type LeadEdits } from "./planLeadEdit"

export type LeadCreateInput = LeadEdits & { no_telp: string }

export type LeadInsert = Partial<EditableValues> & {
  no_telp: string
  kategori: Kategori
  kategori_reason: string
  kategori_saran: Kategori | null
  kategori_saran_alasan: string | null
  kategori_saran_dismissed: boolean
  field_sources: FieldSources
}

export type CreateActivity =
  | { type: "lead_created"; payload: { via: "manual"; is_simulated: false; fields: string[] } }
  | { type: "category_changed"; payload: { from: Kategori; to: Kategori; reason: string; by: "system" } }

export type CreatePlan =
  | { ok: false; code: "invalid_phone"; message: string }
  | { ok: true; insert: LeadInsert; activities: CreateActivity[] }

const isEmptyValue = (v: unknown) => v === null || v === undefined || (Array.isArray(v) && v.length === 0)

export function planLeadCreate(input: LeadCreateInput, rules: readonly CategoryRule[]): CreatePlan {
  const no_telp = normalizePhone(input.no_telp)
  if (!no_telp) {
    return { ok: false, code: "invalid_phone", message: "Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890 atau 62812…" }
  }

  const values: Partial<EditableValues> = {}
  const field_sources: FieldSources = {}
  const filled: string[] = []
  for (const field of EDITABLE_FIELDS) {
    if (!(field in input)) continue
    const value = normalizeEdit(field, input[field] as EditableValues[typeof field])
    if (isEmptyValue(value)) continue
    Object.assign(values, { [field]: value })
    field_sources[field] = "manual"
    filled.push(field)
  }

  const result = classifyLead({
    lead: {
      nama: values.nama ?? null,
      package_id: values.package_id ?? null,
      jumlah_pax: values.jumlah_pax ?? null,
      kategori: "COLD",
      kategori_override: false,
      request_khusus: values.request_khusus ?? null,
      kategori_saran_dismissed: false,
    },
    rules,
    newRequestKhusus: false,
  })

  const activities: CreateActivity[] = [{ type: "lead_created", payload: { via: "manual", is_simulated: false, fields: filled } }]
  if (result.kategori !== "COLD") {
    activities.push({
      type: "category_changed",
      payload: { from: "COLD", to: result.kategori, reason: result.kategori_reason, by: "system" },
    })
  }

  return {
    ok: true,
    insert: {
      ...values,
      no_telp,
      kategori: result.kategori,
      kategori_reason: result.kategori_reason,
      kategori_saran: result.kategori_saran,
      kategori_saran_alasan: result.kategori_saran_alasan,
      kategori_saran_dismissed: result.kategori_saran_dismissed,
      field_sources,
    },
    activities,
  }
}
