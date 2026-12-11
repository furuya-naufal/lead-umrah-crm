import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Plus_Jakarta_Sans } from 'next/font/google'
import { CrmProvider } from '@/lib/store'
import './globals.css'

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'Umrah Lead CRM',
  description:
    'CRM WhatsApp untuk agen Umrah: kelola calon jamaah, balas lebih cepat dengan Saran Balasan, dan pantau follow-up harian.',
  applicationName: 'Umrah Lead CRM',
  appleWebApp: { capable: true, title: 'Umrah CRM', statusBarStyle: 'default' },
  // Favicon tab browser: SVG (tajam di semua ukuran) + PNG cadangan.
  // Manifest (app/manifest.ts) otomatis ditautkan oleh Next.js.
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: { url: '/icons/apple-touch-icon.png', sizes: '180x180' },
  },
}

export const viewport: Viewport = {
  themeColor: '#0f6b4f',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="id" className={`${jakarta.variable} bg-muted`}>
      <body className="font-sans antialiased">
        <CrmProvider>{children}</CrmProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
