import { describe, expect, it } from "vitest"

import type { ExtractedFields } from "./extractFields"
import { mergeFields, type MergeableLead } from "./mergeFields"

const emptyLead = (over: Partial<MergeableLead> = {}): MergeableLead => ({
  jumlah_pax: null,
  package_id: null,
  prioritas: [],
  request_khusus: null,
  field_sources: {},
  ...over,
})

const extracted = (over: Partial<ExtractedFields> = {}): ExtractedFields => ({
  jumlah_pax: null,
  package_id: null,
  prioritas: [],
  request_khusus: [],
  ...over,
})

describe("mergeFields (5c) — kolom tunggal (Jumlah Pax, Jenis Paket)", () => {
  it("kolom kosong diisi hasil ekstraksi + ditandai auto", () => {
    const r = mergeFields(emptyLead(), extracted({ jumlah_pax: 4, package_id: "p-turkey" }))
    expect(r.changes).toEqual({ jumlah_pax: 4, package_id: "p-turkey" })
    expect(r.field_sources).toEqual({ jumlah_pax: "auto", package_id: "auto" })
  })

  it("kolom auto boleh diperbarui oleh ekstraksi baru", () => {
    const r = mergeFields(
      emptyLead({ jumlah_pax: 2, field_sources: { jumlah_pax: "auto" } }),
      extracted({ jumlah_pax: 3 }),
    )
    expect(r.changes).toEqual({ jumlah_pax: 3 })
    expect(r.field_sources.jumlah_pax).toBe("auto")
  })

  it("ATURAN 3: kolom manual TIDAK PERNAH ditimpa", () => {
    const r = mergeFields(
      emptyLead({ jumlah_pax: 2, package_id: "p-reguler", field_sources: { jumlah_pax: "manual", package_id: "manual" } }),
      extracted({ jumlah_pax: 5, package_id: "p-dubai" }),
    )
    expect(r.changes).toEqual({})
    expect(r.field_sources).toEqual({ jumlah_pax: "manual", package_id: "manual" })
  })

  it("kolom manual yang dikosongkan agen juga tidak diisi otomatis", () => {
    const r = mergeFields(
      emptyLead({ jumlah_pax: null, field_sources: { jumlah_pax: "manual" } }),
      extracted({ jumlah_pax: 4 }),
    )
    expect(r.changes).toEqual({})
  })

  it("kolom terisi tanpa catatan sumber dianggap bukan auto → tidak ditimpa (aman)", () => {
    const r = mergeFields(emptyLead({ package_id: "p-haji" }), extracted({ package_id: "p-cairo" }))
    expect(r.changes).toEqual({})
  })

  it("ekstraksi null tidak menghapus nilai yang ada", () => {
    const r = mergeFields(
      emptyLead({ jumlah_pax: 2, field_sources: { jumlah_pax: "auto" } }),
      extracted({ jumlah_pax: null }),
    )
    expect(r.changes).toEqual({})
    expect(r.field_sources.jumlah_pax).toBe("auto")
  })

  it("nilai sama → tidak dianggap perubahan", () => {
    const r = mergeFields(
      emptyLead({ jumlah_pax: 2, field_sources: { jumlah_pax: "auto" } }),
      extracted({ jumlah_pax: 2 }),
    )
    expect(r.changes).toEqual({})
  })

  it("field_sources kolom lain (mis. nama, daerah) tetap dipertahankan", () => {
    const r = mergeFields(
      emptyLead({ field_sources: { nama: "auto", daerah: "manual" } }),
      extracted({ jumlah_pax: 4 }),
    )
    expect(r.field_sources).toEqual({ nama: "auto", daerah: "manual", jumlah_pax: "auto" })
  })
})

