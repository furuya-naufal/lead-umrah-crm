// Ubah hasil classifyLead() jadi patch kolom kategori — fungsi murni, dipakai bersama oleh
// planInbound (pesan masuk) dan planLeadEdit (edit Data Lead, Sesi 5e).
//
// Perbaikan 5e: jika kategori adalah KEPUTUSAN AGEN (kategori_override = true, atau HOT),
// kategori_reason yang sudah ada TIDAK ditimpa teks umum dari classifyLead
// ("…: diatur manual oleh agen" / "HOT: dipilih agen"), supaya alasan agen dari 5d
// (mis. "WARM: diubah manual oleh agen · Sudah telepon") tidak hilang saat pesan berikutnya masuk.

import type { ClassifyResult, Kategori } from "@/lib/core/classifyLead"

export type ClassifiedLead = {
  kategori: Kategori
  kategori_override: boolean
  kategori_reason: string | null
  kategori_saran: Kategori | null
  kategori_saran_alasan: string | null
  kategori_saran_dismissed: boolean
}

export type ClassificationPatch = Partial<
  Pick<ClassifiedLead, "kategori" | "kategori_reason" | "kategori_saran" | "kategori_saran_alasan" | "kategori_saran_dismissed">
>

export function classificationPatch(
  lead: ClassifiedLead,
  result: ClassifyResult,
): { patch: ClassificationPatch; categoryChange: { from: Kategori; to: Kategori; reason: string } | null } {
  const patch: ClassificationPatch = {}
  let categoryChange: { from: Kategori; to: Kategori; reason: string } | null = null

  if (result.kategori !== lead.kategori) {
    patch.kategori = result.kategori
    categoryChange = { from: lead.kategori, to: result.kategori, reason: result.kategori_reason }
  }

  const agentDecided = lead.kategori_override || lead.kategori === "HOT"
  const keepReason = agentDecided && result.kategori === lead.kategori && Boolean(lead.kategori_reason?.trim())
  if (!keepReason && result.kategori_reason !== lead.kategori_reason) patch.kategori_reason = result.kategori_reason

  if (result.kategori_saran !== lead.kategori_saran) patch.kategori_saran = result.kategori_saran
  if (result.kategori_saran_alasan !== lead.kategori_saran_alasan) patch.kategori_saran_alasan = result.kategori_saran_alasan
  if (result.kategori_saran_dismissed !== lead.kategori_saran_dismissed) {
    patch.kategori_saran_dismissed = result.kategori_saran_dismissed
  }

  return { patch, categoryChange }
}
