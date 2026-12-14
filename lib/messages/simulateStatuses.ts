// Centang delivered/read palsu untuk mode mock (Sesi 10b, desain 3d: "MockWabaClient … memalsukan
// status sent → delivered → read beberapa detik kemudian").
//
// Dipanggil lewat after() di POST /api/messages/send, HANYA jika lead `is_simulated` dan
// WABA_MODE=mock (shouldSimulateStatuses). Status dibuat dalam format payload Meta yang persis sama,
// dibaca parseInboundPayload, lalu diterapkan processStatuses() — jalur yang sama dengan webhook asli
// (aturan 4). Tidak ada pesan yang dikirim (aturan 1): hanya kolom status pesan yang sudah terkirim.
// Jeda (sleep) dan jam (now) disuntikkan supaya bisa dites tanpa menunggu.

import type { WabaMode } from "@/lib/waba/client"
import { buildSimulatedStatusPayload, parseInboundPayload } from "@/lib/waba/payload"
import { processStatuses, type StatusOutcome, type StatusStore } from "./processStatuses"

/** Jeda sejak respons kirim → "delivered", lalu "delivered" → "read" (total ±5 detik). */
export const DELIVERED_DELAY_MS = 2_000
export const READ_DELAY_MS = 3_000

/** Status palsu hanya untuk lead simulasi di mode mock. Lead asli / mode live tidak pernah. */
export function shouldSimulateStatuses(isSimulated: boolean, mode: WabaMode): boolean {
  return isSimulated && mode === "mock"
}

export type SimAccount = { phoneNumberId: string; displayPhone: string; wabaId: string }

export type SimulateInput = { waMessageId: string; recipient: string; account: SimAccount }

export type SimulateDeps = {
  store: StatusStore
  sleep?: (ms: number) => Promise<void>
  now?: () => Date
}

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const STEPS = [
  { status: "delivered", delayMs: DELIVERED_DELAY_MS },
  { status: "read", delayMs: READ_DELAY_MS },
] as const

/**
 * Jalankan delivered lalu read. Berhenti lebih awal jika "delivered" tidak berhasil diterapkan
 * karena pesan tidak ditemukan / error (tidak ada gunanya mengirim "read").
 */
export async function simulateStatuses(input: SimulateInput, deps: SimulateDeps): Promise<StatusOutcome[]> {
  const sleep = deps.sleep ?? realSleep
  const now = deps.now ?? (() => new Date())
  const outcomes: StatusOutcome[] = []

  for (const step of STEPS) {
    await sleep(step.delayMs)
    const parsed = parseInboundPayload(
      buildSimulatedStatusPayload({
        ...input.account,
        recipient: input.recipient,
        waMessageId: input.waMessageId,
        status: step.status,
        at: now(),
      }),
    )
    if (!parsed.ok) throw new Error(`payload status simulasi tidak valid: ${parsed.error}`)

    const results = await processStatuses(parsed.statuses, deps.store)
    outcomes.push(...results)
    if (results.some((r) => r.result === "not_found" || r.result === "error")) break
  }
  return outcomes
}
