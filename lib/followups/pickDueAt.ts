// Pilihan jadwal di sheet "Tambah follow-up" (Sesi 6d) — fungsi murni, `now` dikirim dari luar.
// Semua tanggal/jam = WIB. Pilihan cepat ("Besok", "3 hari lagi") memakai jam pengaturan agen
// (`profiles.followup_time`, Sesi 9h); `presetTime` kosong → jam default 09:00.

import { DEFAULT_FOLLOWUP_TIME, jakartaToIso, presetDueAt } from "./jakarta"

export type DuePick = "besok" | "tiga" | "custom"

/** ISO UTC jadwal yang dipilih, atau null jika "Pilih tanggal" belum lengkap / tidak valid. */
export function resolveDueAt(
  pick: DuePick,
  now: Date,
  custom: { date: string; time: string },
  presetTime: string = DEFAULT_FOLLOWUP_TIME,
): string | null {
  if (pick === "besok") return presetDueAt(now, 1, presetTime)
  if (pick === "tiga") return presetDueAt(now, 3, presetTime)
  return jakartaToIso(custom.date, custom.time)
}
