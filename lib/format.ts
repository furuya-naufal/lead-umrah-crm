import { MOCK_NOW } from './mock-data'

const TZ = 'Asia/Jakarta'

/**
 * Jam PALSU (12 Feb 2026) — hanya untuk layar yang masih memakai data mock v0
 * (Hari Ini, bottom nav, lib/store.tsx). Layar yang membaca Supabase (Inbox, Chat)
 * memakai jam asli: fungsi di bawah default-nya `new Date()`.
 */
export function getMockNow(): Date {
  return new Date(MOCK_NOW)
}

function dayKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

/** Selisih hari kalender (zona Asia/Jakarta) antara `iso` dan `now`. 0 = hari yang sama. */
export function dayDiffFromNow(iso: string, now: Date = new Date()): number {
  const a = Date.parse(dayKey(new Date(iso)))
  const b = Date.parse(dayKey(now))
  return Math.round((a - b) / 86_400_000)
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(new Date(iso))
    .replace(':', '.')
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TZ,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(iso))
}

export function formatDayLabel(iso: string, now: Date = new Date()): string {
  const diff = dayDiffFromNow(iso, now)
  if (diff === 0) return 'Hari ini'
  if (diff === -1) return 'Kemarin'
  if (diff === 1) return 'Besok'
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TZ,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(iso))
}

export function formatListTime(iso: string, now: Date = new Date()): string {
  const diff = dayDiffFromNow(iso, now)
  if (diff === 0) return formatTime(iso)
  if (diff === -1) return 'Kemarin'
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TZ,
    day: '2-digit',
    month: '2-digit',
  }).format(new Date(iso))
}

export function formatDateTimeShort(iso: string, now: Date = new Date()): string {
  return `${formatDayLabel(iso, now)}, ${formatTime(iso)}`
}

export function formatPhone(noTelp: string): string {
  const local = noTelp.startsWith('62') ? noTelp.slice(2) : noTelp
  return `+62 ${local.slice(0, 3)}-${local.slice(3, 7)}-${local.slice(7)}`
}

export function displayName(lead: { nama: string | null; noTelp: string }): string {
  return lead.nama?.trim() || formatPhone(lead.noTelp)
}

export function initials(name: string): string {
  const cleaned = name
    .replace(/^(ibu|bu|bapak|pak|hj\.|h\.|ustadz|kak)\s+/i, '')
    .trim()
  const parts = cleaned.split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase()
}

/** (Mock v0) ISO waktu Jakarta untuk offset hari dari jam PALSU + HH:mm. */
export function isoFromNow(dayOffset: number, time: string): string {
  const [y, m, d] = dayKey(getMockNow()).split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + dayOffset))
  const [hh, mm] = time.split(':')
  return `${date.toISOString().slice(0, 10)}T${hh}:${mm}:00+07:00`
}

/** (Mock v0) "sekarang" versi jam palsu, tetap berjalan maju. */
export function nowIso(): string {
  return new Date(getMockNow().getTime() + clockOffset()).toISOString()
}

let startedAt: number | null = null
/** Keeps prototype clock anchored to MOCK_NOW while still moving forward. */
function clockOffset(): number {
  if (typeof window === 'undefined') return 0
  if (startedAt === null) startedAt = Date.now()
  return Date.now() - startedAt
}
