import { MOCK_NOW } from './mock-data'
import type { Lead } from './types'

const TZ = 'Asia/Jakarta'

export function getNow(): Date {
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

export function dayDiffFromNow(iso: string): number {
  const a = Date.parse(dayKey(new Date(iso)))
  const b = Date.parse(dayKey(getNow()))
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

export function formatDayLabel(iso: string): string {
  const diff = dayDiffFromNow(iso)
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

export function formatListTime(iso: string): string {
  const diff = dayDiffFromNow(iso)
  if (diff === 0) return formatTime(iso)
  if (diff === -1) return 'Kemarin'
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: TZ,
    day: '2-digit',
    month: '2-digit',
  }).format(new Date(iso))
}

export function formatDateTimeShort(iso: string): string {
  return `${formatDayLabel(iso)}, ${formatTime(iso)}`
}

export function formatPhone(noTelp: string): string {
  const local = noTelp.startsWith('62') ? noTelp.slice(2) : noTelp
  return `+62 ${local.slice(0, 3)}-${local.slice(3, 7)}-${local.slice(7)}`
}

export function displayName(lead: Pick<Lead, 'nama' | 'noTelp'>): string {
  return lead.nama.trim() || formatPhone(lead.noTelp)
}

export function initials(name: string): string {
  const cleaned = name
    .replace(/^(ibu|bu|bapak|pak|hj\.|h\.|ustadz|kak)\s+/i, '')
    .trim()
  const parts = cleaned.split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase()
}

/** Returns an ISO string in Jakarta time for a given day offset from "now" and HH:mm. */
export function isoFromNow(dayOffset: number, time: string): string {
  const [y, m, d] = dayKey(getNow()).split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d + dayOffset))
  const [hh, mm] = time.split(':')
  return `${date.toISOString().slice(0, 10)}T${hh}:${mm}:00+07:00`
}

export function nowIso(): string {
  return new Date(getNow().getTime() + clockOffset()).toISOString()
}

let startedAt: number | null = null
/** Keeps prototype clock anchored to MOCK_NOW while still moving forward. */
function clockOffset(): number {
  if (typeof window === 'undefined') return 0
  if (startedAt === null) startedAt = Date.now()
  return Date.now() - startedAt
}
