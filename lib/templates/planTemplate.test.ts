import { describe, expect, it } from "vitest"

import {
  MAX_JAWABAN,
  MAX_JUDUL,
  MAX_KEYWORDS,
  MAX_KEYWORD_LENGTH,
  parseKeywordInput,
  planTemplateCreate,
  planTemplateUpdate,
  tryMessage,
} from "./planTemplate"

describe("parseKeywordInput", () => {
  it("pisah koma & baris baru, rapikan spasi, buang kosong", () => {
    expect(parseKeywordInput("harga,  berapa biaya \n\n  paket ,,")).toEqual(["harga", "berapa biaya", "paket"])
  })
  it("duplikat (tanpa peduli huruf besar/kecil) dibuang, yang pertama dipertahankan", () => {
    expect(parseKeywordInput("Harga, harga, HARGA, biaya")).toEqual(["Harga", "biaya"])
  })
  it("input kosong → []", () => {
    expect(parseKeywordInput("  , \n ")).toEqual([])
  })
})

describe("planTemplateCreate", () => {
  const ok = { judul: "Harga paket", jawaban: "Halo {nama}, paket {paket} mulai ...", keywords: ["harga", "biaya"] }

  it("input valid → baris insert (aktif = true), teks dirapikan", () => {
    const r = planTemplateCreate({ judul: "  Harga paket ", jawaban: "  Halo  ", keywords: [" harga ", "Harga", "biaya"] })
    expect(r).toEqual({
      ok: true,
      insert: { judul: "Harga paket", jawaban: "Halo", keywords: ["harga", "biaya"], aktif: true },
    })
  })
  it("judul kosong ditolak", () => {
    const r = planTemplateCreate({ ...ok, judul: "   " })
    expect(r.ok).toBe(false)
  })
  it("judul terlalu panjang ditolak, tepat batas lolos", () => {
    expect(planTemplateCreate({ ...ok, judul: "a".repeat(MAX_JUDUL + 1) }).ok).toBe(false)
    expect(planTemplateCreate({ ...ok, judul: "a".repeat(MAX_JUDUL) }).ok).toBe(true)
  })
  it("jawaban kosong / terlalu panjang ditolak", () => {
    expect(planTemplateCreate({ ...ok, jawaban: " " }).ok).toBe(false)
    expect(planTemplateCreate({ ...ok, jawaban: "a".repeat(MAX_JAWABAN + 1) }).ok).toBe(false)
    expect(planTemplateCreate({ ...ok, jawaban: "a".repeat(MAX_JAWABAN) }).ok).toBe(true)
  })
  it("tanpa keyword ditolak (template tidak akan pernah cocok)", () => {
    const r = planTemplateCreate({ ...ok, keywords: [" ", ""] })
    expect(r).toMatchObject({ ok: false })
  })
  it("keyword terlalu banyak / terlalu panjang ditolak", () => {
    const many = Array.from({ length: MAX_KEYWORDS + 1 }, (_, i) => `kata${i}`)
    expect(planTemplateCreate({ ...ok, keywords: many }).ok).toBe(false)
    expect(planTemplateCreate({ ...ok, keywords: many.slice(0, MAX_KEYWORDS) }).ok).toBe(true)
    expect(planTemplateCreate({ ...ok, keywords: ["a".repeat(MAX_KEYWORD_LENGTH + 1)] }).ok).toBe(false)
  })
  it("pesan error berbahasa Indonesia", () => {
    const r = planTemplateCreate({ ...ok, judul: "" })
    expect(r.ok === false && r.message).toMatch(/judul/i)
  })
})

describe("planTemplateUpdate", () => {
  it("hanya kolom yang dikirim yang masuk patch", () => {
    expect(planTemplateUpdate({ aktif: false })).toEqual({ ok: true, patch: { aktif: false } })
    expect(planTemplateUpdate({ judul: " Baru " })).toEqual({ ok: true, patch: { judul: "Baru" } })
  })
  it("tanpa kolom apa pun ditolak", () => {
    expect(planTemplateUpdate({}).ok).toBe(false)
  })
  it("kolom yang dikirim divalidasi sama seperti buat baru", () => {
    expect(planTemplateUpdate({ judul: " " }).ok).toBe(false)
    expect(planTemplateUpdate({ jawaban: "" }).ok).toBe(false)
    expect(planTemplateUpdate({ keywords: [] }).ok).toBe(false)
  })
  it("keywords dirapikan & dedupe", () => {
    expect(planTemplateUpdate({ keywords: ["Harga ", "harga", "paket"] })).toEqual({
      ok: true,
      patch: { keywords: ["Harga", "paket"] },
    })
  })
})

describe("tryMessage ('Coba pesan')", () => {
  const templates = [
    { id: "t1", judul: "Harga", jawaban: "Harga mulai ...", keywords: ["harga", "biaya"], aktif: true, usage_count: 0 },
    { id: "t2", judul: "Jadwal", jawaban: "Jadwal berangkat ...", keywords: ["jadwal", "berangkat"], aktif: true, usage_count: 0 },
    { id: "t3", judul: "Mati", jawaban: "x", keywords: ["harga"], aktif: false, usage_count: 9 },
  ]

  it("pesan cocok → saran + keyword yang cocok (varian V2, suffix stripping)", () => {
    const r = tryMessage("Berapa biayanya kak?", templates)
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ templateId: "t1", judul: "Harga", matchedKeywords: ["biaya"] })
  })
  it("template nonaktif tidak pernah disarankan", () => {
    expect(tryMessage("harga", templates).map((s) => s.templateId)).toEqual(["t1"])
  })
  it("tidak ada yang cocok / pesan kosong → []", () => {
    expect(tryMessage("halo selamat pagi", templates)).toEqual([])
    expect(tryMessage("   ", templates)).toEqual([])
  })
  it("maksimal 3 saran", () => {
    const many = Array.from({ length: 5 }, (_, i) => ({
      id: `t${i}`,
      judul: `T${i}`,
      jawaban: "j",
      keywords: ["harga"],
      aktif: true,
      usage_count: 0,
    }))
    expect(tryMessage("harga", many)).toHaveLength(3)
  })
})
