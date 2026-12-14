import { describe, expect, it, vi } from "vitest"

import type { MessageStatus } from "./planStatusUpdate"
import type { StatusStore } from "./processStatuses"
import { DELIVERED_DELAY_MS, READ_DELAY_MS, shouldSimulateStatuses, simulateStatuses } from "./simulateStatuses"

// Semua data DUMMY (aturan 5).
const input = {
  waMessageId: "wamid.SIM_OUT_1",
  recipient: "6281200000001",
  account: { phoneNumberId: "SANDBOX-PNID", displayPhone: "6281100000000", wabaId: "SANDBOX-WABA" },
}

function setup(initial: MessageStatus | null = "sent") {
  let status = initial
  const timeline: string[] = []
  const store: StatusStore = {
    findMessage: vi.fn(async (wamid) => {
      timeline.push(`find:${wamid}`)
      return status ? { id: "m1", status } : null
    }),
    updateStatus: vi.fn(async (_id, from, to) => {
      if (status !== from) return false
      status = to
      timeline.push(`update:${to}`)
      return true
    }),
  }
  const sleep = vi.fn(async (ms: number) => {
    timeline.push(`sleep:${ms}`)
  })
  return { store, sleep, timeline, statusOf: () => status }
}

describe("shouldSimulateStatuses — hanya lead simulasi + mode mock", () => {
  it.each([
    [true, "mock", true],
    [true, "live", false],
    [false, "mock", false],
    [false, "live", false],
  ] as const)("is_simulated=%s, mode=%s → %s", (sim, mode, expected) => {
    expect(shouldSimulateStatuses(sim, mode)).toBe(expected)
  })
})

describe("simulateStatuses", () => {
  it("jeda → delivered → jeda → read, lewat payload format Meta", async () => {
    const { store, sleep, timeline, statusOf } = setup()
    const out = await simulateStatuses(input, { store, sleep, now: () => new Date("2026-12-14T02:00:00Z") })
    expect(timeline).toEqual([
      `sleep:${DELIVERED_DELAY_MS}`,
      "find:wamid.SIM_OUT_1",
      "update:delivered",
      `sleep:${READ_DELAY_MS}`,
      "find:wamid.SIM_OUT_1",
      "update:read",
    ])
    expect(out.map((o) => o.result)).toEqual(["updated", "updated"])
    expect(statusOf()).toBe("read")
  })

  it("pesan tidak ditemukan → berhenti setelah delivered (read tidak dicoba)", async () => {
    const { store, sleep } = setup(null)
    const out = await simulateStatuses(input, { store, sleep })
    expect(out).toEqual([{ waMessageId: "wamid.SIM_OUT_1", result: "not_found" }])
    expect(sleep).toHaveBeenCalledTimes(1)
  })

  it("error DB saat delivered → berhenti, error dilaporkan", async () => {
    const { store, sleep } = setup()
    vi.mocked(store.findMessage).mockRejectedValueOnce(new Error("koneksi putus"))
    const out = await simulateStatuses(input, { store, sleep })
    expect(out).toEqual([{ waMessageId: "wamid.SIM_OUT_1", result: "error", message: "koneksi putus" }])
  })

  it("pesan sudah read (mis. diproses dua kali) → status tidak turun", async () => {
    const { store, sleep, statusOf } = setup("read")
    const out = await simulateStatuses(input, { store, sleep })
    expect(out.map((o) => o.result)).toEqual(["skipped", "skipped"])
    expect(statusOf()).toBe("read")
    expect(store.updateStatus).not.toHaveBeenCalled()
  })
})
