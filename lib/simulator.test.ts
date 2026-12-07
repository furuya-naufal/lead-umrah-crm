import { describe, expect, it } from "vitest"

import { normalizePhone } from "@/lib/waba/payload"
import { buildSimulatorBody, randomDummyPhone, SAMPLE_MESSAGES } from "./simulator"

// Semua data DUMMY (aturan 5).
describe("buildSimulatorBody", () => {
  const base = { no_telp: " 0812 0000 0123 ", nama: "  Bu  Ani ", tipe: "text" as const, teks: "  Halo kak  " }

  it("teks: nomor valid + teks dirapikan, nama dirapikan", () => {
    expect(buildSimulatorBody(base)).toEqual({
      ok: true,
      body: { no_telp: "0812 0000 0123", nama: "Bu Ani", tipe: "text", teks: "Halo kak" },
    })
  })
  it("nama kosong tidak dikirim", () => {
    const r = buildSimulatorBody({ ...base, nama: "   " })
    expect(r.ok && "nama" in r.body).toBe(false)
  })
  it("teks kosong untuk tipe teks ditolak", () => {
    expect(buildSimulatorBody({ ...base, teks: "  " })).toMatchObject({ ok: false, field: "teks" })
  })
  it("nomor tidak valid ditolak", () => {
    expect(buildSimulatorBody({ ...base, no_telp: "0812" })).toMatchObject({ ok: false, field: "no_telp" })
    expect(buildSimulatorBody({ ...base, no_telp: "" })).toMatchObject({ ok: false, field: "no_telp" })
  })
  it("voice note: teks diabaikan (tidak dikirim)", () => {
    const r = buildSimulatorBody({ ...base, tipe: "audio", teks: "abaikan" })
    expect(r).toEqual({ ok: true, body: { no_telp: "0812 0000 0123", nama: "Bu Ani", tipe: "audio" } })
  })
  it("gambar: caption opsional", () => {
    const withCaption = buildSimulatorBody({ ...base, tipe: "image", teks: " bukti transfer " })
    expect(withCaption).toMatchObject({ ok: true, body: { tipe: "image", teks: "bukti transfer" } })
    const noCaption = buildSimulatorBody({ ...base, tipe: "image", teks: "  " })
    expect(noCaption.ok && "teks" in noCaption.body).toBe(false)
  })
  it("teks terlalu panjang (> 4096) ditolak", () => {
    expect(buildSimulatorBody({ ...base, teks: "a".repeat(4097) })).toMatchObject({ ok: false, field: "teks" })
  })
})

describe("randomDummyPhone", () => {
  it("selalu nomor valid berawalan 62812000 (rentang nomor contoh, bukan nomor asli)", () => {
    for (const r of [0, 0.5, 0.999999]) {
      const p = randomDummyPhone(() => r)
      expect(p).toMatch(/^62812000\d{5}$/)
      expect(normalizePhone(p)).toBe(p)
    }
  })
  it("rand berbeda → nomor berbeda", () => {
    expect(randomDummyPhone(() => 0.1)).not.toBe(randomDummyPhone(() => 0.7))
  })
})

describe("SAMPLE_MESSAGES", () => {
  it("tersedia dan semuanya berisi teks", () => {
    expect(SAMPLE_MESSAGES.length).toBeGreaterThanOrEqual(4)
    for (const m of SAMPLE_MESSAGES) {
      expect(m.label.trim()).not.toBe("")
      expect(m.teks.trim()).not.toBe("")
    }
  })
})
