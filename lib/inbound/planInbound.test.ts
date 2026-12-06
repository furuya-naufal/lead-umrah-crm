import { describe, expect, it } from "vitest"

import type { CategoryRule } from "@/lib/core/classifyLead"
import type { PackageOption } from "@/lib/core/extractFields"
import { hotKeywordsFrom, planInbound, type InboundInput, type PlannableLead } from "./planInbound"

// Semua data DUMMY (aturan 5).
const PACKAGES: PackageOption[] = [
  { id: "p-reguler", nama: "Reguler", keywords: ["reguler", "regular"] },
  { id: "p-turkey", nama: "Plus Turkey", keywords: ["turkey", "turki"] },
]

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
  config: { keywords: ["1 kamar", "kursi roda", "lansia"] },
  priority: 20,
  aktif: true,
}
const RULES = [COMPLETENESS, HOT_RULE]

const newLead = (over: Partial<PlannableLead> = {}): PlannableLead => ({
  nama: null,
  package_id: null,
  jumlah_pax: null,
  prioritas: [],
  request_khusus: null,
  field_sources: {},
  kategori: "COLD",
  kategori_override: false,
  kategori_reason: null,
  kategori_saran: null,
  kategori_saran_alasan: null,
  kategori_saran_dismissed: false,
  ...over,
})

const text = (body: string, profileName: string | null = null): InboundInput => ({ kind: "text", body, profileName })

describe("planInbound — alur dasar", () => {
  it("pesan lengkap → kolom terisi auto + COLD→WARM + activities", () => {
    const plan = planInbound(newLead({ nama: "Pak Budi (dummy)", field_sources: { nama: "auto" } }), text("paket turkey 4 org brp?"), PACKAGES, RULES)
    expect(plan.patch).toMatchObject({
      package_id: "p-turkey",
      jumlah_pax: 4,
      prioritas: ["Harga"],
      kategori: "WARM",
      kategori_reason: "WARM: Nama, Jenis Paket, Jumlah Pax lengkap",
      field_sources: { nama: "auto", package_id: "auto", jumlah_pax: "auto", prioritas: "auto" },
    })
    expect(plan.activities).toContainEqual({
      type: "category_changed",
      payload: { from: "COLD", to: "WARM", reason: "WARM: Nama, Jenis Paket, Jumlah Pax lengkap", by: "system" },
    })
    expect(plan.activities.filter((a) => a.type === "field_updated").map((a) => a.payload.field).sort()).toEqual(
      ["jumlah_pax", "package_id", "prioritas"],
    )
  })

  it("revisi 5c (aturan 3): Prioritas manual agen tidak ditambah oleh pesan masuk", () => {
    const lead = newLead({
      prioritas: ["Jadwal"],
      field_sources: { prioritas: "manual" },
      kategori_reason: "COLD: Nama, Jenis Paket, Jumlah Pax belum ada",
    })
    const plan = planInbound(lead, text("harganya brp kak? hotelnya bintang?"), PACKAGES, RULES)
    expect(plan.patch.prioritas).toBeUndefined()
    expect(plan.patch.field_sources).toBeUndefined()
    expect(plan.activities.some((a) => a.type === "field_updated" && a.payload.field === "prioritas")).toBe(false)
  })

  it("perbaikan 5e: alasan keputusan agen (override / HOT) tidak ditimpa saat pesan masuk", () => {
    const manual = newLead({
      kategori: "WARM",
      kategori_override: true,
      kategori_reason: "WARM: diubah manual oleh agen · Sudah telepon",
    })
    expect(planInbound(manual, text("halo kak"), PACKAGES, RULES).patch.kategori_reason).toBeUndefined()

    const hot = newLead({ kategori: "HOT", kategori_reason: "HOT: saran diterima agen · Ada request khusus: '1 kamar'" })
    expect(planInbound(hot, text("halo kak"), PACKAGES, RULES).patch.kategori_reason).toBeUndefined()

    // Alasan kosong tetap diisi.
    const empty = newLead({ kategori: "HOT", kategori_reason: null })
    expect(planInbound(empty, text("halo kak"), PACKAGES, RULES).patch.kategori_reason).toBe("HOT: dipilih agen")
  })

  it("data belum lengkap → tetap COLD, alasan diisi, tanpa category_changed", () => {
    const plan = planInbound(newLead(), text("assalamualaikum"), PACKAGES, RULES)
    expect(plan.patch).toEqual({ kategori_reason: "COLD: Nama, Jenis Paket, Jumlah Pax belum ada" })
    expect(plan.activities).toEqual([])
  })

  it("tidak ada yang berubah → patch kosong", () => {
    const lead = newLead({ kategori_reason: "COLD: Nama, Jenis Paket, Jumlah Pax belum ada" })
    expect(planInbound(lead, text("halo"), PACKAGES, RULES)).toEqual({ patch: {}, activities: [] })
  })
})

