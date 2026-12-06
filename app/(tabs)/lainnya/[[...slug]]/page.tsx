import { Ellipsis } from 'lucide-react'
import { ComingSoon } from '@/components/crm/coming-soon'
import { LogoutButton } from '@/components/crm/logout-button'

export default function LainnyaPage() {
  return (
    <>
      <ComingSoon
        title="Lainnya"
        icon={Ellipsis}
        description="Template Smart Reply, Aturan Kategori, dan Simulator (Mode Demo) akan tampil di sini."
      />
      {/* Sementara (Sesi 2): tombol Keluar. Halaman Lainnya lengkap dibangun di Sesi 9. */}
      <div className="px-4 pb-6">
        <LogoutButton />
      </div>
    </>
  )
}
