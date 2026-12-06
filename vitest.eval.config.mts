import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Konfigurasi `pnpm eval`: hanya menjalankan eval/**/*.eval.ts (cetak metrik untuk BAB 4).
// Terpisah dari `pnpm test` (unit test) — keputusan 6 Des 2026, tanpa dependency baru.
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['eval/**/*.eval.ts'],
    exclude: ['node_modules', '.next'],
    // Vitest 5 menyembunyikan console.log dari test yang lulus; eval justru perlu mencetak tabel.
    silent: false,
  },
})
