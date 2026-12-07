// Logika murni untuk skrip laptop `pnpm demo:reset` (Sesi 9f) — tanpa akses DB, tanpa import.
//
// SENGAJA BERDIRI SENDIRI (tanpa import "@/..."): skrip dijalankan langsung oleh Node (type stripping),
// yang tidak mengenal alias path tsconfig. Hanya sintaks TypeScript yang bisa dihapus (tanpa enum).
// Helper CSV di bawah serupa dengan lib/rekapCsv.ts (sengaja diduplikasi kecil demi alasan di atas).

export type ActivityExportRow = {
  id: string
  lead_id: string
  type: string
  payload: unknown
  created_at: string
  /** Hasil embedded select `leads(nama, no_telp)`. */
  leads: { nama: string | null; no_telp: string } | null
}

export type ExportRecord = {
  id: string
  created_at: string
  waktu_wib: string
  lead_id: string
  lead_nama: string | null
  lead_no_telp: string | null
  type: string
  payload: unknown
}

// --- Argumen & env ------------------------------------------------------------------------------

export type CliArgs = { yes: boolean; exportOnly: boolean; help: boolean; unknown: string[] }

export function parseArgs(argv: readonly string[]): CliArgs {
  const args: CliArgs = { yes: false, exportOnly: false, help: false, unknown: [] }
  for (const a of argv) {
    if (a === "--yes") args.yes = true
    else if (a === "--export-only") args.exportOnly = true
    else if (a === "--help" || a === "-h") args.help = true
    else args.unknown.push(a)
  }
  return args
}

export const REQUIRED_ENV = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "DEMO_EMAIL",
  "DEMO_PASSWORD",
] as const

/** Nama env yang kosong / tidak ada (nilainya tidak pernah ditampilkan). */
export function missingEnv(env: Readonly<Record<string, string | undefined>>): string[] {
  return REQUIRED_ENV.filter((name) => (env[name] ?? "").trim() === "")
}

// --- Waktu & nama file --------------------------------------------------------------------------

const wibFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
})

/** "2026-12-07 15:30:15" (WIB); "" jika tanggal tidak valid. */
export function formatWib(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso
  return Number.isNaN(d.getTime()) ? "" : wibFormat.format(d)
}

/** "activities-20261207-153015" (waktu WIB) — tanpa ekstensi. */
export function exportFilenameBase(now: Date): string {
  return `activities-${formatWib(now).replace(/-/g, "").replace(" ", "-").replace(/:/g, "")}`
}

// --- Ekspor -------------------------------------------------------------------------------------

export function toExportRecord(row: ActivityExportRow): ExportRecord {
  return {
    id: row.id,
    created_at: row.created_at,
    waktu_wib: formatWib(row.created_at),
    lead_id: row.lead_id,
    lead_nama: row.leads?.nama ?? null,
    lead_no_telp: row.leads?.no_telp ?? null,
    type: row.type,
    payload: row.payload,
  }
}

export function buildActivitiesJson(records: readonly ExportRecord[], exportedAt: Date): string {
  return JSON.stringify({ exported_at: exportedAt.toISOString(), count: records.length, activities: records }, null, 2)
}

const BOM = "﻿" // supaya Excel membaca UTF-8 dengan benar
const EOL = "\r\n"
export const ACTIVITIES_CSV_HEADERS = ["Waktu (WIB)", "Nama Lead", "No Telp", "Jenis", "Detail"] as const

/** Sel berawalan = + - @ (tab/CR) dibaca Excel sebagai rumus → beri awalan '. */
function neutralizeFormula(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
}

/** RFC 4180: bungkus tanda kutip bila ada koma, kutip, atau baris baru. */
function escapeCsv(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** Nomor sebagai teks agar Excel tidak mengubahnya jadi 6,28E+12. */
function phoneCell(noTelp: string | null): string {
  return noTelp ? `="${noTelp.replace(/"/g, "")}"` : ""
}

export function buildActivitiesCsv(records: readonly ExportRecord[]): string {
  const lines = records.map((r) =>
    [
      escapeCsv(r.waktu_wib),
      escapeCsv(neutralizeFormula(r.lead_nama ?? "")),
      phoneCell(r.lead_no_telp),
      escapeCsv(r.type),
      escapeCsv(neutralizeFormula(JSON.stringify(r.payload ?? {}))),
    ].join(","),
  )
  return BOM + [ACTIVITIES_CSV_HEADERS.join(","), ...lines].map((l) => l + EOL).join("")
}

// --- Ringkasan hasil reset ----------------------------------------------------------------------

/** Hasil rpc `reset_demo_data()` → baris untuk dicetak. */
export function formatSummary(result: unknown): string[] {
  const r = (result && typeof result === "object" ? result : {}) as Record<string, unknown>
  if (typeof r.leads !== "number" || typeof r.messages !== "number" || typeof r.follow_ups !== "number") {
    return ["(ringkasan hasil reset tidak dikenali)"]
  }
  return [`Lead: ${r.leads}`, `Pesan: ${r.messages}`, `Follow-up: ${r.follow_ups}`]
}
