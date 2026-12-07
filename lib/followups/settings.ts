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

/** Teks isian "3, 5 7" → hari-hari yang valid sebagai bilangan bulat + token yang bukan bilangan bulat. */
export function parseDaysInput(text: string): { days: number[]; invalid: string[] } {
  const days: number[] = []
  const invalid: string[] = []
  for (const token of text.split(/[\s,]+/).filter(Boolean)) {
    if (/^\d+$/.test(token)) days.push(Number(token))
    else invalid.push(token)
  }
  return { days, invalid }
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
