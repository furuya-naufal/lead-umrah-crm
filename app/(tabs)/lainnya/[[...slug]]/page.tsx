import { notFound } from 'next/navigation'
import { Ellipsis } from 'lucide-react'
import { ComingSoon } from '@/components/crm/coming-soon'
import { LainnyaScreen } from '@/components/crm/lainnya/lainnya-screen'
import { findMenuItem } from '@/components/crm/lainnya/menu'
import { RulesScreen } from '@/components/crm/lainnya/aturan/rules-screen'
import { PackagesScreen } from '@/components/crm/lainnya/paket/packages-screen'
import { SettingsScreen } from '@/components/crm/lainnya/pengaturan/settings-screen'
import { SimulatorScreen } from '@/components/crm/lainnya/simulator/simulator-screen'
import { TemplatesScreen } from '@/components/crm/lainnya/templates/templates-screen'

export const metadata = { title: 'Lainnya · Umrah Lead CRM' }

export default async function LainnyaPage({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params
  if (!slug || slug.length === 0) return <LainnyaScreen />

  // Sub-halaman dibangun bertahap (9b–9i); sementara tampil "Segera hadir".
  const item = slug.length === 1 ? findMenuItem(slug[0]) : undefined
  if (!item) notFound()
  if (item.slug === 'template') return <TemplatesScreen />
  if (item.slug === 'aturan-kategori') return <RulesScreen />
  if (item.slug === 'pengaturan') return <SettingsScreen />
  if (item.slug === 'paket') return <PackagesScreen />
  if (item.slug === 'simulator') return <SimulatorScreen />
  return (
    <ComingSoon
      title={item.title}
      icon={item.icon ?? Ellipsis}
      description="Halaman ini sedang dibangun."
      backHref="/lainnya"
    />
  )
}
