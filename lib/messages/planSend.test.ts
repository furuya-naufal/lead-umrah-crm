import { describe, expect, it } from "vitest"

import {
  buildSendActivities,
  isWithinReplyWindow,
  MAX_BODY_LENGTH,
  planSend,
  waMeLink,
  type SendableLead,
} from "./planSend"

// Semua data DUMMY (aturan 5).
const NOW = new Date("2026-12-06T10:00:00.000Z")
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString()

const lead = (over: Partial<SendableLead> = {}): SendableLead => ({
  tahap: "Baru",
  last_inbound_at: hoursAgo(2),
  is_simulated: true,
  ...over,
})

describe("isWithinReplyWindow (jendela 24 jam WABA)", () => {
  it("≤ 24 jam → boleh", () => {
    expect(isWithinReplyWindow(hoursAgo(2), NOW)).toBe(true)
    expect(isWithinReplyWindow(hoursAgo(24), NOW)).toBe(true) // tepat 24 jam masih boleh
  })
  it("> 24 jam → tidak boleh", () => {
    expect(isWithinReplyWindow(new Date(NOW.getTime() - 24 * 3_600_000 - 1).toISOString(), NOW)).toBe(false)
    expect(isWithinReplyWindow(hoursAgo(72), NOW)).toBe(false)
  })
  it("belum pernah ada pesan masuk / tanggal rusak → tidak boleh", () => {
    expect(isWithinReplyWindow(null, NOW)).toBe(false)
    expect(isWithinReplyWindow("bukan tanggal", NOW)).toBe(false)
  })
})

describe("planSend", () => {
  it("dalam 24 jam + tahap Baru → kirim + pindah ke Dihubungi", () => {
    expect(planSend(lead(), "  Waalaikumsalam kak  ", NOW)).toEqual({
      ok: true,
      body: "Waalaikumsalam kak",
      callWaba: false,
      stageChange: { from: "Baru", to: "Dihubungi" },
    })
  })

  it("tahap selain Baru → tahap tidak diubah", () => {
    for (const tahap of ["Dihubungi", "Negosiasi", "DP", "Closing", "Batal"] as const) {
      const plan = planSend(lead({ tahap }), "halo", NOW)
      expect(plan.ok && plan.stageChange).toBeNull()
    }
  })

  it("lead simulasi TIDAK PERNAH memanggil Meta (aturan 4); lead asli → lewat WabaClient", () => {
    const sim = planSend(lead({ is_simulated: true }), "halo", NOW)
    const real = planSend(lead({ is_simulated: false }), "halo", NOW)
    expect(sim.ok && sim.callWaba).toBe(false)
    expect(real.ok && real.callWaba).toBe(true)
  })

  it("di luar 24 jam → outside_window", () => {
    expect(planSend(lead({ last_inbound_at: hoursAgo(25) }), "halo", NOW)).toEqual({ ok: false, code: "outside_window" })
    expect(planSend(lead({ last_inbound_at: null }), "halo", NOW)).toEqual({ ok: false, code: "outside_window" })
  })

  it("teks kosong / terlalu panjang ditolak lebih dulu", () => {
    expect(planSend(lead(), "   ", NOW)).toEqual({ ok: false, code: "empty_body" })
    expect(planSend(lead(), "a".repeat(MAX_BODY_LENGTH + 1), NOW)).toEqual({ ok: false, code: "body_too_long" })
    expect(planSend(lead({ last_inbound_at: null }), "", NOW)).toEqual({ ok: false, code: "empty_body" })
  })
})

describe("buildSendActivities", () => {
  it("selalu message_out; stage_changed hanya jika update tahap benar-benar terjadi", () => {
    expect(buildSendActivities({ messageId: "m1", templateId: "t1", isSimulated: true, stageApplied: true })).toEqual([
      { type: "message_out", payload: { message_id: "m1", template_id: "t1", is_simulated: true } },
      { type: "stage_changed", payload: { from: "Baru", to: "Dihubungi", by: "system", reason: "Balasan pertama agen" } },
    ])
    expect(buildSendActivities({ messageId: "m1", templateId: null, isSimulated: false, stageApplied: false })).toEqual([
      { type: "message_out", payload: { message_id: "m1", template_id: null, is_simulated: false } },
    ])
  })
})

describe("waMeLink", () => {
  it("nomor saja", () => {
    expect(waMeLink("6281200000001")).toBe("https://wa.me/6281200000001")
    expect(waMeLink("6281200000001", "   ")).toBe("https://wa.me/6281200000001")
  })
  it("teks draf di-encode", () => {
    expect(waMeLink("6281200000001", "Halo Bu Siti, harga 30 jt & DP 5 jt?")).toBe(
      "https://wa.me/6281200000001?text=Halo%20Bu%20Siti%2C%20harga%2030%20jt%20%26%20DP%205%20jt%3F",
    )
  })
})
