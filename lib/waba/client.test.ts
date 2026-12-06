import { describe, expect, it } from "vitest"

import { createWabaClient, getWabaMode, MockWabaClient } from "./client"

describe("getWabaMode", () => {
  it.each([
    [undefined, "mock"],
    ["", "mock"],
    ["mock", "mock"],
    ["salah-ketik", "mock"],
    ["live", "live"],
    [" LIVE ", "live"],
  ])("WABA_MODE=%s → %s (default mock, aturan 4)", (value, expected) => {
    expect(getWabaMode(value)).toBe(expected)
  })
})

describe("MockWabaClient", () => {
  it("membalas wamid palsu tanpa memanggil Meta", async () => {
    const client = new MockWabaClient(() => "abc")
    await expect(client.sendText({ phoneNumberId: "p", to: "6281200000001", body: "Halo" })).resolves.toEqual({
      waMessageId: "wamid.MOCK_abc",
    })
  })

  it("pesan kosong ditolak", async () => {
    await expect(new MockWabaClient().sendText({ phoneNumberId: "p", to: "62812", body: "  " })).rejects.toThrow()
  })
})

describe("createWabaClient", () => {
  it("mode mock → MockWabaClient", () => {
    expect(createWabaClient("mock").mode).toBe("mock")
  })

  it("mode live belum dibuat → error jelas (bukan diam-diam ke mock)", () => {
    expect(() => createWabaClient("live")).toThrow("belum didukung")
  })
})
