// pnpm demo:reset — reset data akun demo sebelum sesi SUS (Sesi 9f). JALAN DI LAPTOP, bukan di app.
//
// Urutan (log selalu diselamatkan DULU; kalau ekspor gagal, reset TIDAK dijalankan):
//   1. login sebagai akun demo (DEMO_EMAIL / DEMO_PASSWORD dari .env.local; password tidak pernah dicetak)
//   2. ekspor log `activities` ke folder demo-logs/ (di-gitignore) dalam JSON + CSV, lalu cek file tersimpan
//   3. minta konfirmasi (lewati dengan --yes)
//   4. panggil reset_demo_data() lewat sesi login akun demo (tanpa service role key)
//
// Pakai:  pnpm demo:reset                 (ekspor + tanya konfirmasi + reset)
//         pnpm demo:reset --yes           (tanpa konfirmasi)
//         pnpm demo:reset --export-only   (hanya ekspor log, TIDAK reset — aman untuk mencoba)
//
// Butuh Node >= 22.18 (menjalankan file .ts langsung). Logika murni ada di lib/demo/exportLog.ts (ada unit test).

import { mkdir, readFile, writeFile } from "node:fs/promises"
import { createInterface } from "node:readline/promises"
import { fileURLToPath } from "node:url"

import { createClient } from "@supabase/supabase-js"

import {
  buildActivitiesCsv,
  buildActivitiesJson,
  exportFilenameBase,
  formatSummary,
  missingEnv,
  parseArgs,
  toExportRecord,
} from "../lib/demo/exportLog.ts"

const LOG_DIR = fileURLToPath(new URL("../demo-logs/", import.meta.url))
const PAGE_SIZE = 1000

const HELP = `Reset data akun demo (untuk sesi SUS).

  pnpm demo:reset                 ekspor log, tanya konfirmasi, lalu reset
  pnpm demo:reset --yes           sama, tanpa konfirmasi
  pnpm demo:reset --export-only   hanya ekspor log (tidak reset)

Isi .env.local: DEMO_EMAIL dan DEMO_PASSWORD (selain kunci Supabase yang sudah ada).
Log tersimpan di folder demo-logs/ (tidak ikut di-commit).`

function fail(message) {
  console.error(`\n✗ ${message}`)
  process.exitCode = 1
}

async function fetchAllActivities(supabase) {
  const rows = []
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("activities")
      .select("id, lead_id, type, payload, created_at, leads(nama, no_telp)")
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1)
    if (error) throw new Error(`Gagal membaca log: ${error.message}`)
    rows.push(...data)
    if (data.length < PAGE_SIZE) return rows
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) return console.log(HELP)
  if (args.unknown.length > 0) return fail(`Argumen tidak dikenal: ${args.unknown.join(" ")}\n\n${HELP}`)

  const missing = missingEnv(process.env)
  if (missing.length > 0) {
    return fail(`Isi dulu di .env.local: ${missing.join(", ")}\n  (DEMO_EMAIL & DEMO_PASSWORD = akun demo; password hanya boleh ada di file ini.)`)
  }

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // 1. Login
  const { error: loginError } = await supabase.auth.signInWithPassword({
    email: process.env.DEMO_EMAIL,
    password: process.env.DEMO_PASSWORD,
  })
  if (loginError) return fail(`Login gagal (${loginError.message}). Cek DEMO_EMAIL dan DEMO_PASSWORD di .env.local.`)
  console.log("✓ Login sebagai akun demo")

  try {
    // Pastikan benar-benar akun demo (fungsi di database juga menjaga ini).
    const { data: profile, error: profileError } = await supabase.from("profiles").select("is_demo").maybeSingle()
    if (profileError) return fail(`Gagal membaca profil: ${profileError.message}`)
    if (profile?.is_demo !== true) return fail("Akun ini bukan akun demo (is_demo = false). Tidak ada yang diubah.")

    // 2. Ekspor log, lalu cek file benar-benar tersimpan sebelum menyentuh data.
    const now = new Date()
    const records = (await fetchAllActivities(supabase)).map(toExportRecord)
    const base = `${LOG_DIR}${exportFilenameBase(now)}`
    await mkdir(LOG_DIR, { recursive: true })
    await writeFile(`${base}.json`, buildActivitiesJson(records, now), "utf8")
    await writeFile(`${base}.csv`, buildActivitiesCsv(records), "utf8")
    const saved = JSON.parse(await readFile(`${base}.json`, "utf8"))
    if (saved.count !== records.length || saved.activities.length !== records.length) {
      return fail("Cek file ekspor gagal (jumlah tidak cocok). Reset DIBATALKAN, data demo aman.")
    }
    console.log(`✓ Log diekspor: ${records.length} aktivitas`)
    console.log(`    ${base}.json\n    ${base}.csv`)

    if (args.exportOnly) return console.log("\nSelesai (--export-only): data demo TIDAK di-reset.")

    // 3. Konfirmasi
    if (!args.yes) {
      if (!process.stdin.isTTY) return fail("Tidak ada terminal interaktif. Tambahkan --yes untuk melanjutkan tanpa konfirmasi.")
      const rl = createInterface({ input: process.stdin, output: process.stdout })
      const answer = (await rl.question("\nSemua data akun demo akan DIHAPUS lalu diisi ulang. Ketik RESET untuk lanjut: ")).trim()
      rl.close()
      if (answer !== "RESET") return console.log("Dibatalkan. Data demo tidak diubah (log sudah tersimpan).")
    }

    // 4. Reset (sesi login akun demo; fungsi menolak akun non-demo)
    const { data: result, error: resetError } = await supabase.rpc("reset_demo_data")
    if (resetError) return fail(`Reset gagal: ${resetError.message}`)
    console.log("\n✓ Data demo di-reset:")
    for (const line of formatSummary(result)) console.log(`    ${line}`)
  } finally {
    await supabase.auth.signOut()
  }
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)))
