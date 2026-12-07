import { notFound } from 'next/navigation'
import { Ellipsis } from 'lucide-react'
import { ComingSoon } from '@/components/crm/coming-soon'
import { LainnyaScreen } from '@/components/crm/lainnya/lainnya-screen'
import { findMenuItem } from '@/components/crm/lainnya/menu'

export const metadata = { title: 'Lainnya · Umrah Lead CRM' }

export default async function LainnyaPage({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params
  if (!slug || slug.length === 0) return <LainnyaScreen />

  // Sub-halaman dibangun bertahap (9b–9i); sementara tampil "Segera hadir".
  const item = slug.length === 1 ? findMenuItem(slug[0]) : undefined
  if (!item) notFound()
  return (
    <ComingSoon
      title={item.title}
      icon={item.icon ?? Ellipsis}
      description="Halaman ini sedang dibangun."
      backHref="/lainnya"
    />
  )
}
