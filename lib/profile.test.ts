import { describe, expect, it } from "vitest"

import { initialsOf, toProfileView } from "./profile"

// Semua data fiktif (aturan 5).
describe("initialsOf", () => {
  it("dua kata → dua huruf pertama, huruf besar", () => {
    expect(initialsOf("rayyan malik")).toBe("RM")
  })
  it("tiga kata → hanya dua huruf pertama", () => {
    expect(initialsOf("Nur Aini Putri")).toBe("NA")
  })
  it("satu kata → satu huruf", () => {
    expect(initialsOf("Rayyan")).toBe("R")
  })
  it("spasi berlebih & kosong diabaikan", () => {
    expect(initialsOf("  budi   santoso ")).toBe("BS")
    expect(initialsOf("   ")).toBe("")
    expect(initialsOf(null)).toBe("")
  })
})

describe("toProfileView", () => {
  const profile = { nama_agen: "Rayyan Malik", nama_travel: "Rihlah Nusantara Tour", is_demo: true }
  const wa = { display_phone: "+62 812-0000-0000", is_sandbox: true }

  it("profil lengkap + akun demo + WA terhubung (mode simulasi)", () => {
    const v = toProfileView({ profile, email: "demo@umrahcrm.test", waAccount: wa })
    expect(v).toEqual({
      displayName: "Rayyan Malik",
      travel: "Rihlah Nusantara Tour",
      email: "demo@umrahcrm.test",
      initials: "RM",
      isDemo: true,
      wa: { connected: true, phone: "+62 812-0000-0000", simulated: true },
    })
  })

  it("nama agen kosong → pakai bagian depan email", () => {
    const v = toProfileView({
      profile: { nama_agen: " ", nama_travel: null, is_demo: false },
      email: "siti.aminah@contoh.id",
      waAccount: null,
    })
    expect(v.displayName).toBe("siti.aminah")
    expect(v.initials).toBe("S")
    expect(v.travel).toBeNull()
    expect(v.isDemo).toBe(false)
  })

  it("tanpa profil & tanpa email → 'Agen'", () => {
    const v = toProfileView({ profile: null, email: null, waAccount: null })
    expect(v.displayName).toBe("Agen")
    expect(v.initials).toBe("A")
    expect(v.email).toBeNull()
    expect(v.isDemo).toBe(false)
  })

  it("tanpa wa_accounts → belum terhubung", () => {
    const v = toProfileView({ profile, email: null, waAccount: null })
    expect(v.wa).toEqual({ connected: false, phone: null, simulated: false })
  })

  it("wa_accounts asli (bukan sandbox) → terhubung, bukan simulasi; nomor kosong → null", () => {
    const v = toProfileView({ profile, email: null, waAccount: { display_phone: " ", is_sandbox: false } })
    expect(v.wa).toEqual({ connected: true, phone: null, simulated: false })
  })
})