describe("planInbound — nama dari profil WA", () => {
  it("nama kosong → diisi dari profil (auto)", () => {
    const plan = planInbound(newLead(), text("halo", "Bu Siti (dummy)"), PACKAGES, RULES)
    expect(plan.patch.nama).toBe("Bu Siti (dummy)")
    expect(plan.patch.field_sources).toEqual({ nama: "auto" })
  })

  it("ATURAN 3: nama manual tidak ditimpa profil WA", () => {
    const lead = newLead({ nama: "Hj. Siti", field_sources: { nama: "manual" } })
    const plan = planInbound(lead, text("halo", "Siti WA"), PACKAGES, RULES)
    expect(plan.patch.nama).toBeUndefined()
  })

  it("nama yang sudah terisi tidak diganti profil baru", () => {
    const lead = newLead({ nama: "Budi", field_sources: { nama: "auto" } })
    expect(planInbound(lead, text("halo", "Budi Baru"), PACKAGES, RULES).patch.nama).toBeUndefined()
  })
})

describe("planInbound — aturan 2 & 3", () => {
  it("ATURAN 3: Jumlah Pax manual tidak ditimpa ekstraksi", () => {
    const lead = newLead({ jumlah_pax: 2, field_sources: { jumlah_pax: "manual" } })
    const plan = planInbound(lead, text("jadi 5 org"), PACKAGES, RULES)
    expect(plan.patch.jumlah_pax).toBeUndefined()
    expect(plan.activities.some((a) => a.type === "field_updated" && a.payload.field === "jumlah_pax")).toBe(false)
  })

  it("ATURAN 2: request khusus → hanya SARAN HOT, kategori tetap WARM", () => {
    const lead = newLead({ nama: "Budi", field_sources: { nama: "auto" } })
    const plan = planInbound(lead, text("reguler 2 org, ibu saya lansia pakai kursi roda"), PACKAGES, RULES)
    expect(plan.patch.kategori).toBe("WARM")
    expect(plan.patch.kategori_saran).toBe("HOT")
    expect(plan.patch.kategori_saran_alasan).toBe("Ada request khusus: 'kursi roda, lansia'")
    expect(plan.patch.request_khusus).toBe("kursi roda, lansia")
    expect(plan.activities.some((a) => a.type === "category_changed" && a.payload.to === "HOT")).toBe(false)
  })

  it("saran HOT yang di-Abaikan muncul lagi jika ada request khusus BARU", () => {
    const lead = newLead({
      nama: "Budi",
      package_id: "p-reguler",
      jumlah_pax: 2,
      kategori: "WARM",
      request_khusus: "lansia",
      kategori_saran_dismissed: true,
      field_sources: { nama: "auto", request_khusus: "auto" },
    })
    const plan = planInbound(lead, text("minta 1 kamar ya"), PACKAGES, RULES)
    expect(plan.patch.kategori_saran_dismissed).toBe(false)
    expect(plan.patch.kategori_saran).toBe("HOT")
  })

  it("kategori_override → kategori tidak diubah otomatis", () => {
    const lead = newLead({ nama: "Budi", kategori_override: true })
    const plan = planInbound(lead, text("reguler 2 org"), PACKAGES, RULES)
    expect(plan.patch.kategori).toBeUndefined()
  })

  it("lead HOT tidak turun walau data tidak lengkap", () => {
    const plan = planInbound(newLead({ kategori: "HOT" }), text("halo"), PACKAGES, RULES)
    expect(plan.patch.kategori).toBeUndefined()
  })
})

describe("planInbound — pesan non-teks (tidak diproses rule engine)", () => {
  it("voice note → tidak ada ekstraksi / klasifikasi", () => {
    expect(planInbound(newLead(), { kind: "audio", body: null, profileName: null }, PACKAGES, RULES)).toEqual({
      patch: {},
      activities: [],
    })
  })

  it("gambar dengan caption tetap tidak diproses rule engine", () => {
    const plan = planInbound(newLead(), { kind: "image", body: "turkey 4 org", profileName: null }, PACKAGES, RULES)
    expect(plan.patch).toEqual({})
  })

  it("voice note dari kontak baru tetap mengisi nama dari profil WA", () => {
    const plan = planInbound(newLead(), { kind: "audio", body: null, profileName: "Bu Ani (dummy)" }, PACKAGES, RULES)
    expect(plan.patch).toEqual({ nama: "Bu Ani (dummy)", field_sources: { nama: "auto" } })
  })
})

describe("hotKeywordsFrom", () => {
  it("hanya keyword dari aturan HOT yang aktif", () => {
    expect(hotKeywordsFrom(RULES)).toEqual(["1 kamar", "kursi roda", "lansia"])
    expect(hotKeywordsFrom([COMPLETENESS, { ...HOT_RULE, aktif: false }])).toEqual([])
  })
})
