import { describe, expect, it } from "vitest"

import { filterPickLeads, isFollowUpEligible, toPickLeads, type PickLead } from "./leadPicker"

// Semua data DUMMY (aturan 5).
const leads: PickLead[] = [
  { id: "1", nama: "Ibu Siti", noTelp: "6281200000001", kategori: "WARM", tahap: "Dihubungi" },
  { id: "2", nama: null, noTelp: "6281200000002", kategori: "COLD", tahap: "Baru" },
  { id: "3", nama: "Pak Budi", noTelp: "6281399990003", kategori: "HOT", tahap: "DP" },
]

describe("toPickLeads", () => {
  it("membuang lead Closing/Batal", () => {
    const rows = [
      { id: "a", nama: "A", no_telp: "62811", kategori: "COLD" as const, tahap: "Baru" },
      { id: "b", nama: "B", no_telp: "62812", kategori: "HOT" as const, tahap: "Closing" },
      { id: "c", nama: "C", no_telp: "62813", kategori: "WARM" as const, tahap: "Batal" },
    ]
    expect(toPickLeads(rows).map((l) => l.id)).toEqual(["a"])
    expect(isFollowUpEligible("DP")).toBe(true)
    expect(isFollowUpEligible("Batal")).toBe(false)
  })
})

describe("filterPickLeads", () => {
  it("kosong = semua", () => {
    expect(filterPickLeads(leads, "  ")).toHaveLength(3)
  })
  it("nama tanpa peduli huruf besar/kecil", () => {
    expect(filterPickLeads(leads, "siti").map((l) => l.id)).toEqual(["1"])
    expect(filterPickLeads(leads, "BUDI").map((l) => l.id)).toEqual(["3"])
  })
  it("nomor: format 08… dan 62… sama-sama cocok; lead tanpa nama bisa dicari lewat nomor", () => {
    expect(filterPickLeads(leads, "0812000").map((l) => l.id)).toEqual(["1", "2"])
    expect(filterPickLeads(leads, "62812000000 02").map((l) => l.id)).toEqual(["2"])
    expect(filterPickLeads(leads, "99990003").map((l) => l.id)).toEqual(["3"])
  })
  it("angka terlalu pendek tidak dicocokkan ke nomor (hindari semua lead muncul)", () => {
    expect(filterPickLeads(leads, "62")).toEqual([])
  })
  it("tidak ada yang cocok → kosong", () => {
    expect(filterPickLeads(leads, "zzz")).toEqual([])
  })
})
