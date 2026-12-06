// 5c. mergeFields(lead, extracted) — gabungkan hasil ekstraksi ke data lead.
// Fungsi murni (tanpa DB). ATURAN 3: input manual agen tidak pernah ditimpa.
//   - Kolom tunggal diisi hanya jika kosong (tanpa sumber) atau field_sources[kolom] = "auto".
//   - Prioritas digabung (union) — KECUALI field_sources.prioritas = "manual": pilihan agen
//     tidak ditambah otomatis lagi (revisi desain 5c, keputusan user 6 Des Sesi 5e).
//   - Request khusus: keyword baru ditambahkan ke teks auto; teks manual tidak diubah,
//     tetapi keyword baru tetap dilaporkan (newRequestKhusus) agar saran HOT bisa muncul lagi.

import { PRIORITAS_KEYWORDS, type ExtractedFields, type Prioritas } from "./extractFields"
import { containsPhrase, normalize, toPhrase } from "./normalize"

export type FieldSource = "auto" | "manual"
export type FieldSources = Partial<Record<string, FieldSource>>

export type MergeableLead = {
  jumlah_pax: number | null
  package_id: string | null
  prioritas: readonly Prioritas[]
  request_khusus: string | null
  field_sources: FieldSources
}

export type MergeChanges = Partial<{
  jumlah_pax: number
  package_id: string
  prioritas: Prioritas[]
  request_khusus: string
}>

export type MergeResult = {
  /** Hanya kolom yang benar-benar berubah. */
  changes: MergeChanges
  /** field_sources lengkap setelah digabung. */
  field_sources: FieldSources
  /** Keyword request khusus yang belum pernah tercatat di lead. */
  newRequestKhusus: string[]
}

const PRIORITAS_ORDER = Object.keys(PRIORITAS_KEYWORDS) as Prioritas[]

/** Boleh diisi otomatis: sumber "auto", atau belum ada sumber dan nilainya masih kosong. */
function canFill(source: FieldSource | undefined, current: unknown): boolean {
  if (source === "manual") return false
  if (source === "auto") return true
  return current === null || current === undefined
}

export function mergeFields(lead: MergeableLead, extracted: ExtractedFields): MergeResult {
  const changes: MergeChanges = {}
  const field_sources: FieldSources = { ...lead.field_sources }

  // Kolom tunggal: Jumlah Pax & Jenis Paket.
  if (extracted.jumlah_pax !== null && extracted.jumlah_pax !== lead.jumlah_pax) {
    if (canFill(lead.field_sources.jumlah_pax, lead.jumlah_pax)) {
      changes.jumlah_pax = extracted.jumlah_pax
      field_sources.jumlah_pax = "auto"
    }
  }
  if (extracted.package_id !== null && extracted.package_id !== lead.package_id) {
    if (canFill(lead.field_sources.package_id, lead.package_id)) {
      changes.package_id = extracted.package_id
      field_sources.package_id = "auto"
    }
  }

  // Prioritas: union, urutan tetap Jadwal · Harga · Fasilitas.
  // Aturan 3: jika agen sudah mengatur Prioritas (manual), sistem tidak menambah apa pun.
  const added = lead.field_sources.prioritas === "manual" ? [] : extracted.prioritas.filter((p) => !lead.prioritas.includes(p))
  if (added.length > 0) {
    const union = new Set<Prioritas>([...lead.prioritas, ...added])
    changes.prioritas = PRIORITAS_ORDER.filter((p) => union.has(p))
    field_sources.prioritas = "auto"
  }

  // Request khusus: keyword yang belum tertulis di teks lead (tanpa peduli huruf besar/kecil).
  const currentText = lead.request_khusus?.trim() ?? ""
  const currentTokens = normalize(currentText).tokens
  const newRequestKhusus = extracted.request_khusus.filter((k) => !containsPhrase(currentTokens, toPhrase(k)))

  if (newRequestKhusus.length > 0 && canFill(lead.field_sources.request_khusus, currentText || null)) {
    changes.request_khusus = [currentText, ...newRequestKhusus].filter(Boolean).join(", ")
    field_sources.request_khusus = "auto"
  }

  return { changes, field_sources, newRequestKhusus }
}
