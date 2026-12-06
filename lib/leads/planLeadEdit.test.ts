import { describe, expect, it } from "vitest"

import type { CategoryRule } from "@/lib/core/classifyLead"
import { mergeFields } from "@/lib/core/mergeFields"
import { planLeadEdit, type EditableLead } from "./planLeadEdit"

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
const PACKAGES = { "p-dubai": "Plus Dubai", "p-reguler": "Reguler" }

const lead = (over: Partial<EditableLead> = {}): EditableLead => ({
  nama: "Bu Siti (dummy)",
  package_id: null,
  jumlah_pax: null,
  daerah: null,
  sumber: null,
  prioritas: [],
  request_khusus: null,
  keterangan: null,
  field_sources: { nama: "auto" },
  kategori: "COLD",
  kategori_override: false,
  kategori_reason: "COLD: Jenis Paket, Jumlah Pax belum ada",
  kategori_saran: null,
  kategori_saran_alasan: null,
  kategori_saran_dismissed: false,
  ...over,
})

describe("planLeadEdit — aturan 3 (field_sources = manual)", () => {
  it("hanya kolom yang berubah jadi manual; kolom lain tetap", () => {
    const plan = planLeadEdit(lead(), { daerah: "  Bekasi  ", nama: "Bu Siti (dummy)" }, RULES)
    expect(plan.ok && plan.patch).toMatchObject({ daerah: "Bekasi", field_sources: { nama: "auto", daerah: "manual" } })
    expect(plan.ok && "nama" in plan.patch).toBe(false)
    expect(plan.ok && plan.activities).toEqual([
      { type: "field_updated", payload: { field: "daerah", from: null, to: "Bekasi", source: "manual" } },
    ])
  })

  it("mengoreksi nilai otomatis → manual", () => {
    const plan = planLeadEdit(lead({ jumlah_pax: 4, field_sources: { jumlah_pax: "auto" } }), { jumlah_pax: 2 }, RULES)
    expect(plan.ok && plan.patch.field_sources).toEqual({ jumlah_pax: "manual" })
  })

  it("mengosongkan kolom = manual (kosong), dan pesan masuk berikutnya tidak mengisinya lagi", () => {
    const plan = planLeadEdit(lead({ jumlah_pax: 4, field_sources: { jumlah_pax: "auto" } }), { jumlah_pax: null }, RULES)
    expect(plan.ok && plan.patch).toMatchObject({ jumlah_pax: null, field_sources: { jumlah_pax: "manual" } })
    const after = mergeFields(
      { jumlah_pax: null, package_id: null, prioritas: [], request_khusus: null, field_sources: { jumlah_pax: "manual" } },
      { jumlah_pax: 4, package_id: null, prioritas: [], request_khusus: [] },
    )
    expect(after.changes).toEqual({})
  })

  it("teks kosong / spasi → null; teks dirapikan", () => {
    const plan = planLeadEdit(lead({ daerah: "Depok" }), { daerah: "   ", request_khusus: " minta   1 kamar " }, RULES)
    expect(plan.ok && plan.patch).toMatchObject({ daerah: null, request_khusus: "minta 1 kamar" })
  })

  it("Prioritas: urutan tetap & tanpa duplikat; urutan klik berbeda bukan perubahan", () => {
    const plan = planLeadEdit(lead({ prioritas: ["Harga"] }), { prioritas: ["Fasilitas", "Harga", "Harga"] }, RULES)
    expect(plan.ok && plan.patch.prioritas).toEqual(["Harga", "Fasilitas"])
    expect(planLeadEdit(lead({ prioritas: ["Jadwal", "Harga"] }), { prioritas: ["Harga", "Jadwal"] }, RULES)).toEqual({
      ok: false,
      code: "no_change",
    })
  })

  it("tidak ada yang berubah → no_change", () => {
    expect(planLeadEdit(lead(), {}, RULES)).toEqual({ ok: false, code: "no_change" })
    expect(planLeadEdit(lead({ keterangan: "Umroh Maret" }), { keterangan: " Umroh Maret " }, RULES)).toEqual({ ok: false, code: "no_change" })
  })

  it("Jenis Paket: log membawa nama paket (bukan uuid saja)", () => {
    const plan = planLeadEdit(lead({ package_id: "p-reguler" }), { package_id: "p-dubai" }, RULES, PACKAGES)
    expect(plan.ok && plan.activities[0]).toEqual({
      type: "field_updated",
      payload: { field: "package_id", from: "p-reguler", to: "p-dubai", source: "manual", from_label: "Reguler", to_label: "Plus Dubai" },
    })
  })
})

