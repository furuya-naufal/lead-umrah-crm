import type { MetadataRoute } from 'next'

/**
 * Web App Manifest → disajikan Next.js di /manifest.webmanifest.
 * Membuat aplikasi bisa dipasang ("Add to Home Screen") dan terbuka tanpa address bar.
 *
 * Sengaja TANPA service worker (keputusan Sesi 10a): saat SUS satu HP dipakai
 * bergantian, jadi tidak ada data lead yang disimpan di cache HP.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Umrah Lead CRM',
    short_name: 'Umrah CRM',
    description:
      'CRM WhatsApp untuk agen Umrah: kelola calon jamaah, balas lebih cepat dengan Saran Balasan, dan pantau follow-up harian.',
    lang: 'id',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#0f6b4f',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
