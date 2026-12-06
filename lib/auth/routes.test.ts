import { describe, expect, it } from "vitest"

import { getRouteAccess, safeNextPath } from "./routes"

describe("getRouteAccess", () => {
  describe("webhook Meta publik (GET & POST)", () => {
    it("GET /api/webhooks/whatsapp → public (verifikasi webhook Meta)", () => {
      expect(getRouteAccess("GET", "/api/webhooks/whatsapp")).toBe("public")
    })
    it("POST /api/webhooks/whatsapp → public (pesan masuk dari Meta)", () => {
      expect(getRouteAccess("POST", "/api/webhooks/whatsapp")).toBe("public")
    })
    it("method huruf kecil tetap dikenali", () => {
      expect(getRouteAccess("post", "/api/webhooks/whatsapp")).toBe("public")
    })
    it("garis miring di akhir tetap publik", () => {
      expect(getRouteAccess("POST", "/api/webhooks/whatsapp/")).toBe("public")
    })
    it("method lain di path webhook → wajib login", () => {
      expect(getRouteAccess("PUT", "/api/webhooks/whatsapp")).toBe("api")
      expect(getRouteAccess("DELETE", "/api/webhooks/whatsapp")).toBe("api")
    })
  })

  describe("path API lain tetap wajib login (401)", () => {
    it.each([
      ["POST", "/api/webhooks/whatsapp-lain"],
      ["POST", "/api/webhooks/whatsapp/x"],
      ["GET", "/api/webhooks"],
      ["POST", "/api/simulator/inbound"],
      ["POST", "/api/demo/reset"],
      ["POST", "/api/messages/send"],
      ["GET", "/api"],
    ])("%s %s → api", (method, path) => {
      expect(getRouteAccess(method, path)).toBe("api")
    })
  })

  describe("halaman", () => {
    it("/login → public", () => {
      expect(getRouteAccess("GET", "/login")).toBe("public")
      expect(getRouteAccess("POST", "/login")).toBe("public")
    })
    it.each(["/", "/hari-ini", "/pipeline", "/rekap", "/lainnya", "/chat/123", "/loginx", "/login-palsu", "/apix"])(
      "%s → page (wajib login)",
      (path) => {
        expect(getRouteAccess("GET", path)).toBe("page")
      },
    )
  })
})

describe("safeNextPath", () => {
  it("path internal diizinkan (termasuk query & hash)", () => {
    expect(safeNextPath("/hari-ini")).toBe("/hari-ini")
    expect(safeNextPath("/chat/abc")).toBe("/chat/abc")
    expect(safeNextPath("/rekap?kategori=HOT#atas")).toBe("/rekap?kategori=HOT#atas")
  })

  it("kosong → /", () => {
    expect(safeNextPath(null)).toBe("/")
    expect(safeNextPath(undefined)).toBe("/")
    expect(safeNextPath("")).toBe("/")
  })

  it("alamat situs lain ditolak", () => {
    expect(safeNextPath("https://x.com")).toBe("/")
    expect(safeNextPath("http://x.com/hari-ini")).toBe("/")
    expect(safeNextPath("javascript:alert(1)")).toBe("/")
    expect(safeNextPath("x.com")).toBe("/")
  })

  it('protocol-relative "//x.com" ditolak', () => {
    expect(safeNextPath("//x.com")).toBe("/")
    expect(safeNextPath("///x.com")).toBe("/")
  })

  it('backslash ditolak: "/\\x.com" dibaca browser sebagai "//x.com"', () => {
    expect(safeNextPath("/\\x.com")).toBe("/")
    expect(safeNextPath("/\\\\x.com")).toBe("/")
    expect(safeNextPath("/hari-ini\\..\\x")).toBe("/")
  })

  it("karakter kontrol / spasi ditolak", () => {
    expect(safeNextPath("/\t/x.com")).toBe("/")
    expect(safeNextPath("/\n/x.com")).toBe("/")
    expect(safeNextPath("/ /x.com")).toBe("/")
  })

  it("tidak kembali ke /login (hindari putaran)", () => {
    expect(safeNextPath("/login")).toBe("/")
    expect(safeNextPath("/login?next=/hari-ini")).toBe("/")
  })
})
