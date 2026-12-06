import { describe, expect, it } from "vitest"

import { classifyLead, type CategoryRule, type ClassifiableLead } from "./classifyLead"

// Aturan default (seed 5g) — data contoh.
const COMPLETENESS: CategoryRule = {
  nama: "Data lengkap → WARM",
  rule_type: "completeness",
  target_kategori: "WARM",
  config: { fields: ["nama", "package_id", "jumlah_pax"] },
  priority: 1,
  aktif: true,
}
const HOT_RULE: CategoryRule = {
  nama: "Request khusus → saran HOT",
  rule_type: "keyword",
  target_kategori: "HOT",
  config: { keywords: ["1 kamar", "lansia", "kursi roda"] },
  priority: 2,
  aktif: true,
}
const WARM_KEYWORD: CategoryRule = {
  nama: "Keyword minat → WARM",
  rule_type: "keyword",
  target_kategori: "WARM",
  config: { keywords: [] },
  priority: 3,
  aktif: true,
}
const RULES = [COMPLETENESS, HOT_RULE, WARM_KEYWORD]
const withWarmKeywords = (keywords: string[]) => [COMPLETENESS, HOT_RULE, { ...WARM_KEYWORD, config: { keywords } }]

const lead = (over: Partial<ClassifiableLead> = {}): ClassifiableLead => ({
  nama: null,
  package_id: null,
  jumlah_pax: null,
  kategori: "COLD",
  kategori_override: false,
  request_khusus: null,
  kategori_saran_dismissed: false,
  ...over,
})
const complete = { nama: "Budi", package_id: "p-reguler", jumlah_pax: 2 }

describe("classifyLead (5d) — langkah 4: aturan kelengkapan", () => {
  it("Nama + Jenis Paket + Jumlah Pax lengkap → WARM + alasan", () => {
    const r = classifyLead({ lead: lead(complete), rules: RULES })
    expect(r.kategori).toBe("WARM")
    expect(r.kategori_reason).toBe("WARM: Nama, Jenis Paket, Jumlah Pax lengkap")
  })

  it("ada yang kosong → COLD + daftar yang belum ada", () => {
    expect(classifyLead({ lead: lead({ nama: "Budi" }), rules: RULES }).kategori_reason).toBe(
      "COLD: Jenis Paket, Jumlah Pax belum ada",
    )
    expect(classifyLead({ lead: lead({ ...complete, jumlah_pax: null }), rules: RULES }).kategori_reason).toBe(
      "COLD: Jumlah Pax belum ada",
    )
    expect(classifyLead({ lead: lead(), rules: RULES }).kategori_reason).toBe(
      "COLD: Nama, Jenis Paket, Jumlah Pax belum ada",
    )
  })

  it("nama hanya spasi dianggap kosong", () => {
    expect(classifyLead({ lead: lead({ ...complete, nama: "   " }), rules: RULES }).kategori).toBe("COLD")
  })

  it("COLD ↔ WARM dua arah: WARM yang datanya jadi tidak lengkap kembali COLD", () => {
    const r = classifyLead({ lead: lead({ ...complete, jumlah_pax: null, kategori: "WARM" }), rules: RULES })
    expect(r.kategori).toBe("COLD")
  })

  it("field wajib mengikuti config aturan (bisa diubah agen)", () => {
    const rules = [{ ...COMPLETENESS, config: { fields: ["nama"] } }, HOT_RULE]
    expect(classifyLead({ lead: lead({ nama: "Budi" }), rules }).kategori_reason).toBe("WARM: Nama lengkap")
  })

  it("aturan kelengkapan dinonaktifkan → kategori tidak diubah otomatis", () => {
    const rules = [{ ...COMPLETENESS, aktif: false }, HOT_RULE]
    expect(classifyLead({ lead: lead({ ...complete, kategori: "COLD" }), rules }).kategori).toBe("COLD")
    expect(classifyLead({ lead: lead({ kategori: "WARM" }), rules }).kategori).toBe("WARM")
  })
})

describe("classifyLead (5d) — langkah 1: override manual", () => {
  it("kategori_override = true → kategori tidak diubah otomatis", () => {
    const r = classifyLead({ lead: lead({ kategori: "COLD", kategori_override: true, ...complete }), rules: RULES })
    expect(r.kategori).toBe("COLD")
    expect(r.kategori_reason).toBe("COLD: diatur manual oleh agen")
  })

  it("override WARM + request khusus → saran HOT tetap boleh muncul", () => {
    const r = classifyLead({
      lead: lead({ kategori: "WARM", kategori_override: true, request_khusus: "lansia" }),
      rules: RULES,
    })
    expect(r.kategori).toBe("WARM")
    expect(r.kategori_saran).toBe("HOT")
  })
})

