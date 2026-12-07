'use client'

import { useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { BottomSheet } from '@/components/crm/bottom-sheet'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import { MAX_NAMA, MAX_PACKAGE_KEYWORDS, planPackageUpdate, wouldLeaveNoActive, type PackageRow } from '@/lib/packages/planPackage'
import { parseKeywordInput } from '@/lib/templates/planTemplate'
import { packageActions } from './package-actions'

const fieldClass =
  'mt-2 w-full rounded-xl border border-input bg-background px-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40'

// Tambah / ubah Jenis Paket. Dibuka oleh induk (prop `open`) → form di-reset setiap kali dibuka.
// Tombol terkunci sampai respons + muat ulang selesai (inFlightGuard). Tidak ada tombol hapus (hanya Nonaktif).
export function PackageFormSheet({
  pkg,
  all,
  open,
  onOpenChange,
  onSaved,
}: {
  /** null = paket baru. */
  pkg: PackageRow | null
  all: readonly PackageRow[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => Promise<void>
}) {
  const [nama, setNama] = useState('')
  const [keywords, setKeywords] = useState('')
  const [aktif, setAktif] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const guard = useRef(createInFlightGuard())

  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setNama(pkg?.nama ?? '')
      setKeywords(pkg?.keywords.join(', ') ?? '')
      setAktif(pkg?.aktif ?? true)
      setError(null)
    }
  }

  const parsedKeywords = parseKeywordInput(keywords)
  // Simpan aktif jika ada perubahan. Perubahan yang ditolak aturan (mis. nama kembar) tetap bisa disimpan
  // supaya server menjelaskan alasannya; hanya "tidak ada yang diubah" yang menonaktifkan tombol.
  const plan = pkg ? planPackageUpdate(pkg, { nama, keywords: parsedKeywords, aktif }, all) : null
  const dirty = pkg ? !(plan && !plan.ok && plan.code === 'no_change') : nama.trim() !== ''
  const noActiveWarning = pkg !== null && !aktif && wouldLeaveNoActive(all, pkg.id)

  const save = () =>
    guard.current.run(async () => {
      setPending(true)
      setError(null)
      try {
        const body = { nama, keywords: parsedKeywords }
        const res = pkg ? await packageActions.update(pkg.id, { ...body, aktif }) : await packageActions.create(body)
        if (!res.ok) {
          setError(res.message)
          return
        }
        await onSaved()
        onOpenChange(false)
      } finally {
        setPending(false)
      }
    })

  return (
    <BottomSheet
      open={open}
      onOpenChange={(o) => !pending && onOpenChange(o)}
      title={pkg ? 'Ubah paket' : 'Tambah paket'}
      description="Paket tidak bisa dihapus, hanya dinonaktifkan."
    >
      <label htmlFor="pkg-nama" className="block font-semibold">
        Nama paket
      </label>
      <input
        id="pkg-nama"
        value={nama}
        maxLength={MAX_NAMA}
        onChange={(e) => setNama(e.target.value)}
        placeholder="Contoh: Plus Bali"
        className={`${fieldClass} h-12`}
      />
      {pkg && <p className="mt-1 text-sm text-muted-foreground">Mengganti nama ikut berubah di semua lead yang memakai paket ini.</p>}

      <label htmlFor="pkg-alias" className="mt-4 block font-semibold">
        Alias
      </label>
      <p className="text-sm text-muted-foreground">
        Kata yang sering ditulis calon jamaah untuk paket ini. Jika ada di pesan, Jenis Paket terisi otomatis. Pisahkan dengan koma.
        Contoh: turki, turkey
      </p>
      <textarea
        id="pkg-alias"
        value={keywords}
        onChange={(e) => setKeywords(e.target.value)}
        rows={2}
        placeholder="turki, turkey"
        className={`${fieldClass} py-3`}
      />
      <p className="mt-1 text-sm text-muted-foreground">
        {parsedKeywords.length} alias (maks. {MAX_PACKAGE_KEYWORDS})
      </p>

      {pkg && (
        <label className="mt-4 flex min-h-12 items-center justify-between gap-3 rounded-xl border px-4">
          <span>
            <span className="block font-semibold">Aktif</span>
            <span className="block text-sm text-muted-foreground">Nonaktif: tidak muncul di pilihan lead baru dan tidak diisi otomatis.</span>
          </span>
          <Switch checked={aktif} disabled={pending} onCheckedChange={setAktif} aria-label="Paket aktif" />
        </label>
      )}
      {noActiveWarning && (
        <p role="status" className="mt-2 text-sm font-medium text-warm-foreground">
          Tidak ada paket aktif, dropdown lead akan kosong.
        </p>
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      <Button size="xl" className="mt-5 w-full" disabled={pending || !dirty} onClick={save}>
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        {pending ? 'Menyimpan…' : 'Simpan paket'}
      </Button>
      {pkg && !dirty && <p className="mt-2 text-center text-sm text-muted-foreground">Belum ada perubahan.</p>}
    </BottomSheet>
  )
}
