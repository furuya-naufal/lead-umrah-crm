import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Konfigurasi Vitest: hanya menjalankan unit test untuk logika di /lib (dan eval nanti).
export default defineConfig({
  resolve: {
    // Supaya import "@/lib/..." di test sama seperti di aplikasi (lihat tsconfig.json "paths").
    alias: { '@': fileURLToPath(new URL('./', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: ['**/*.test.ts'],
    exclude: ['node_modules', '.next'],
  },
})
