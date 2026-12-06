// Waktu & pengelompokan follow-up (Sesi 6a) — fungsi murni (tanpa DB, tanpa jam sistem:
// `now` selalu dikirim dari luar supaya bisa dites).
//
// Zona waktu tetap Asia/Jakarta (WIB, UTC+7, tanpa DST) → offset tetap 7 jam sudah akurat.
// KETERBATASAN: kolom `profiles.timezone` belum dibaca; semua agen dianggap WIB.
//
// Pengelompokan Hari Ini (keputusan 6 Des 2026, desain #12):
//   - Terlambat = jatuh tempo di HARI SEBELUM hari ini (berdasarkan tanggal WIB, bukan jam).
//     Follow-up hari ini jam 09:00 yang dilihat jam 14:00 tetap "Hari Ini".
//   - Hari Ini  = tanggal WIB sama dengan hari ini.
//   - Besok     = tanggal WIB besok.
//   Query layar: status pending dengan due_at < awal lusa (= "sampai akhir hari besok").
//   Badge bottom nav: hanya Terlambat + Hari Ini.

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS
const JAKARTA_OFFSET_MS = 7 * HOUR_MS

/** Jam default pengingat (sama dengan default `profiles.followup_time`). */
export const DEFAULT_FOLLOWUP_TIME = "09:00"

export type FollowUpGroup = "terlambat" | "hari-ini" | "besok"

/** Awal hari (00:00 WIB) untuk `now` + `dayOffset` hari, sebagai instan UTC. */
export function jakartaDayStart(now: Date, dayOffset = 0): Date {
  const shifted = now.getTime() + JAKARTA_OFFSET_MS
  const startShifted = Math.floor(shifted / DAY_MS) * DAY_MS
  return new Date(startShifted - JAKARTA_OFFSET_MS + dayOffset * DAY_MS)
}

/** Batas atas (eksklusif) query Hari Ini: awal lusa WIB = akhir hari besok. */
export function followUpQueryUntil(now: Date): Date {
  return jakartaDayStart(now, 2)
}

/** Batas atas (eksklusif) badge: awal besok WIB = akhir hari ini. */
export function followUpBadgeUntil(now: Date): Date {
  return jakartaDayStart(now, 1)
}

/** Kelompok sebuah follow-up, atau null jika lebih jauh dari besok / tanggal tidak valid. */
export function groupOfFollowUp(dueAt: string, now: Date): FollowUpGroup | null {
  const due = Date.parse(dueAt)
  if (Number.isNaN(due)) return null
  if (due < jakartaDayStart(now, 0).getTime()) return "terlambat"
  if (due < jakartaDayStart(now, 1).getTime()) return "hari-ini"
  if (due < jakartaDayStart(now, 2).getTime()) return "besok"
  return null
}

export type Grouped<T> = Record<FollowUpGroup, T[]>

/**
 * Pisahkan jadi Terlambat / Hari Ini / Besok. Hanya status `pending` yang diikutkan.
 * Urutan: due_at paling awal dulu; jam sama → id (supaya stabil).
 */
export function groupFollowUps<T extends { id: string; due_at: string; status: string }>(
  items: readonly T[],
  now: Date,
): Grouped<T> {
  const out: Grouped<T> = { terlambat: [], "hari-ini": [], besok: [] }
  for (const item of items) {
    if (item.status !== "pending") continue
    const g = groupOfFollowUp(item.due_at, now)
    if (g) out[g].push(item)
  }
  for (const list of Object.values(out)) {
    list.sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at) || a.id.localeCompare(b.id))
  }
  return out
}

/** Angka badge Hari Ini: Terlambat + Hari Ini (tanpa Besok). */
export function countDue(grouped: Grouped<unknown>): number {
  return grouped.terlambat.length + grouped["hari-ini"].length
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/

/** Tanggal "YYYY-MM-DD" + jam "HH:MM" (WIB) → ISO UTC. Null jika tidak valid (mis. 30 Feb). */
export function jakartaToIso(date: string, time: string): string | null {
  const d = DATE_RE.exec(date)
  const t = TIME_RE.exec(time)
  if (!d || !t) return null
  const [y, m, day] = [Number(d[1]), Number(d[2]), Number(d[3])]
  const probe = new Date(Date.UTC(y, m - 1, day))
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== day) return null
  const utc = Date.UTC(y, m - 1, day, Number(t[1]), Number(t[2])) - JAKARTA_OFFSET_MS
  return new Date(utc).toISOString()
}

/** Pilihan cepat di sheet: `dayOffset` hari dari hari ini (WIB) pada jam default. */
export function presetDueAt(now: Date, dayOffset: number, time: string = DEFAULT_FOLLOWUP_TIME): string {
  const base = jakartaDayStart(now, dayOffset)
  const [h, min] = time.split(":").map(Number)
  return new Date(base.getTime() + h * HOUR_MS + min * 60 * 1000).toISOString()
}

/** Tanggal WIB "YYYY-MM-DD" untuk `now` + offset (isi awal input tanggal). */
export function jakartaDateString(now: Date, dayOffset = 0): string {
  return new Date(jakartaDayStart(now, dayOffset).getTime() + JAKARTA_OFFSET_MS).toISOString().slice(0, 10)
}
