// Pilihan jadwal di sheet "Tambah follow-up" (Sesi 6d) — fungsi murni, `now` dikirim dari luar.
// Semua tanggal/jam = WIB. Pilihan cepat memakai jam default 09:00 (keterbatasan: belum membaca
// `profiles.followup_time`).

import { jakartaToIso, presetDueAt } from "./jakarta"

export type DuePick = "besok" | "tiga" | "custom"

/** ISO UTC jadwal yang dipilih, atau null jika "Pilih tanggal" belum lengkap / tidak valid. */
export function resolveDueAt(pick: DuePick, now: Date, custom: { date: string; time: string }): string | null {
  if (pick === "besok") return presetDueAt(now, 1)
  if (pick === "tiga") return presetDueAt(now, 3)
  return jakartaToIso(custom.date, custom.time)
}
