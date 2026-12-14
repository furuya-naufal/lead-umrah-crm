import { describe, expect, it, vi } from "vitest"

import type { InboundStatus } from "@/lib/waba/payload"
import type { MessageStatus } from "./planStatusUpdate"
import { MAX_ATTEMPTS, processStatuses, type StatusStore } from "./processStatuses"

// Semua data DUMMY (aturan 5).
const st = (waMessageId: string, status: InboundStatus["status"]): InboundStatus => ({
  phoneNumberId: "SANDBOX-PNID",
  waMessageId,
  status,
  at: "2026-12-06T02:00:05.000Z",
})

/** Store di memori dengan update bersyarat seperti DB asli. */
function memoryStore(initial: Record<string, MessageStatus>) {
  const db = new Map(Object.entries(initial).map(([wamid, status]) => [wamid, { id: `id-${wamid}`, status }]))
  const store: StatusStore = {
    findMessage: vi.fn(async (wamid) => {
      const row = db.get(wamid)
      return row ? { ...row } : null
    }),
    updateStatus: vi.fn(async (id, from, to) => {
      const row = [...db.values()].find((r) => r.id === id)
      if (!row || row.status !== from) return false
      row.status = to
      return true
    }),
  }
  return { store, statusOf: (wamid: string) => db.get(wamid)?.status }
}

describe("processStatuses", () => {
  it("sent → delivered → read berurutan", async () => {
    const { store, statusOf } = memoryStore({ "wamid.A": "sent" })
    const out = await processStatuses([st("wamid.A", "delivered"), st("wamid.A", "read")], store)
    expect(out).toEqual([
      { waMessageId: "wamid.A", result: "updated", from: "sent", to: "delivered" },
      { waMessageId: "wamid.A", result: "updated", from: "delivered", to: "read" },
    ])
    expect(statusOf("wamid.A")).toBe("read")
  })

  it("urutan terbalik (read lalu delivered) → status tetap read", async () => {
    const { store, statusOf } = memoryStore({ "wamid.A": "sent" })
    const out = await processStatuses([st("wamid.A", "read"), st("wamid.A", "delivered")], store)
    expect(out[1]).toEqual({ waMessageId: "wamid.A", result: "skipped", status: "read", reason: "downgrade" })
    expect(statusOf("wamid.A")).toBe("read")
  })

  it("webhook dikirim ulang → skipped same, tanpa UPDATE", async () => {
    const { store } = memoryStore({ "wamid.A": "delivered" })
    const out = await processStatuses([st("wamid.A", "delivered")], store)
    expect(out).toEqual([{ waMessageId: "wamid.A", result: "skipped", status: "delivered", reason: "same" }])
    expect(store.updateStatus).not.toHaveBeenCalled()
  })

  it("pesan tidak ditemukan (bukan milik agen / wamid asing) → not_found", async () => {
    const { store } = memoryStore({})
    expect(await processStatuses([st("wamid.X", "read")], store)).toEqual([{ waMessageId: "wamid.X", result: "not_found" }])
  })

  it("pesan masuk tidak pernah diubah", async () => {
    const { store, statusOf } = memoryStore({ "wamid.IN": "received" })
    const out = await processStatuses([st("wamid.IN", "read")], store)
    expect(out[0]).toMatchObject({ result: "skipped", reason: "inbound" })
    expect(statusOf("wamid.IN")).toBe("received")
  })

  it("status keburu berubah di antara baca & tulis → baca ulang, tidak menurunkan status", async () => {
    // Simulasi update bersamaan: saat "delivered" mau ditulis, proses lain sudah menulis "read".
    let status: MessageStatus = "sent"
    let first = true
    const store: StatusStore = {
      findMessage: vi.fn(async () => ({ id: "m1", status })),
      updateStatus: vi.fn(async (_id, from, to) => {
        if (first) {
          first = false
          status = "read" // proses lain menang duluan
        }
        if (status !== from) return false
        status = to
        return true
      }),
    }
    const out = await processStatuses([st("wamid.A", "delivered")], store)
    expect(out).toEqual([{ waMessageId: "wamid.A", result: "skipped", status: "read", reason: "downgrade" }])
    expect(status).toBe("read")
    expect(store.findMessage).toHaveBeenCalledTimes(2)
  })

  it(`update selalu kalah balapan → conflict setelah ${MAX_ATTEMPTS} percobaan`, async () => {
    const store: StatusStore = {
      findMessage: vi.fn(async () => ({ id: "m1", status: "sent" as const })),
      updateStatus: vi.fn(async () => false),
    }
    expect(await processStatuses([st("wamid.A", "read")], store)).toEqual([{ waMessageId: "wamid.A", result: "conflict" }])
    expect(store.updateStatus).toHaveBeenCalledTimes(MAX_ATTEMPTS)
  })

  it("error DB pada satu status tidak menghentikan status lain", async () => {
    const { store, statusOf } = memoryStore({ "wamid.B": "sent" })
    vi.mocked(store.findMessage).mockRejectedValueOnce(new Error("koneksi putus"))
    const out = await processStatuses([st("wamid.A", "read"), st("wamid.B", "delivered")], store)
    expect(out).toEqual([
      { waMessageId: "wamid.A", result: "error", message: "koneksi putus" },
      { waMessageId: "wamid.B", result: "updated", from: "sent", to: "delivered" },
    ])
    expect(statusOf("wamid.B")).toBe("delivered")
  })

  it("daftar kosong → tidak menyentuh store", async () => {
    const { store } = memoryStore({})
    expect(await processStatuses([], store)).toEqual([])
    expect(store.findMessage).not.toHaveBeenCalled()
  })
})