describe("mergeFields (5c) — Prioritas (union, kecuali manual)", () => {
  it("sumber auto: digabung, urutan Jadwal · Harga · Fasilitas", () => {
    const r = mergeFields(
      emptyLead({ prioritas: ["Fasilitas"], field_sources: { prioritas: "auto" } }),
      extracted({ prioritas: ["Harga"] }),
    )
    expect(r.changes).toEqual({ prioritas: ["Harga", "Fasilitas"] })
    expect(r.field_sources.prioritas).toBe("auto")
  })

  it("terisi tanpa catatan sumber: tetap digabung (yang dikunci hanya sumber manual)", () => {
    const r = mergeFields(emptyLead({ prioritas: ["Jadwal"] }), extracted({ prioritas: ["Fasilitas"] }))
    expect(r.changes).toEqual({ prioritas: ["Jadwal", "Fasilitas"] })
  })

  it("revisi 5c (aturan 3): sumber manual → TIDAK ditambah otomatis, sumber tetap manual", () => {
    const r = mergeFields(
      emptyLead({ prioritas: ["Fasilitas"], field_sources: { prioritas: "manual" } }),
      extracted({ prioritas: ["Harga", "Jadwal"] }),
    )
    expect(r.changes).toEqual({})
    expect(r.field_sources.prioritas).toBe("manual")
  })

  it("revisi 5c: agen mengosongkan Prioritas (manual, kosong) → tetap kosong", () => {
    const r = mergeFields(
      emptyLead({ prioritas: [], field_sources: { prioritas: "manual" } }),
      extracted({ prioritas: ["Harga"] }),
    )
    expect(r.changes).toEqual({})
    expect(r.field_sources.prioritas).toBe("manual")
  })

  it("prioritas kosong diisi → auto", () => {
    const r = mergeFields(emptyLead(), extracted({ prioritas: ["Jadwal", "Harga"] }))
    expect(r.changes).toEqual({ prioritas: ["Jadwal", "Harga"] })
    expect(r.field_sources.prioritas).toBe("auto")
  })

  it("tidak ada prioritas baru → tidak ada perubahan", () => {
    const r = mergeFields(emptyLead({ prioritas: ["Harga"] }), extracted({ prioritas: ["Harga"] }))
    expect(r.changes).toEqual({})
  })
})

describe("mergeFields (5c) — Request khusus", () => {
  it("kosong diisi keyword yang ditemukan + auto, ditandai sebagai request baru", () => {
    const r = mergeFields(emptyLead(), extracted({ request_khusus: ["1 kamar"] }))
    expect(r.changes).toEqual({ request_khusus: "1 kamar" })
    expect(r.field_sources.request_khusus).toBe("auto")
    expect(r.newRequestKhusus).toEqual(["1 kamar"])
  })

  it("keyword baru ditambahkan ke yang sudah ada (auto)", () => {
    const r = mergeFields(
      emptyLead({ request_khusus: "1 kamar", field_sources: { request_khusus: "auto" } }),
      extracted({ request_khusus: ["1 kamar", "lansia"] }),
    )
    expect(r.changes).toEqual({ request_khusus: "1 kamar, lansia" })
    expect(r.newRequestKhusus).toEqual(["lansia"])
  })

  it("keyword yang sudah ada tidak dianggap baru", () => {
    const r = mergeFields(
      emptyLead({ request_khusus: "1 kamar", field_sources: { request_khusus: "auto" } }),
      extracted({ request_khusus: ["1 kamar"] }),
    )
    expect(r.changes).toEqual({})
    expect(r.newRequestKhusus).toEqual([])
  })

  it("ATURAN 3: teks manual agen tidak diubah, tapi request baru tetap dilaporkan (untuk saran HOT)", () => {
    const r = mergeFields(
      emptyLead({ request_khusus: "Minta kamar dekat lift", field_sources: { request_khusus: "manual" } }),
      extracted({ request_khusus: ["kursi roda"] }),
    )
    expect(r.changes).toEqual({})
    expect(r.newRequestKhusus).toEqual(["kursi roda"])
  })

  it("keyword yang sudah tertulis di teks manual (beda huruf besar/kecil) tidak dianggap baru", () => {
    const r = mergeFields(
      emptyLead({ request_khusus: "Ibu pakai Kursi Roda", field_sources: { request_khusus: "manual" } }),
      extracted({ request_khusus: ["kursi roda"] }),
    )
    expect(r.newRequestKhusus).toEqual([])
  })
})

describe("mergeFields — fungsi murni", () => {
  it("tidak mengubah objek input", () => {
    const lead = emptyLead({ prioritas: ["Harga"], field_sources: { nama: "auto" } })
    const snapshot = structuredClone(lead)
    mergeFields(lead, extracted({ jumlah_pax: 3, prioritas: ["Jadwal"], request_khusus: ["bayi"] }))
    expect(lead).toEqual(snapshot)
  })
})
