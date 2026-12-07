// Pengaturan follow-up agen (Sesi 9h, endpoint #21) — fungsi murni, tanpa DB.
// Hari (followup_days) & jam (followup_time) dibaca TRIGGER database saat lead baru dibuat, jadi perubahan
// hanya berlaku untuk LEAD BARU; follow-up yang sudah terjadwal tidak berubah. Zona waktu tetap WIB.
// Batas hari mengikuti constraint tabel `profiles`: 1–10 buah, tiap hari 1–60.

export const MAX_FOLLOWUP_DAYS = 10
export const MAX_FOLLOWUP_DAY_VALUE = 60

export type FollowupSettings = { followup_days: number[]; followup_time: string }
export type SettingsInput = { followup_days?: readonly number[]; followup_time?: string }
export type SettingsPatch = { followup_days?: number[]; followup_time?: string }

type Fail = { ok: false; code: "invalid_days" | "invalid_time" | "no_change"; message: string }

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/

/** "09:00" atau "09:00:00" (bentuk kolom `time`) → "HH:MM"; selain itu null. */
export function normalizeTime(value: unknown): string | null {
  if (typeof value !== "string") return null
  const m = TIME_RE.exec(value.trim())
  return m ? `${m[1]}:${m[2]}` : null
}

/**
 * Tambah satu hari dari input angka (Sesi 9h revisi: chip + "+ Tambah", karena numpad HP tidak punya koma).
 * Hasil selalu urut naik & tanpa duplikat; ditolak dengan pesan jelas bila tidak valid.
 */
export function addDay(days: readonly number[], raw: string): { ok: true; days: number[] } | { ok: false; message: string } {
  const text = raw.trim()
  if (text === "") return { ok: false, message: "Ketik angka hari dulu." }
  if (!/^\d+$/.test(text)) return { ok: false, message: "Hari harus berupa angka bulat." }
  const day = Number(text)
  if (day < 1 || day > MAX_FOLLOWUP_DAY_VALUE) {
    return { ok: false, message: `Hari harus antara 1 dan ${MAX_FOLLOWUP_DAY_VALUE}.` }
  }
  if (days.includes(day)) return { ok: false, message: `Hari ke-${day} sudah ada.` }
  if (days.length >= MAX_FOLLOWUP_DAYS) return { ok: false, message: `Maksimal ${MAX_FOLLOWUP_DAYS} hari.` }
  return { ok: true, days: [...days, day].sort((a, b) => a - b) }
}

/** Buang satu hari (tombol × di chip). */
export function removeDay(days: readonly number[], day: number): number[] {
  return days.filter((d) => d !== day)
}

export const formatDays = (days: readonly number[]): string => days.join(", ")

function checkDays(input: readonly number[]): { ok: true; value: number[] } | Fail {
  const days = [...new Set(input)].sort((a, b) => a - b)
  if (days.length === 0) return { ok: false, code: "invalid_days", message: "Isi minimal satu hari follow-up." }
  if (days.length > MAX_FOLLOWUP_DAYS) {
    return { ok: false, code: "invalid_days", message: `Hari follow-up maksimal ${MAX_FOLLOWUP_DAYS}.` }
  }
  if (days.some((d) => !Number.isInteger(d) || d < 1 || d > MAX_FOLLOWUP_DAY_VALUE)) {
    return { ok: false, code: "invalid_days", message: `Hari follow-up harus bilangan bulat 1–${MAX_FOLLOWUP_DAY_VALUE}.` }
  }
  return { ok: true, value: days }
}

/** Rencana update `profiles`: hanya kolom yang benar-benar berubah masuk patch. */
export function planSettingsUpdate(
  current: { followup_days: readonly number[]; followup_time: string },
  input: SettingsInput,
): { ok: true; patch: SettingsPatch } | Fail {
  const patch: SettingsPatch = {}

  if (input.followup_days !== undefined) {
    const checked = checkDays(input.followup_days)
    if (!checked.ok) return checked
    const currentDays = [...new Set(current.followup_days)].sort((a, b) => a - b)
    if (checked.value.join(",") !== currentDays.join(",")) patch.followup_days = checked.value
  }

  if (input.followup_time !== undefined) {
    const time = normalizeTime(input.followup_time)
    if (!time) return { ok: false, code: "invalid_time", message: "Jam tidak valid. Gunakan format 24 jam, misalnya 09:00." }
    if (time !== normalizeTime(current.followup_time)) patch.followup_time = time
  }

  if (Object.keys(patch).length === 0) return { ok: false, code: "no_change", message: "Tidak ada yang diubah." }
  return { ok: true, patch }
}
