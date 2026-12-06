// pnpm eval — evaluasi matcher Smart Reply & ekstraksi pada dataset beku (eval/smart-reply).
// Mencetak tabel metrik untuk BAB 4. Tidak menggagalkan apa pun berdasarkan angka;
// yang digagalkan hanya bila dataset berubah (SHA-256).
// ATURAN (user, 6 Des): berapa pun hasilnya, matcher/keyword/dataset TIDAK diubah;
// pesan yang meleset dilaporkan sebagai temuan.
import { describe, expect, it } from "vitest"

import { extractFields, type PackageOption } from "@/lib/core/extractFields"
import { matchTemplates } from "@/lib/core/matchTemplates"
import { fieldAccuracy, hitAtK, topOneMetrics, type FieldValues } from "@/lib/eval/metrics"

import { assertDatasetFrozen, loadDataset, type EvalMessage } from "./dataset"

// Sama dengan seed private.seed_default_settings (supabase/migrations/20261204000000_init_schema.sql).
const PACKAGES: PackageOption[] = [
  { id: "Hemat / Promo", nama: "Hemat / Promo", keywords: ["hemat", "promo", "murah"] },
  { id: "Reguler", nama: "Reguler", keywords: ["reguler", "regular"] },
  { id: "Plus Dubai", nama: "Plus Dubai", keywords: ["dubai"] },
  { id: "Plus Turkey", nama: "Plus Turkey", keywords: ["turki", "turkey"] },
  { id: "Plus Cairo", nama: "Plus Cairo", keywords: ["cairo", "kairo", "mesir"] },
  { id: "Haji", nama: "Haji", keywords: ["haji", "badal haji"] },
]
const HOT_KEYWORDS = [
  "1 kamar", "satu kamar", "sekamar", "kamar quad", "kamar triple",
  "hotel dekat", "dekat masjid", "kursi roda", "lansia", "bayi", "upgrade",
]

const pct = (x: number) => `${(x * 100).toFixed(1)}%`
const pad = (s: string | number, n: number) => String(s).padEnd(n)
const line = (cells: (string | number)[], widths: number[]) => cells.map((c, i) => pad(c, widths[i])).join(" │ ")

function runMatcher(messages: EvalMessage[], templates: ReturnType<typeof loadDataset>["templates"], stripSuffix: boolean) {
  return messages.map((m) => {
    const result = matchTemplates(m.text, templates, { stripSuffix, limit: 3 })
    return {
      message: m,
      predicted: result[0]?.template.id ?? "none",
      suggestions: result.map((r) => r.template.id),
      matched: result[0]?.matchedKeywords ?? [],
    }
  })
}

describe("pnpm eval — Smart Reply & ekstraksi (dataset beku 6 Des 2026)", () => {
  it("dataset tidak berubah (SHA-256)", () => {
    expect(() => assertDatasetFrozen()).not.toThrow()
  })

  it("mencetak metrik", () => {
    assertDatasetFrozen()
    const { templates, messages } = loadDataset()
    const out: string[] = []
    const print = (s = "") => out.push(s)

    // ---------------------------------------------------------------- Matcher
    const variants = [
      { name: "V1 exact (tanpa suffix stripping)", runs: runMatcher(messages, templates, false) },
      { name: "V2 + suffix stripping", runs: runMatcher(messages, templates, true) },
    ]

    print("═══ 1. Keyword matcher Smart Reply — top-1 & Hit@3 (n = 100; 80 berlabel template, 20 none) ═══")
    const w = [34, 9, 7, 7, 7, 13, 9]
    print(line(["Varian", "Precision", "Recall", "F1", "Hit@3", "FP pada none", "Akurasi"], w))
    for (const v of variants) {
      const m = topOneMetrics(v.runs.map((r) => ({ expected: r.message.expected_template, predicted: r.predicted })))
      const h = hitAtK(
        v.runs.map((r) => ({
          expected: r.message.expected_template,
          acceptable: r.message.also_acceptable,
          suggestions: r.suggestions,
        })),
        3,
      )
      print(
        line(
          [v.name, pct(m.precision), pct(m.recall), pct(m.f1), pct(h.rate), `${m.falsePositiveOnNone}/${m.noneTotal}`, pct(m.accuracy)],
          w,
        ),
      )
      print(
        line([`  (benar ${m.correct}, prediksi ${m.predictedPositive}, label ${m.actualPositive}, hit ${h.hits}/${h.total})`, "", "", "", "", "", ""], w),
      )
    }

    // Per label (data timpang → laporkan per kelas).
    print()
    print("Top-1 benar per label")
    const labels = [...templates.map((t) => t.id), "none"]
    const wl = [6, 22, 6, 9, 9]
    print(line(["Label", "Judul", "n", "V1", "V2"], wl))
    for (const label of labels) {
      const n = messages.filter((m) => m.expected_template === label).length
      const ok = (i: number) =>
        variants[i].runs.filter((r) => r.message.expected_template === label && r.predicted === label).length
      const judul = templates.find((t) => t.id === label)?.judul ?? "(tidak ada template)"
      print(line([label, judul, n, `${ok(0)}/${n}`, `${ok(1)}/${n}`], wl))
    }

    // ---------------------------------------------------------------- Ekstraksi
    const extracted = messages.map((m) => {
      const e = extractFields(m.text, PACKAGES, HOT_KEYWORDS)
      const actual: FieldValues = {
        jumlah_pax: e.jumlah_pax,
        jenis_paket: e.package_id, // id = nama paket di eval
        prioritas: e.prioritas,
        request_khusus: e.request_khusus,
      }
      return { message: m, expected: m.expected_fields as FieldValues, actual }
    })
    const acc = fieldAccuracy(extracted)

    print()
    print("═══ 2. Ekstraksi (normalisasi default = suffix stripping aktif) ═══")
    const we = [16, 8, 9]
    print(line(["Kolom", "Benar", "Akurasi"], we))
    for (const [col, s] of Object.entries(acc)) print(line([col, `${s.correct}/${s.total}`, pct(s.accuracy)], we))

    // ---------------------------------------------------------------- Temuan
    print()
    print("═══ 3. TEMUAN — pesan yang meleset top-1 pada V2 (dilaporkan, TIDAK diperbaiki) ═══")
    const misses = variants[1].runs.filter((r) => r.predicted !== r.message.expected_template)
    for (const r of misses) {
      const kw = r.matched.length ? ` · keyword cocok: ${r.matched.join(", ")}` : ""
      const also = r.message.also_acceptable.length ? ` · also: ${r.message.also_acceptable.join(",")}` : ""
      print(`${r.message.id} label ${r.message.expected_template} → prediksi ${r.predicted}${also}${kw}`)
      print(`     "${r.message.text}"`)
    }
    print(`Total meleset V2: ${misses.length}/100`)

    print()
    print("═══ 4. TEMUAN — ekstraksi yang meleset (dilaporkan, TIDAK diperbaiki) ═══")
    const fmt = (v: unknown) => JSON.stringify(v)
    for (const col of ["jumlah_pax", "jenis_paket", "prioritas", "request_khusus"] as const) {
      const wrong = extracted.filter((x) => {
        const e = x.expected[col]
        const a = x.actual[col]
        return Array.isArray(e) ? fmt([...e].sort()) !== fmt([...(a as string[])].sort()) : e !== a
      })
      print(`— ${col}: ${wrong.length} meleset`)
      for (const x of wrong) {
        print(`   ${x.message.id} label ${fmt(x.expected[col])} → hasil ${fmt(x.actual[col])} · "${x.message.text}"`)
      }
    }

    console.log("\n" + out.join("\n") + "\n")
  })
})
