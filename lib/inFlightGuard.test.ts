import { describe, expect, it, vi } from "vitest"

import { createInFlightGuard } from "./inFlightGuard"

const deferred = () => {
  let resolve!: () => void
  let reject!: (e: Error) => void
  const promise = new Promise<void>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe("createInFlightGuard (kunci tombol Kirim/Simpan)", () => {
  it("tap kedua selama tugas pertama berjalan diabaikan → tugas hanya jalan sekali", async () => {
    const guard = createInFlightGuard()
    const d = deferred()
    const task = vi.fn(() => d.promise)
    const first = guard.run(task)
    const second = guard.run(task)
    expect(guard.busy).toBe(true)
    expect(await second).toEqual({ ran: false })
    d.resolve()
    expect(await first).toEqual({ ran: true, value: undefined })
    expect(task).toHaveBeenCalledTimes(1)
    expect(guard.busy).toBe(false)
  })

  it("setelah selesai, aksi berikutnya boleh jalan lagi", async () => {
    const guard = createInFlightGuard()
    expect(await guard.run(async () => 1)).toEqual({ ran: true, value: 1 })
    expect(await guard.run(async () => 2)).toEqual({ ran: true, value: 2 })
  })

  it("tugas gagal (error) tetap melepas kunci", async () => {
    const guard = createInFlightGuard()
    await expect(guard.run(async () => Promise.reject(new Error("jaringan")))).rejects.toThrow("jaringan")
    expect(guard.busy).toBe(false)
    expect(await guard.run(async () => "ok")).toEqual({ ran: true, value: "ok" })
  })

  it("kunci tetap tertutup sampai muat ulang selesai (respons + reload dalam satu tugas)", async () => {
    const guard = createInFlightGuard()
    const reload = deferred()
    const send = vi.fn(async () => "201")
    const run = guard.run(async () => {
      await send()
      await reload.promise // layar dimuat ulang
    })
    await Promise.resolve()
    expect(send).toHaveBeenCalledTimes(1)
    expect(await guard.run(send)).toEqual({ ran: false }) // masih terkunci saat reload berjalan
    reload.resolve()
    await run
    expect(guard.busy).toBe(false)
  })
})
