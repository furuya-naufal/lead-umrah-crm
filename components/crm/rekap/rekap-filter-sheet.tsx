'use client'

import { BottomSheet } from '@/components/crm/bottom-sheet'
import { Button } from '@/components/ui/button'
import { isRangeInvalid, NO_PACKAGE, type PackageOption, type RekapFilter, type RekapSumber } from '@/lib/rekap'
import type { InboxKategori, InboxTahap } from '@/lib/inbox'
import { cn } from '@/lib/utils'

const KATEGORI: InboxKategori[] = ['HOT', 'WARM', 'COLD']
const TAHAP: InboxTahap[] = ['Baru', 'Dihubungi', 'Negosiasi', 'DP', 'Closing', 'Batal']
const SUMBER: RekapSumber[] = ['Referral', 'Meta Ads', 'Repeat Order']

/** Pilihan tunggal; ketuk lagi pilihan yang aktif = lepas filter. */
function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: T; label: string }[]
  value: T | null
  onChange: (v: T | null) => void
}) {
  return (
    <fieldset className="mt-4">
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const active = value === o.value
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(active ? null : o.value)}
              className={cn(
                'h-12 rounded-full border px-4 text-sm font-semibold transition-colors',
                active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-muted',
              )}
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

const same = <T extends string>(list: T[]) => list.map((v) => ({ value: v, label: v }))

export function RekapFilterSheet({
  open,
  onOpenChange,
  filter,
  onChange,
  packages,
  resultCount,
  activeCount,
  onClear,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  filter: RekapFilter
  onChange: (next: RekapFilter) => void
  packages: PackageOption[]
  resultCount: number
  activeCount: number
  onClear: () => void
}) {
  const set = <K extends keyof RekapFilter>(key: K, value: RekapFilter[K]) => onChange({ ...filter, [key]: value })
  const rangeBad = isRangeInvalid(filter)
  const dateClass = 'h-12 w-full rounded-xl border border-input bg-background px-3 text-base'

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="Filter rekap" description="Hasil langsung berubah saat Anda memilih.">
      <Chips label="Kategori" options={same(KATEGORI)} value={filter.kategori} onChange={(v) => set('kategori', v)} />
      <Chips label="Tahap" options={same(TAHAP)} value={filter.tahap} onChange={(v) => set('tahap', v)} />
      <Chips
        label="Jenis Paket"
        options={[...packages.map((p) => ({ value: p.id, label: p.nama })), { value: NO_PACKAGE, label: 'Belum ada paket' }]}
        value={filter.paket}
        onChange={(v) => set('paket', v)}
      />
      <Chips label="Sumber" options={same(SUMBER)} value={filter.sumber} onChange={(v) => set('sumber', v)} />

      <fieldset className="mt-4">
        <legend className="mb-2 font-semibold">Tanggal Masuk</legend>
        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="mb-1 block text-sm text-muted-foreground">Dari</span>
            <input type="date" value={filter.dari} max={filter.sampai || undefined} onChange={(e) => set('dari', e.target.value)} className={dateClass} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-muted-foreground">Sampai</span>
            <input type="date" value={filter.sampai} min={filter.dari || undefined} onChange={(e) => set('sampai', e.target.value)} className={dateClass} />
          </label>
        </div>
        {rangeBad && (
          <p role="alert" className="mt-2 text-sm font-medium text-destructive">
            Tanggal “Dari” tidak boleh setelah “Sampai”.
          </p>
        )}
      </fieldset>

      <div className="mt-6 flex gap-2">
        <Button size="xl" variant="outline" onClick={onClear} disabled={activeCount === 0} className="flex-1">
          Hapus filter
        </Button>
        <Button size="xl" onClick={() => onOpenChange(false)} className="flex-1">
          Lihat {resultCount} hasil
        </Button>
      </div>
    </BottomSheet>
  )
}
