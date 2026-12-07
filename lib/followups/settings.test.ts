import { describe, expect, it } from "vitest"

import { addDay, formatDays, normalizeTime, planSettingsUpdate, removeDay } from "./settings"

describe("normalizeTime", () => {
  it("HH:MM dan HH:MM:SS (bentuk kolom `time` Postgres) → HH:MM", () => {
    expect(normalizeTime("09:00")).toBe("09:00")
    expect(normalizeTime("09:00:00")).toBe("09:00")
    expect(normalizeTime("17:45:30")).toBe("17:45")
    expect(normalizeTime(" 08:05 ")).toBe("08:05")
  })
  it("tidak valid → null", () => {
    for (const bad of ["", "9:00", "24:00", "12:60", "abc", "12", null, undefined, 900]) {
      expect(normalizeTime(bad)).toBeNull()
    }
  })
})

describe("addDay", () => {
  it("menambah dan mengurutkan naik", () => {
    expect(addDay([3, 7], "5")).toEqual({ ok: true, days: [3, 5, 7] })
    expect(addDay([], " 2 ")).toEqual({ ok: true, days: [2] })
  })
  it("kosong → minta ketik angka", () => {
    expect(addDay([3], "  ")).toMatchObject({ ok: false, message: "Ketik angka hari dulu." })
  })
  it("bukan bilangan bulat ditolak (koma, titik, minus, huruf)", () => {
    for (const bad of ["2,4", "2.5", "-1", "x", "2 4"]) {
      expect(addDay([3], bad)).toMatchObject({ ok: false, message: "Hari harus berupa angka bulat." })
    }
  })
  it("di luar 1–60 ditolak; 1 dan 60 boleh", () => {
    expect(addDay([3], "0")).toMatchObject({ ok: false, message: "Hari harus antara 1 dan 60." })
    expect(addDay([3], "61")).toMatchObject({ ok: false, message: "Hari harus antara 1 dan 60." })
    expect(addDay([3], "1")).toEqual({ ok: true, days: [1, 3] })
    expect(addDay([3], "60")).toEqual({ ok: true, days: [3, 60] })
  })
  it("angka berawalan nol dibaca biasa (05 = 5)", () => {
    expect(addDay([3], "05")).toEqual({ ok: true, days: [3, 5] })
  })
  it("duplikat ditolak dengan pesan jelas", () => {
    expect(addDay([3, 5, 7], "5")).toMatchObject({ ok: false, message: "Hari ke-5 sudah ada." })
  })
  it("sudah 10 hari → ditolak", () => {
    const ten = Array.from({ length: 10 }, (_, i) => i + 1)
    expect(addDay(ten, "20")).toMatchObject({ ok: false, message: "Maksimal 10 hari." })
  })
})

describe("removeDay", () => {
  it("membuang satu hari, sisanya tetap urut", () => {
    expect(removeDay([3, 5, 7], 5)).toEqual([3, 7])
  })
  it("hari yang tidak ada → daftar tetap", () => {
    expect(removeDay([3, 5], 9)).toEqual([3, 5])
  })
})

describe("formatDays", () => {
  it("→ '3, 5, 7'", () => expect(formatDays([3, 5, 7])).toBe("3, 5, 7"))
})

describe("planSettingsUpdate", () => {
  const current = { followup_days: [3, 5, 7], followup_time: "09:00" }

  it("hanya kolom yang berubah masuk patch", () => {
    expect(planSettingsUpdate(current, { followup_time: "10:30" })).toEqual({ ok: true, patch: { followup_time: "10:30" } })
    expect(planSettingsUpdate(current, { followup_days: [2, 4] })).toEqual({ ok: true, patch: { followup_days: [2, 4] } })
  })
  it("hari diurutkan naik dan duplikat dibuang", () => {
    expect(planSettingsUpdate(current, { followup_days: [7, 3, 3, 1] })).toEqual({
      ok: true,
      patch: { followup_days: [1, 3, 7] },
    })
  })
  it("jam bentuk HH:MM:SS dinormalkan; sama dengan sekarang → tidak berubah", () => {
    expect(planSettingsUpdate(current, { followup_time: "09:00:00" })).toMatchObject({ ok: false, code: "no_change" })
    expect(planSettingsUpdate({ ...current, followup_time: "09:00:00" }, { followup_time: "09:00" })).toMatchObject({
      ok: false,
      code: "no_change",
    })
  })
  it("hari sama dengan sekarang (walau urutan beda) → tidak berubah", () => {
    expect(planSettingsUpdate(current, { followup_days: [7, 5, 3] })).toMatchObject({ ok: false, code: "no_change" })
  })
  it("dua-duanya berubah", () => {
    expect(planSettingsUpdate(current, { followup_days: [2], followup_time: "08:00" })).toEqual({
      ok: true,
      patch: { followup_days: [2], followup_time: "08:00" },
    })
  })
  it("tanpa kolom apa pun → tidak berubah", () => {
    expect(planSettingsUpdate(current, {})).toMatchObject({ ok: false, code: "no_change" })
  })
  it("hari: kosong, > 10 buah, di luar 1–60, bukan bilangan bulat → ditolak", () => {
    expect(planSettingsUpdate(current, { followup_days: [] })).toMatchObject({ ok: false, code: "invalid_days" })
    const eleven = Array.from({ length: 11 }, (_, i) => i + 1)
    expect(planSettingsUpdate(current, { followup_days: eleven })).toMatchObject({ ok: false, code: "invalid_days" })
    expect(planSettingsUpdate(current, { followup_days: Array.from({ length: 10 }, (_, i) => i + 1) }).ok).toBe(true)
    expect(planSettingsUpdate(current, { followup_days: [0] })).toMatchObject({ ok: false, code: "invalid_days" })
    expect(planSettingsUpdate(current, { followup_days: [61] })).toMatchObject({ ok: false, code: "invalid_days" })
    expect(planSettingsUpdate(current, { followup_days: [60] }).ok).toBe(true)
    expect(planSettingsUpdate(current, { followup_days: [1.5] })).toMatchObject({ ok: false, code: "invalid_days" })
  })
  it("jam tidak valid ditolak", () => {
    expect(planSettingsUpdate(current, { followup_time: "25:00" })).toMatchObject({ ok: false, code: "invalid_time" })
    expect(planSettingsUpdate(current, { followup_time: "" })).toMatchObject({ ok: false, code: "invalid_time" })
  })
  it("pesan error berbahasa Indonesia", () => {
    const r = planSettingsUpdate(current, { followup_days: [] })
    expect(r.ok === false && r.message).toMatch(/hari/i)
  })
})