describe("planLeadEdit — hitung ulang kategori (aturan 2)", () => {
  it("melengkapi Nama + Paket + Pax → COLD jadi WARM + log sistem", () => {
    const plan = planLeadEdit(lead(), { package_id: "p-dubai", jumlah_pax: 2 }, RULES)
    expect(plan.ok && plan.patch).toMatchObject({ kategori: "WARM", kategori_reason: "WARM: Nama, Jenis Paket, Jumlah Pax lengkap" })
    expect(plan.ok && plan.activities.at(-1)).toEqual({
      type: "category_changed",
      payload: { from: "COLD", to: "WARM", reason: "WARM: Nama, Jenis Paket, Jumlah Pax lengkap", by: "system" },
    })
  })

  it("mengosongkan Jumlah Pax → WARM jadi COLD", () => {
    const warm = lead({ package_id: "p-dubai", jumlah_pax: 2, kategori: "WARM", kategori_reason: "WARM: Nama, Jenis Paket, Jumlah Pax lengkap" })
    const plan = planLeadEdit(warm, { jumlah_pax: null }, RULES)
    expect(plan.ok && plan.patch).toMatchObject({ kategori: "COLD", kategori_reason: "COLD: Jumlah Pax belum ada" })
  })

  it("override manual → kategori & alasan agen tidak diubah", () => {
    const manual = lead({ kategori: "WARM", kategori_override: true, kategori_reason: "WARM: diubah manual oleh agen · Sudah telepon" })
    const plan = planLeadEdit(manual, { jumlah_pax: null, daerah: "Bogor" }, RULES)
    expect(plan.ok && "kategori" in plan.patch).toBe(false)
    expect(plan.ok && "kategori_reason" in plan.patch).toBe(false)
  })

  it("HOT tidak turun walau data dikosongkan", () => {
    const hot = lead({ package_id: "p-dubai", jumlah_pax: 2, kategori: "HOT", kategori_reason: "HOT: saran diterima agen" })
    const plan = planLeadEdit(hot, { package_id: null }, RULES)
    expect(plan.ok && "kategori" in plan.patch).toBe(false)
  })

  it("WARM + agen mengetik Request khusus → saran HOT muncul (tidak pernah otomatis HOT)", () => {
    const warm = lead({ package_id: "p-dubai", jumlah_pax: 2, kategori: "WARM", kategori_reason: "WARM: Nama, Jenis Paket, Jumlah Pax lengkap" })
    const plan = planLeadEdit(warm, { request_khusus: "1 kamar sekeluarga" }, RULES)
    expect(plan.ok && plan.patch).toMatchObject({ kategori_saran: "HOT", kategori_saran_alasan: "Ada request khusus: '1 kamar sekeluarga'" })
    expect(plan.ok && "kategori" in plan.patch).toBe(false)
  })

  it("status Abaikan TIDAK di-reset oleh edit manual", () => {
    const warm = lead({
      package_id: "p-dubai",
      jumlah_pax: 2,
      kategori: "WARM",
      kategori_reason: "WARM: Nama, Jenis Paket, Jumlah Pax lengkap",
      kategori_saran_dismissed: true,
    })
    const plan = planLeadEdit(warm, { request_khusus: "kursi roda" }, RULES)
    expect(plan.ok && "kategori_saran" in plan.patch).toBe(false)
    expect(plan.ok && "kategori_saran_dismissed" in plan.patch).toBe(false)
  })

  it("menghapus Request khusus → saran HOT hilang", () => {
    const withSaran = lead({
      package_id: "p-dubai",
      jumlah_pax: 2,
      request_khusus: "1 kamar",
      field_sources: { request_khusus: "auto" },
      kategori: "WARM",
      kategori_reason: "WARM: Nama, Jenis Paket, Jumlah Pax lengkap",
      kategori_saran: "HOT",
      kategori_saran_alasan: "Ada request khusus: '1 kamar'",
    })
    const plan = planLeadEdit(withSaran, { request_khusus: "" }, RULES)
    expect(plan.ok && plan.patch).toMatchObject({
      request_khusus: null,
      kategori_saran: null,
      kategori_saran_alasan: null,
      field_sources: { request_khusus: "manual" },
    })
  })
})