describe("classifyLead (5d) — langkah 2: HOT tidak pernah turun", () => {
  it("HOT tetap HOT walau data tidak lengkap", () => {
    const r = classifyLead({ lead: lead({ kategori: "HOT" }), rules: RULES })
    expect(r.kategori).toBe("HOT")
    expect(r.kategori_reason).toBe("HOT: dipilih agen")
  })

  it("lead HOT tidak diberi saran HOT lagi", () => {
    const r = classifyLead({ lead: lead({ kategori: "HOT", ...complete, request_khusus: "1 kamar" }), rules: RULES })
    expect(r.kategori_saran).toBeNull()
  })
})

describe("classifyLead (5d) — langkah 3: keyword WARM buatan agen (messageText)", () => {
  it("pesan cocok keyword + lead COLD → WARM walau data belum lengkap", () => {
    const r = classifyLead({ lead: lead(), rules: withWarmKeywords(["saya minat"]), messageText: "Saya minat kak!" })
    expect(r.kategori).toBe("WARM")
    expect(r.kategori_reason).toBe("WARM: pesan memuat keyword 'saya minat'")
  })

  it("tanpa messageText → aturan keyword dilewati", () => {
    expect(classifyLead({ lead: lead(), rules: withWarmKeywords(["saya minat"]) }).kategori).toBe("COLD")
  })

  it("daftar keyword kosong (default seed) → tidak berpengaruh", () => {
    expect(classifyLead({ lead: lead(), rules: RULES, messageText: "saya minat" }).kategori).toBe("COLD")
  })

  it("aturan keyword nonaktif → dilewati", () => {
    const rules = [COMPLETENESS, HOT_RULE, { ...WARM_KEYWORD, aktif: false, config: { keywords: ["saya minat"] } }]
    expect(classifyLead({ lead: lead(), rules, messageText: "saya minat" }).kategori).toBe("COLD")
  })

  it("batas kata: 'minat' tidak cocok dengan 'peminat'", () => {
    expect(classifyLead({ lead: lead(), rules: withWarmKeywords(["minat"]), messageText: "banyak peminat" }).kategori).toBe(
      "COLD",
    )
  })

  it("keyword WARM tidak menurunkan HOT dan tidak melewati override", () => {
    const rules = withWarmKeywords(["saya minat"])
    expect(classifyLead({ lead: lead({ kategori: "HOT" }), rules, messageText: "saya minat" }).kategori).toBe("HOT")
    expect(
      classifyLead({ lead: lead({ kategori_override: true }), rules, messageText: "saya minat" }).kategori,
    ).toBe("COLD")
  })
})

describe("classifyLead (5d) — langkah 5: saran HOT (ATURAN 2: tidak pernah otomatis HOT)", () => {
  it("WARM + request khusus → kategori tetap WARM, hanya saran HOT + alasan", () => {
    const r = classifyLead({ lead: lead({ ...complete, request_khusus: "1 kamar" }), rules: RULES })
    expect(r.kategori).toBe("WARM")
    expect(r.kategori_saran).toBe("HOT")
    expect(r.kategori_saran_alasan).toBe("Ada request khusus: '1 kamar'")
  })

  it("COLD + request khusus → tidak ada saran (harus WARM dulu)", () => {
    const r = classifyLead({ lead: lead({ request_khusus: "1 kamar" }), rules: RULES })
    expect(r.kategori).toBe("COLD")
    expect(r.kategori_saran).toBeNull()
    expect(r.kategori_saran_alasan).toBeNull()
  })

  it("WARM tanpa request khusus → tidak ada saran", () => {
    expect(classifyLead({ lead: lead(complete), rules: RULES }).kategori_saran).toBeNull()
    expect(classifyLead({ lead: lead({ ...complete, request_khusus: "  " }), rules: RULES }).kategori_saran).toBeNull()
  })

  it("saran sudah di-Abaikan agen → tidak muncul lagi", () => {
    const r = classifyLead({
      lead: lead({ ...complete, request_khusus: "1 kamar", kategori_saran_dismissed: true }),
      rules: RULES,
    })
    expect(r.kategori_saran).toBeNull()
    expect(r.kategori_saran_dismissed).toBe(true)
  })

  it("request khusus BARU → status Abaikan di-reset, saran muncul lagi", () => {
    const r = classifyLead({
      lead: lead({ ...complete, request_khusus: "1 kamar, lansia", kategori_saran_dismissed: true }),
      rules: RULES,
      newRequestKhusus: true,
    })
    expect(r.kategori_saran_dismissed).toBe(false)
    expect(r.kategori_saran).toBe("HOT")
  })

  it("aturan request khusus (HOT) dinonaktifkan agen → tidak ada saran", () => {
    const rules = [COMPLETENESS, { ...HOT_RULE, aktif: false }]
    expect(classifyLead({ lead: lead({ ...complete, request_khusus: "1 kamar" }), rules }).kategori_saran).toBeNull()
  })

  it("hasil tidak pernah HOT kecuali lead memang sudah HOT", () => {
    const r = classifyLead({
      lead: lead({ ...complete, request_khusus: "1 kamar, lansia, kursi roda" }),
      rules: withWarmKeywords(["saya minat"]),
      messageText: "saya minat, 1 kamar",
      newRequestKhusus: true,
    })
    expect(r.kategori).not.toBe("HOT")
  })
})
