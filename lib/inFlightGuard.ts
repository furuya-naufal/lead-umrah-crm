// Kunci "satu aksi sekaligus" untuk tombol Kirim / Simpan (perbaikan bug dobel kirim, Sesi 5).
// Fungsi murni tanpa React. Berbeda dengan state React (`disabled` baru aktif setelah render),
// kunci ini langsung menolak panggilan kedua selama tugas pertama belum selesai.
// Tugas dianggap selesai setelah respons server DAN muat ulang data layar selesai.

export type InFlightGuard = {
  /** Jalankan tugas jika sedang kosong. Jika masih ada tugas berjalan → diabaikan (`ran: false`). */
  run<T>(task: () => Promise<T>): Promise<{ ran: true; value: T } | { ran: false }>
  readonly busy: boolean
}

export function createInFlightGuard(): InFlightGuard {
  let busy = false
  return {
    get busy() {
      return busy
    },
    async run<T>(task: () => Promise<T>) {
      if (busy) return { ran: false as const }
      busy = true
      try {
        return { ran: true as const, value: await task() }
      } finally {
        busy = false // dilepas juga saat tugas gagal (error), supaya agen bisa coba lagi
      }
    },
  }
}
