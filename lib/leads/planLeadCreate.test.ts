import { describe, expect, it } from "vitest"

import type { CategoryRule } from "@/lib/core/classifyLead"
import { planLeadCreate } from "./planLeadCreate"

// Semua data DUMMY (aturan 5).
const COMPLETENESS: CategoryRule = {
  rule_type: "completeness",
  target_kategori: "WARM",
  config: { fields: ["nama", "package_id", "jumlah_pax"] },
  priority: 10,
  aktif: true,
}
const HOT_RULE: CategoryRule = {
  rule_type: "keyword",
  target_kategori: "HOT",
  config: { keywords: ["1 kamar", "kursi roda"] },
  priority: 20,
  aktif: true,
}
const RULES = [COMPLETENESS, HOT_RULE]

describe("planLeadCreate — nomor telepon", () => {
  it("08… dan +62 … dinormalkan ke 62…", () => {
    const a = planLeadCreate({ no_telp: "0812-0000-0099" }, RULES)
    const b = planLeadCreate({ no_telp: "+62 812 0000 0099" }, RULES)
    expect(a.ok && a.insert.no_telp).toBe("6281200000099")
    expect(b.ok && b.insert.no_telp).toBe("6281200000099")
  })
  it("nomor kosong / tidak masuk akal ditolak", () => {
    for (const bad of ["", "   ", "abc", "0812", "12345678901234567"]) {
      expect(planLeadCreate({ no_telp: bad }, RULES)).toMatchObject({ ok: false, code: "invalid_phone" })
    }
  })
})

describe("planLeadCreate — hanya nomor", () => {
  const r = planLeadCreate({ no_telp: "081200000099" }, RULES)
  it("lead COLD, tanpa kolom manual, tanpa saran HOT", () => {
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.insert).toMatchObject({
      no_telp: "6281200000099",
      kategori: "COLD",
      kategori_saran: null,
      kategori_saran_dismissed: false,
      field_sources: {},
    })
    expect(r.insert.kategori_reason).toBe("COLD: Nama, Jenis Paket, Jumlah Pax belum ada")
  })
  it("log lead_created lewat jalur manual, tanpa kolom terisi, tanpa category_changed", () => {
    if (!r.ok) throw new Error("harus ok")
    expect(r.activities).toEqual([{ type: "lead_created", payload: { via: "manual", is_simulated: false, fields: [] } }])
  })
})

describe("planLeadCreate — kolom diisi agen (aturan 3)", () => {
  it("kolom terisi = manual; kolom kosong tidak dicatat (boleh diisi otomatis nanti)", () => {
    const r = planLeadCreate(
      { no_telp: "081200000098", nama: "  Pak  Budi ", daerah: "", keterangan: "  dari teman  ", prioritas: ["Harga"] },
      RULES,
    )
    if (!r.ok) throw new Error("harus ok")
    expect(r.insert).toMatchObject({ nama: "Pak Budi", keterangan: "dari teman", prioritas: ["Harga"] })
    expect(r.insert.daerah).toBeUndefined()
    expect(r.insert.field_sources).toEqual({ nama: "manual", keterangan: "manual", prioritas: "manual" })
  })
  it("prioritas tanpa duplikat, urutan tetap", () => {
    const r = planLeadCreate({ no_telp: "081200000098", prioritas: ["Fasilitas", "Jadwal", "Fasilitas"] }, RULES)
    if (!r.ok) throw new Error("harus ok")
    expect(r.insert.prioritas).toEqual(["Jadwal", "Fasilitas"])
  })
  it("prioritas kosong tidak dicatat sebagai manual", () => {
    const r = planLeadCreate({ no_telp: "081200000098", prioritas: [] }, RULES)
    if (!r.ok) throw new Error("harus ok")
    expect(r.insert.field_sources).toEqual({})
  })
})

describe("planLeadCreate — kategori (aturan 2)", () => {
  const complete = { no_telp: "081200000097", nama: "Bu Rina", package_id: "p-reguler", jumlah_pax: 3 }

  it("Nama + Paket + Pax lengkap → WARM + log category_changed oleh sistem", () => {
    const r = planLeadCreate(complete, RULES)
    if (!r.ok) throw new Error("harus ok")
    expect(r.insert.kategori).toBe("WARM")
    expect(r.insert.kategori_reason).toBe("WARM: Nama, Jenis Paket, Jumlah Pax lengkap")
    expect(r.activities.map((a) => a.type)).toEqual(["lead_created", "category_changed"])
    expect(r.activities[1]).toEqual({
      type: "category_changed",
      payload: { from: "COLD", to: "WARM", reason: "WARM: Nama, Jenis Paket, Jumlah Pax lengkap", by: "system" },
    })
    expect(r.activities[0]).toMatchObject({ payload: { fields: ["nama", "package_id", "jumlah_pax"] } })
  })
  it("request khusus pada lead WARM → hanya SARAN HOT, kategori tidak pernah HOT otomatis", () => {
    const r = planLeadCreate({ ...complete, request_khusus: "kursi roda" }, RULES)
    if (!r.ok) throw new Error("harus ok")
    expect(r.insert.kategori).toBe("WARM")
    expect(r.insert.kategori_saran).toBe("HOT")
    expect(r.insert.kategori_saran_alasan).toContain("kursi roda")
  })
  it("request khusus pada lead COLD → tanpa saran", () => {
    const r = planLeadCreate({ no_telp: "081200000096", request_khusus: "kursi roda" }, RULES)
    if (!r.ok) throw new Error("harus ok")
    expect(r.insert.kategori).toBe("COLD")
    expect(r.insert.kategori_saran).toBeNull()
  })
  it("aturan kelengkapan nonaktif → tetap COLD", () => {
    const r = planLeadCreate(complete, [{ ...COMPLETENESS, aktif: false }, HOT_RULE])
    if (!r.ok) throw new Error("harus ok")
    expect(r.insert.kategori).toBe("COLD")
  })
})
