// WabaClient — lapisan pengirim pesan ke WhatsApp (desain 3d).
// Mode `mock` (default): MockWabaClient membalas wamid palsu, tanpa memanggil Meta.
// Mode `live` (Should): CloudApiClient ke Meta asli — BELUM dibuat.
// ATURAN 1: client ini hanya dipanggil saat agen menekan Kirim (POST /api/messages/send). Tidak ada kirim otomatis.

export type WabaMode = "mock" | "live"

export type SendTextInput = {
  phoneNumberId: string
  /** Nomor tujuan, format 62xxx. */
  to: string
  body: string
}

export interface WabaClient {
  readonly mode: WabaMode
  sendText(input: SendTextInput): Promise<{ waMessageId: string }>
}

/** Hanya nilai persis "live" yang menyalakan mode live; selain itu (termasuk kosong) = mock. */
export function getWabaMode(value: string | undefined = process.env.WABA_MODE): WabaMode {
  return value?.trim().toLowerCase() === "live" ? "live" : "mock"
}

export class MockWabaClient implements WabaClient {
  readonly mode = "mock" as const

  constructor(private readonly newId: () => string = () => crypto.randomUUID()) {}

  async sendText(input: SendTextInput): Promise<{ waMessageId: string }> {
    if (input.body.trim() === "") throw new Error("Pesan kosong tidak bisa dikirim")
    // Centang delivered/read palsu TIDAK dibuat di sini: lead simulasi tidak memanggil WabaClient sama
    // sekali (aturan 4). Statusnya dipalsukan lib/messages/simulateStatuses.ts lewat after() (Sesi 10b).
    return { waMessageId: `wamid.MOCK_${this.newId()}` }
  }
}

export function createWabaClient(mode: WabaMode = getWabaMode()): WabaClient {
  if (mode === "live") {
    throw new Error("WABA_MODE=live belum didukung: CloudApiClient termasuk fitur Should (belum dibuat).")
  }
  return new MockWabaClient()
}
