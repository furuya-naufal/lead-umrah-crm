import { describe, expect, it } from "vitest"

import { buildBoard, planDrop, toPipelineCard, type PipelineLeadRow } from "./pipeline"

// Semua data DUMMY (aturan 5).
const row = (over: Partial<PipelineLeadRow> = {}): PipelineLeadRow => ({
  id: "a",
  nama: "Bu Siti (dummy)",
  no_telp: "6281200000001",
  kategori: "WARM",
  kategori_saran: null,
  kategori_saran_dismissed: false,
  tahap: "Baru",
  jumlah_pax: 2,
  last_message_at: "2026-12-06T10:00:00Z",
  created_at: "2026-12-01T10:00:00Z",
  packages: { nama: "Reguler" },
  ...over,
})

describe("toPipelineCard", () => {
  it("memetakan kolom dan nama paket", () => {
    const c = toPipelineCard(row())
    expect(c).toMatchObject({ id: "a", noTelp: "6281200000001", kategori: "WARM", paket: "Reguler", jumlahPax: 2, saranHot: false })
  })
  it("tanpa paket → paket null", () => {
    expect(toPipelineCard(row({ packages: null })).paket).toBeNull()
  })
  it("saranHot: sama dengan aturan Inbox", () => {
    expect(toPipelineCard(row({ kategori_saran: "HOT" })).saranHot).toBe(true)
    expect(toPipelineCard(row({ kategori_saran: "HOT", kategori_saran_dismissed: true })).saranHot).toBe(false)
    expect(toPipelineCard(row({ kategori: "HOT", kategori_saran: "HOT" })).saranHot).toBe(false)
  })
  it("sortAt: pesan terakhir, kalau kosong waktu dibuat", () => {
    expect(toPipelineCard(row()).sortAt).toBe("2026-12-06T10:00:00Z")
    expect(toPipelineCard(row({ last_message_at: null })).sortAt).toBe("2026-12-01T10:00:00Z")
  })
})

describe("buildBoard", () => {
  it("selalu punya 6 kolom, walau kosong", () => {
    const b = buildBoard([])
    expect(Object.keys(b.columns)).toEqual(["Baru", "Dihubungi", "Negosiasi", "DP", "Closing", "Batal"])
    expect(b.total).toBe(0)
    expect(Object.values(b.counts).every((n) => n === 0)).toBe(true)
  })
  it("mengelompokkan per tahap dan menghitung", () => {
    const b = buildBoard([row({ id: "1" }), row({ id: "2", tahap: "DP" }), row({ id: "3", tahap: "DP" }), row({ id: "4", tahap: "Batal" })])
    expect(b.counts).toEqual({ Baru: 1, Dihubungi: 0, Negosiasi: 0, DP: 2, Closing: 0, Batal: 1 })
    expect(b.total).toBe(4)
    expect(b.columns.DP.map((c) => c.id).sort()).toEqual(["2", "3"])
  })
  it("urutan dalam kolom: terbaru dulu; seri → id", () => {
    const b = buildBoard([
      row({ id: "lama", last_message_at: "2026-12-01T00:00:00Z" }),
      row({ id: "baru", last_message_at: "2026-12-06T00:00:00Z" }),
      row({ id: "b2", last_message_at: "2026-12-03T00:00:00Z" }),
      row({ id: "b1", last_message_at: "2026-12-03T00:00:00Z" }),
    ])
    expect(b.columns.Baru.map((c) => c.id)).toEqual(["baru", "b1", "b2", "lama"])
  })
  it("tidak mengubah array masukan", () => {
    const rows = [row({ id: "x", last_message_at: "2026-12-01T00:00:00Z" }), row({ id: "y", last_message_at: "2026-12-05T00:00:00Z" })]
    buildBoard(rows)
    expect(rows.map((r) => r.id)).toEqual(["x", "y"])
  })
  it("tahap tak dikenal diabaikan tanpa error", () => {
    const b = buildBoard([row({ tahap: "Aneh" as never })])
    expect(Object.values(b.counts).reduce((a, n) => a + n, 0)).toBe(0)
  })
})

describe("planDrop", () => {
  it("kolom lain → move", () => expect(planDrop("Baru", "Negosiasi")).toEqual({ kind: "move", to: "Negosiasi" }))
  it("kolom sama → noop", () => expect(planDrop("DP", "DP")).toEqual({ kind: "noop" }))
  it("di luar kolom → noop", () => {
    expect(planDrop("DP", null)).toEqual({ kind: "noop" })
    expect(planDrop("DP", undefined)).toEqual({ kind: "noop" })
  })
  it("id tak dikenal / bukan string → invalid", () => {
    expect(planDrop("DP", "Lain")).toEqual({ kind: "invalid" })
    expect(planDrop("DP", 5)).toEqual({ kind: "invalid" })
  })
  it("boleh mundur dan ke Batal/Closing", () => {
    expect(planDrop("Closing", "Baru")).toEqual({ kind: "move", to: "Baru" })
    expect(planDrop("Baru", "Batal")).toEqual({ kind: "move", to: "Batal" })
  })
})
