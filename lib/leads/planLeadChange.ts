// Ubah kategori & tahap oleh agen (endpoint #7 & #8, Sesi 5d) — fungsi murni (tanpa DB).
//
// Kategori (aturan 2 & keputusan 6 Des):
//   - manual  : kategori + alasan wajib → kategori_override = true (COLD/WARM otomatis berhenti
//               untuk lead ini; KETERBATASAN: belum bisa dikembalikan ke otomatis).
//   - accept  : "Jadikan HOT" dari saran → kategori HOT, saran dihapus. Override TIDAK dinyalakan
//               (HOT memang tidak pernah turun otomatis, 5d langkah 2).
//   - dismiss : "Abaikan" → kategori_saran_dismissed = true + saran dihapus (badge Inbox hilang).
//               Request khusus baru di pesan berikutnya me-reset dismissed (mergeFields/planInbound).
// Tahap: boleh pindah ke tahap mana saja (maju/mundur). Closing/Batal → follow-up pending
//   dibatalkan oleh trigger DB. KETERBATASAN: dibuka lagi dari Batal tidak membuat follow-up baru.
//
// `guard` = kolom yang harus masih bernilai sama saat UPDATE (update bersyarat). Jika lead sudah
// berubah duluan (mis. pesan masuk mengubah kategori), UPDATE tidak kena → route menjawab 409.

export type Kategori = "COLD" | "WARM" | "HOT"
export type Tahap = "Baru" | "Dihubungi" | "Negosiasi" | "DP" | "Closing" | "Batal"

export const KATEGORI_VALUES: readonly Kategori[] = ["COLD", "WARM", "HOT"]
export const TAHAP_VALUES: readonly Tahap[] = ["Baru", "Dihubungi", "Negosiasi", "DP", "Closing", "Batal"]

export const MIN_REASON_LENGTH = 3
export const MAX_REASON_LENGTH = 200

export type CategoryLead = {
  kategori: Kategori
  kategori_saran: Kategori | null
  kategori_saran_alasan: string | null
  kategori_saran_dismissed: boolean
}

export type CategoryAction =
  | { type: "manual"; kategori: Kategori; alasan: string }
  | { type: "accept" }
  | { type: "dismiss" }

export type CategoryPatch = Partial<{
  kategori: Kategori
  kategori_override: boolean
  kategori_reason: string
  kategori_saran: null
  kategori_saran_alasan: null
  kategori_saran_dismissed: boolean
}>

export type CategoryActivity = {
  type: "category_changed"
  payload: {
    from: Kategori
    to: Kategori
    by: "agen"
    reason: string | null
    action: "manual" | "saran_accepted" | "saran_dismissed"
  }
}

export type CategoryPlan =
  | { ok: false; code: "no_change" | "invalid_reason" | "no_suggestion" }
  | { ok: true; patch: CategoryPatch; guard: Partial<CategoryLead>; activity: CategoryActivity }

/** Saran HOT masih menunggu keputusan agen (sama dengan banner/badge di UI). */
export function hasPendingHotSuggestion(lead: CategoryLead): boolean {
  return lead.kategori_saran === "HOT" && lead.kategori !== "HOT" && !lead.kategori_saran_dismissed
}

export function planCategoryChange(lead: CategoryLead, action: CategoryAction): CategoryPlan {
  if (action.type === "manual") {
    const alasan = action.alasan.trim()
    if (alasan.length < MIN_REASON_LENGTH || alasan.length > MAX_REASON_LENGTH) return { ok: false, code: "invalid_reason" }
    if (action.kategori === lead.kategori) return { ok: false, code: "no_change" }
    const patch: CategoryPatch = {
      kategori: action.kategori,
      kategori_override: true,
      kategori_reason: `${action.kategori}: diubah manual oleh agen · ${alasan}`,
    }
    // Sudah HOT → saran HOT tidak relevan lagi.
    if (action.kategori === "HOT") Object.assign(patch, { kategori_saran: null, kategori_saran_alasan: null })
    return {
      ok: true,
      patch,
      guard: { kategori: lead.kategori },
      activity: {
        type: "category_changed",
        payload: { from: lead.kategori, to: action.kategori, by: "agen", reason: alasan, action: "manual" },
      },
    }
  }

  if (!hasPendingHotSuggestion(lead)) return { ok: false, code: "no_suggestion" }
  const saranAlasan = lead.kategori_saran_alasan?.trim() || null

  if (action.type === "accept") {
    return {
      ok: true,
      patch: {
        kategori: "HOT",
        kategori_reason: `HOT: saran diterima agen${saranAlasan ? ` · ${saranAlasan}` : ""}`,
        kategori_saran: null,
        kategori_saran_alasan: null,
      },
      guard: { kategori: lead.kategori, kategori_saran: "HOT" },
      activity: {
        type: "category_changed",
        payload: { from: lead.kategori, to: "HOT", by: "agen", reason: saranAlasan, action: "saran_accepted" },
      },
    }
  }

  return {
    ok: true,
    patch: { kategori_saran_dismissed: true, kategori_saran: null, kategori_saran_alasan: null },
    guard: { kategori: lead.kategori, kategori_saran: "HOT" },
    activity: {
      type: "category_changed",
      payload: { from: lead.kategori, to: lead.kategori, by: "agen", reason: saranAlasan, action: "saran_dismissed" },
    },
  }
}

export type StageActivity = {
  type: "stage_changed"
  payload: { from: Tahap; to: Tahap; by: "agen" }
}

export type StagePlan =
  | { ok: false; code: "no_change" }
  | { ok: true; patch: { tahap: Tahap }; guard: { tahap: Tahap }; activity: StageActivity; closesFollowUps: boolean }

export function planStageChange(lead: { tahap: Tahap }, to: Tahap): StagePlan {
  if (to === lead.tahap) return { ok: false, code: "no_change" }
  return {
    ok: true,
    patch: { tahap: to },
    guard: { tahap: lead.tahap },
    activity: { type: "stage_changed", payload: { from: lead.tahap, to, by: "agen" } },
    // Info saja: pembatalan dikerjakan trigger DB (keputusan 4 Des), bukan oleh route.
    closesFollowUps: to === "Closing" || to === "Batal",
  }
}
