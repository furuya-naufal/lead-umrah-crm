import { describe, expect, it } from "vitest"

import { MAX_NOTE_LENGTH, planFollowUpCreate, planFollowUpStatus } from "./planFollowUp"

// Semua data DUMMY (aturan 5).
const NOW = new Date("2026-12-06T07:00:00Z")
const fup = (over: Partial<Parameters<typeof planFollowUpStatus>[0]> = {}) => ({
  id: "fu-1",
  status: "pending" as const,
  kind: "auto" as const,
  due_at: "2026-12-06T02:00:00+00:00",
  note: null,
  ...over,
})

describe("planFollowUpStatus", () => {
  it("Selesai → done + completed_at, guard pending, log action done", () => {
    const plan = planFollowUpStatus(fup(), "done", NOW)
    expect(plan).toEqual({
      ok: true,
      patch: { status: "done", completed_at: "2026-12-06T07:00:00.000Z" },
      guard: { status: "pending" },
      activity: {
        type: "followup_done",
        payload: { action: "done", follow_up_id: "fu-1", kind: "auto", due_at: "2026-12-06T02:00:00+00:00", note: null, by: "agen" },
      },
    })
  })

  it("Lewati → skipped tanpa completed_at, log action skipped", () => {
    const plan = planFollowUpStatus(fup({ kind: "manual", note: "Kirim brosur" }), "skipped", NOW)
    expect(plan.ok && plan.patch).toEqual({ status: "skipped", completed_at: null })
    expect(plan.ok && plan.activity.payload).toMatchObject({ action: "skipped", kind: "manual", note: "Kirim brosur" })
  })

  it.each(["done", "skipped", "cancelled"] as const)("status %s tidak bisa diubah lagi", (status) => {
    expect(planFollowUpStatus(fup({ status }), "done", NOW)).toEqual({ ok: false, code: "not_pending" })
  })
})

describe("planFollowUpCreate", () => {
  const lead = { tahap: "Dihubungi" }

  it("jadwal manual valid (WIB) → disimpan sebagai UTC, kind manual, log created", () => {
    const plan = planFollowUpCreate(lead, { due_at: "2026-12-07T09:00:00+07:00", note: "  Kirim brosur Turki " }, NOW)
    expect(plan).toEqual({
      ok: true,
      row: { due_at: "2026-12-07T02:00:00.000Z", kind: "manual", status: "pending", sequence_day: null, note: "Kirim brosur Turki" },
      activity: {
        type: "followup_done",
        payload: { action: "created", kind: "manual", due_at: "2026-12-07T02:00:00.000Z", note: "Kirim brosur Turki", by: "agen" },
      },
    })
  })

  it("catatan kosong / hanya spasi / tidak ada → null", () => {
    for (const note of [undefined, null, "", "   "]) {
      const plan = planFollowUpCreate(lead, { due_at: "2026-12-07T02:00:00Z", note }, NOW)
      expect(plan.ok && plan.row.note).toBeNull()
    }
  })

  it("tanggal lampau ditolak; toleransi 1 menit", () => {
    expect(planFollowUpCreate(lead, { due_at: "2026-12-06T06:00:00Z" }, NOW)).toEqual({ ok: false, code: "in_the_past" })
    expect(planFollowUpCreate(lead, { due_at: "2026-12-06T06:59:30Z" }, NOW).ok).toBe(true)
    expect(planFollowUpCreate(lead, { due_at: "2026-12-06T06:58:00Z" }, NOW)).toEqual({ ok: false, code: "in_the_past" })
  })

  it("terlalu jauh (> 365 hari) ditolak", () => {
    expect(planFollowUpCreate(lead, { due_at: "2028-01-01T02:00:00Z" }, NOW)).toEqual({ ok: false, code: "too_far" })
    expect(planFollowUpCreate(lead, { due_at: "2027-12-01T02:00:00Z" }, NOW).ok).toBe(true)
  })

  it("format tanggal harus ISO dengan zona", () => {
    for (const due_at of ["", "besok", "2026-12-07", "2026-12-07T09:00:00", "2026-13-40T09:00:00Z"]) {
      expect(planFollowUpCreate(lead, { due_at }, NOW)).toEqual({ ok: false, code: "invalid_due_at" })
    }
  })

  it("catatan maksimal 200 karakter", () => {
    expect(planFollowUpCreate(lead, { due_at: "2026-12-07T02:00:00Z", note: "a".repeat(MAX_NOTE_LENGTH) }, NOW).ok).toBe(true)
    expect(planFollowUpCreate(lead, { due_at: "2026-12-07T02:00:00Z", note: "a".repeat(MAX_NOTE_LENGTH + 1) }, NOW)).toEqual({
      ok: false,
      code: "note_too_long",
    })
  })

  it.each(["Closing", "Batal"])("lead tahap %s ditolak", (tahap) => {
    expect(planFollowUpCreate({ tahap }, { due_at: "2026-12-07T02:00:00Z" }, NOW)).toEqual({ ok: false, code: "lead_closed" })
  })

  it("tahap lain (Baru, Dihubungi, Negosiasi, DP) boleh", () => {
    for (const tahap of ["Baru", "Dihubungi", "Negosiasi", "DP"]) {
      expect(planFollowUpCreate({ tahap }, { due_at: "2026-12-07T02:00:00Z" }, NOW).ok).toBe(true)
    }
  })
})
