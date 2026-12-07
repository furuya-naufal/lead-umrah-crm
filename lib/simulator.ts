// Simulator pesan masuk (Sesi 9d) — fungsi murni untuk form. Hanya untuk PENELITI: membuat pesan
// seolah-olah masuk dari calon jamaah lewat POST /api/simulator/inbound (payload format Meta yang
// sama dengan webhook asli, aturan 4). Tidak ada pesan WhatsApp asli yang dikirim.

import { normalizePhone } from "@/lib/waba/payload"

export type SimulatorTipe = "text" | "audio" | "image"
export const MAX_SIM_TEXT = 4096
export const MAX_SIM_NAME = 80

export type SimulatorForm = { no_telp: string; nama: string; tipe: SimulatorTipe; teks: string }
export type SimulatorBody = { no_telp: string; nama?: string; tipe: SimulatorTipe; teks?: string }

export function buildSimulatorBody(
  form: SimulatorForm,
): { ok: true; body: SimulatorBody } | { ok: false; field: "no_telp" | "teks"; message: string } {
  const no_telp = form.no_telp.trim()
  if (!normalizePhone(no_telp)) {
    return { ok: false, field: "no_telp", message: "Nomor tidak valid. Contoh: 0812 0000 0123 atau 62812…" }
  }
  const teks = form.teks.trim()
  if (form.tipe === "text" && teks === "") return { ok: false, field: "teks", message: "Isi pesan wajib diisi." }
  if (teks.length > MAX_SIM_TEXT) return { ok: false, field: "teks", message: `Pesan maksimal ${MAX_SIM_TEXT} huruf.` }

  const body: SimulatorBody = { no_telp, tipe: form.tipe }
  const nama = form.nama.trim().replace(/\s+/g, " ")
  if (nama !== "") body.nama = nama
  if (form.tipe !== "audio" && teks !== "") body.teks = teks // voice note tidak punya teks
  return { ok: true, body }
}

/** Nomor dummy valid di rentang 62812000xxxxx supaya tidak bentrok dengan lead lain. `rand` = fungsi 0 ≤ x < 1. */
export function randomDummyPhone(rand: () => number = Math.random): string {
  const n = Math.min(99999, Math.floor(rand() * 100000))
  return `62812000${String(n).padStart(5, "0")}`
}

/** Contoh pesan untuk mengisi kolom teks dengan cepat (peneliti bebas mengeditnya). */
export const SAMPLE_MESSAGES: readonly { label: string; teks: string }[] = [
  { label: "Tanya harga", teks: "Assalamualaikum kak, mau tanya berapa biaya umrah paket reguler?" },
  { label: "Paket + pax", teks: "Halo, saya Bu Rina. Mau daftar umrah plus Turkey untuk 4 orang, berangkat bulan Maret." },
  { label: "Request khusus", teks: "Kak, kami butuh 1 kamar untuk sekeluarga, ada yang pakai kursi roda." },
  { label: "Tanya jadwal", teks: "Kapan jadwal keberangkatan terdekat ya kak?" },
  { label: "Tanya kota", teks: "Berangkat dari kota mana saja kak?" },
]
