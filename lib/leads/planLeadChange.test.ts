import { describe, expect, it } from "vitest"

import { hasPendingHotSuggestion, planCategoryChange, planStageChange, type CategoryLead } from "./planLeadChange"

// Semua data DUMMY (aturan 5).
const lead = (over: Partial<CategoryLead> = {}): CategoryLead => ({
  kategori: "WARM",
  kategori_saran: "HOT",
  kategori_saran_alasan: "Ada request khusus: '1 kamar'",
  kategori_saran_dismissed: false,
  ...over,
})

describe("hasPendingHotSuggestion", () => {
  it("hanya saran HOT, belum HOT, belum diabaikan", () => {
    expect(hasPendingHotSuggestion(lead())).toBe(true)
    expect(hasPendingHotSuggestion(lead({ kategori: "HOT" }))).toBe(false)
    expect(hasPendingHotSuggestion(lead({ kategori_saran_dismissed: true }))).toBe(false)
    expect(hasPendingHotSuggestion(lead({ kategori_saran: null }))).toBe(false)
  })
})

describe("planCategoryChange — manual", () => {
  it("menyalakan override + alasan; log oleh agen", () => {
    const plan = planCategoryChange(lead({ kategori: "COLD", kategori_saran: null }), { type: "manual", kategori: "WARM", alasan: " Sudah telepon " })
    expect(plan).toEqual({
      ok: true,
      patch: { kategori: "WARM", kategori_override: true, kategori_reason: "WARM: diubah manual oleh agen · Sudah telepon" },
      guard: { kategori: "COLD" },
      activity: { type: "category_changed", payload: { from: "COLD", to: "WARM", by: "agen", reason: "Sudah telepon", action: "manual" } },
    })
  })

  it("manual ke HOT → saran dihapus", () => {
    const plan = planCategoryChange(lead(), { type: "manual", kategori: "HOT", alasan: "Sudah transfer DP" })
    expect(plan.ok && plan.patch).toMatchObject({ kategori: "HOT", kategori_override: true, kategori_saran: null, kategori_saran_alasan: null })
  })

  it("manual turun dari HOT boleh (keputusan agen), saran tidak disentuh", () => {
    const plan = planCategoryChange(lead({ kategori: "HOT", kategori_saran: null }), { type: "manual", kategori: "COLD", alasan: "Tidak jadi" })
    expect(plan.ok && plan.patch).toEqual({ kategori: "COLD", kategori_override: true, kategori_reason: "COLD: diubah manual oleh agen · Tidak jadi" })
  })

  it("kategori sama → no_change; alasan < 3 / > 200 huruf → invalid_reason", () => {
    expect(planCategoryChange(lead(), { type: "manual", kategori: "WARM", alasan: "alasan ok" })).toEqual({ ok: false, code: "no_change" })
    expect(planCategoryChange(lead(), { type: "manual", kategori: "COLD", alasan: " ab " })).toEqual({ ok: false, code: "invalid_reason" })
    expect(planCategoryChange(lead(), { type: "manual", kategori: "COLD", alasan: "a".repeat(201) })).toEqual({ ok: false, code: "invalid_reason" })
  })
})

describe("planCategoryChange — saran HOT (aturan 2: agen yang memutuskan)", () => {
  it("Jadikan HOT → HOT, saran dihapus, override TIDAK dinyalakan", () => {
    const plan = planCategoryChange(lead(), { type: "accept" })
    expect(plan).toEqual({
      ok: true,
      patch: {
        kategori: "HOT",
        kategori_reason: "HOT: saran diterima agen · Ada request khusus: '1 kamar'",
        kategori_saran: null,
        kategori_saran_alasan: null,
      },
      guard: { kategori: "WARM", kategori_saran: "HOT" },
      activity: {
        type: "category_changed",
        payload: { from: "WARM", to: "HOT", by: "agen", reason: "Ada request khusus: '1 kamar'", action: "saran_accepted" },
      },
    })
    expect(plan.ok && "kategori_override" in plan.patch).toBe(false)
  })

  it("Abaikan → dismissed + saran dihapus, kategori tetap", () => {
    const plan = planCategoryChange(lead(), { type: "dismiss" })
    expect(plan.ok && plan.patch).toEqual({ kategori_saran_dismissed: true, kategori_saran: null, kategori_saran_alasan: null })
    expect(plan.ok && plan.activity.payload).toMatchObject({ from: "WARM", to: "WARM", action: "saran_dismissed" })
  })

  it("tidak ada saran yang menunggu → no_suggestion", () => {
    for (const l of [lead({ kategori_saran: null }), lead({ kategori: "HOT" }), lead({ kategori_saran_dismissed: true })]) {
      expect(planCategoryChange(l, { type: "accept" })).toEqual({ ok: false, code: "no_suggestion" })
      expect(planCategoryChange(l, { type: "dismiss" })).toEqual({ ok: false, code: "no_suggestion" })
    }
  })
})

describe("planStageChange", () => {
  it("maju / mundur boleh; log oleh agen", () => {
    expect(planStageChange({ tahap: "Dihubungi" }, "Negosiasi")).toEqual({
      ok: true,
      patch: { tahap: "Negosiasi" },
      guard: { tahap: "Dihubungi" },
      activity: { type: "stage_changed", payload: { from: "Dihubungi", to: "Negosiasi", by: "agen" } },
      closesFollowUps: false,
    })
    expect(planStageChange({ tahap: "Batal" }, "Dihubungi").ok).toBe(true)
  })

  it("Closing / Batal ditandai (follow-up dibatalkan trigger DB)", () => {
    const closing = planStageChange({ tahap: "DP" }, "Closing")
    const batal = planStageChange({ tahap: "Baru" }, "Batal")
    expect(closing.ok && closing.closesFollowUps).toBe(true)
    expect(batal.ok && batal.closesFollowUps).toBe(true)
  })

  it("tahap sama → no_change", () => {
    expect(planStageChange({ tahap: "DP" }, "DP")).toEqual({ ok: false, code: "no_change" })
  })
})
