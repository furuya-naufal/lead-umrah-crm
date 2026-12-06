// Pembaca dataset uji Smart Reply (eval/smart-reply, DIBEKUKAN 6 Des 2026).
// File dataset TIDAK BOLEH diubah; SHA-256 di bawah disalin dari eval/smart-reply/README.md.
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

const dir = (file: string) => fileURLToPath(new URL(`./smart-reply/${file}`, import.meta.url))

export const DATASET_FILES = {
  "templates.json": {
    path: dir("templates.json"),
    sha256: "f959a5c720608eb65b1d8760f9d8e760dad5411a7ac6e49bc83285976fe17be1",
  },
  "messages.json": {
    path: dir("messages.json"),
    sha256: "962632d8ecb6969b0f51a9a4bc7f878b439ba316fad902fb3186189d3d3b8e47",
  },
} as const

export type EvalTemplate = { id: string; judul: string; keywords: string[]; jawaban: string }

export type EvalMessage = {
  id: string
  text: string
  expected_template: string
  also_acceptable: string[]
  expected_fields: {
    jumlah_pax: number | null
    jenis_paket: string | null
    prioritas: string[]
    request_khusus: string[]
  }
}

export function sha256OfFile(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex")
}

/** Gagal keras bila file dataset berubah dari versi yang dibekukan. */
export function assertDatasetFrozen(): void {
  for (const [name, file] of Object.entries(DATASET_FILES)) {
    const actual = sha256OfFile(file.path)
    if (actual !== file.sha256) {
      throw new Error(`Dataset ${name} BERUBAH dari versi beku (SHA-256 ${actual} ≠ ${file.sha256}).`)
    }
  }
}

export function loadDataset(): { templates: EvalTemplate[]; messages: EvalMessage[] } {
  const read = (p: string) => JSON.parse(readFileSync(p, "utf8"))
  return {
    templates: read(DATASET_FILES["templates.json"].path).templates,
    messages: read(DATASET_FILES["messages.json"].path).messages,
  }
}
