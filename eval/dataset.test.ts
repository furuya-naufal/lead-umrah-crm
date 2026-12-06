// Penjaga pembekuan dataset: gagal bila isi file eval/smart-reply berubah.
// Ikut dijalankan di `pnpm test` (dan dicek ulang di `pnpm eval`).
import { describe, expect, it } from "vitest"

import { DATASET_FILES, loadDataset, sha256OfFile } from "./dataset"

describe("dataset uji Smart Reply (DIBEKUKAN 6 Des 2026)", () => {
  it.each(Object.entries(DATASET_FILES))("SHA-256 %s sama dengan README", (_name, file) => {
    expect(sha256OfFile(file.path)).toBe(file.sha256)
  })

  it("isi sesuai README: 8 template, 100 pesan, distribusi label", () => {
    const { templates, messages } = loadDataset()
    expect(templates).toHaveLength(8)
    expect(messages).toHaveLength(100)

    const count: Record<string, number> = {}
    for (const m of messages) count[m.expected_template] = (count[m.expected_template] ?? 0) + 1
    expect(count).toEqual({ T1: 14, T2: 12, T3: 10, T4: 10, T5: 8, T6: 8, T7: 9, T8: 9, none: 20 })
  })
})
