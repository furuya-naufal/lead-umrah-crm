import { describe, expect, it } from "vitest"

import {
  MAX_NAMA,
  MAX_PACKAGE_KEYWORDS,
  planPackageCreate,
  planPackageMove,
  planPackageUpdate,
  sortPackages,
  wouldLeaveNoActive,
  type PackageRow,
} from "./planPackage"

const row = (id: string, nama: string, urutan: number, extra: Partial<PackageRow> = {}): PackageRow => ({
  id,
  nama,
  urutan,
  aktif: true,
  keywords: [],
  ...extra,
})

const rows = [row("a", "Reguler", 1), row("b", "Plus Dubai", 2, { keywords: ["dubai"] }), row("c", "Haji", 3)]

describe("sortPackages", () => {
  it("urut berdasarkan urutan, lalu nama", () => {
    const r = sortPackages([row("x", "Zeta", 2), row("y", "Alfa", 2), row("z", "Beta", 1)])
    expect(r.map((p) => p.id)).toEqual(["z", "y", "x"])
  })
})

describe("planPackageCreate", () => {
  it("nama dirapikan, urutan di paling bawah, aktif", () => {
    const r = planPackageCreate({ nama: "  Plus   Bali ", keywords: [" bali ", "Bali", "pulau dewata"] }, rows)
    expect(r).toEqual({ ok: true, insert: { nama: "Plus Bali", keywords: ["bali", "pulau dewata"], urutan: 4, aktif: true } })
  })
  it("daftar kosong → urutan 1", () => {
    const r = planPackageCreate({ nama: "Reguler" }, [])
    expect(r.ok && r.insert.urutan).toBe(1)
  })
  it("nama kembar (beda huruf besar) ditolak", () => {
    const r = planPackageCreate({ nama: "plus dubai" }, rows)
    expect(r).toMatchObject({ ok: false, code: "duplicate" })
  })
  it("nama terlalu pendek / panjang ditolak", () => {
    expect(planPackageCreate({ nama: " a " }, rows)).toMatchObject({ ok: false, code: "invalid_name" })
    expect(planPackageCreate({ nama: "x".repeat(MAX_NAMA + 1) }, rows)).toMatchObject({ ok: false, code: "invalid_name" })
  })
  it("alias terlalu banyak / hanya tanda baca ditolak", () => {
    const many = Array.from({ length: MAX_PACKAGE_KEYWORDS + 1 }, (_, i) => `alias${i}`)
    expect(planPackageCreate({ nama: "Baru", keywords: many }, rows)).toMatchObject({ ok: false, code: "invalid_keywords" })
    expect(planPackageCreate({ nama: "Baru", keywords: ["!!!"] }, rows)).toMatchObject({ ok: false, code: "invalid_keywords" })
  })
})

describe("planPackageUpdate", () => {
  it("hanya kolom yang berubah masuk patch", () => {
    const r = planPackageUpdate(rows[1], { nama: "Plus Dubai", keywords: ["dubai", "uae"], aktif: true }, rows)
    expect(r).toEqual({ ok: true, patch: { keywords: ["dubai", "uae"] } })
  })
  it("ganti nama ke nama paket lain ditolak, ke namanya sendiri (beda huruf) boleh", () => {
    expect(planPackageUpdate(rows[1], { nama: "haji" }, rows)).toMatchObject({ ok: false, code: "duplicate" })
    expect(planPackageUpdate(rows[1], { nama: "PLUS DUBAI" }, rows)).toEqual({ ok: true, patch: { nama: "PLUS DUBAI" } })
  })
  it("nonaktifkan paket", () => {
    expect(planPackageUpdate(rows[0], { aktif: false }, rows)).toEqual({ ok: true, patch: { aktif: false } })
  })
  it("tidak ada perubahan → no_change", () => {
    expect(planPackageUpdate(rows[1], { nama: "Plus Dubai", keywords: ["dubai"], aktif: true }, rows)).toMatchObject({
      ok: false,
      code: "no_change",
    })
  })
})

describe("planPackageMove", () => {
  it("naik: tukar dengan tetangga atas", () => {
    const r = planPackageMove(rows, "b", "up")
    expect(r).toEqual({
      ok: true,
      updates: [
        { id: "b", urutan: 1 },
        { id: "a", urutan: 2 },
      ],
    })
  })
  it("turun: tukar dengan tetangga bawah", () => {
    const r = planPackageMove(rows, "b", "down")
    expect(r).toEqual({
      ok: true,
      updates: [
        { id: "c", urutan: 2 },
        { id: "b", urutan: 3 },
      ],
    })
  })
  it("paling atas tidak bisa naik, paling bawah tidak bisa turun, id tak dikenal ditolak", () => {
    expect(planPackageMove(rows, "a", "up")).toMatchObject({ ok: false, code: "cannot_move" })
    expect(planPackageMove(rows, "c", "down")).toMatchObject({ ok: false, code: "cannot_move" })
    expect(planPackageMove(rows, "zzz", "up")).toMatchObject({ ok: false, code: "cannot_move" })
  })
  it("nilai urutan kembar dinomori ulang sehingga tukar tetap berefek", () => {
    const tied = [row("a", "Alfa", 0), row("b", "Beta", 0), row("c", "Gama", 0)]
    const r = planPackageMove(tied, "c", "up")
    expect(r.ok && r.updates).toEqual([
      { id: "a", urutan: 1 },
      { id: "c", urutan: 2 },
      { id: "b", urutan: 3 },
    ])
  })
})

describe("wouldLeaveNoActive", () => {
  it("true jika tidak ada paket aktif lain", () => {
    const list = [row("a", "A", 1), row("b", "B", 2, { aktif: false })]
    expect(wouldLeaveNoActive(list, "a")).toBe(true)
    expect(wouldLeaveNoActive(list, "b")).toBe(false)
    expect(wouldLeaveNoActive([...list, row("c", "C", 3)], "a")).toBe(false)
  })
})
