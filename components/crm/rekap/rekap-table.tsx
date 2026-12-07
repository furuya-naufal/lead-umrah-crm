'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CategoryBadge } from '@/components/crm/badges'
import type { RekapColumn, RekapRow } from '@/lib/rekap'
import { cn } from '@/lib/utils'

const HEADERS = [
  'No',
  'Nama',
  'No Telp',
  'Tanggal Masuk',
  'Jenis Paket',
  'Jumlah Pax',
  'Daerah',
  'Sumber',
  'Kategori',
  'Prioritas',
  'Keterangan',
]

function AutoDot() {
  return (
    <>
      <span aria-hidden title="Diisi otomatis oleh sistem" className="ml-1 inline-block size-1.5 shrink-0 rounded-full bg-primary align-middle" />
      <span className="sr-only"> (otomatis)</span>
    </>
  )
}

function Cell({ row, col, value, className }: { row: RekapRow; col: RekapColumn; value: string | number | null; className?: string }) {
  return (
    <td className={cn('whitespace-nowrap px-3 py-3 align-middle', className)}>
      {value === null ? (
        <span className="text-muted-foreground" aria-label="kosong">
          —
        </span>
      ) : (
        <>
          {value}
          {row.auto[col] && <AutoDot />}
        </>
      )}
    </td>
  )
}

export function RekapTable({ rows }: { rows: RekapRow[] }) {
  const router = useRouter()
  return (
    <div role="region" aria-label="Tabel rekap, geser ke samping untuk melihat semua kolom" tabIndex={0} className="overflow-x-auto border-y bg-card">
      <table className="w-max min-w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="bg-muted text-left text-xs font-bold uppercase tracking-wide text-muted-foreground">
            {HEADERS.map((h) => (
              <th
                key={h}
                scope="col"
                className={cn(
                  'whitespace-nowrap border-b px-3 py-3',
                  h === 'Nama' && 'sticky left-0 z-10 min-w-36 border-r bg-muted',
                  h === 'No' && 'w-10 text-right',
                )}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id} onClick={() => router.push(`/chat/${row.id}`)} className="group cursor-pointer hover:bg-muted/60">
              <td className="border-b px-3 py-3 text-right tabular-nums text-muted-foreground">{i + 1}</td>
              <td className="sticky left-0 z-10 min-w-36 max-w-48 border-b border-r bg-card px-3 py-3 font-semibold group-hover:bg-muted">
                <Link
                  href={`/chat/${row.id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="block truncate focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  {row.nama ?? <span className="font-normal text-muted-foreground">—</span>}
                  {row.nama && row.auto.nama && <AutoDot />}
                  <span className="sr-only"> — buka chat</span>
                </Link>
              </td>
              <Cell row={row} col="noTelp" value={row.noTelpLabel} className="border-b tabular-nums" />
              <Cell row={row} col="tanggalMasuk" value={row.tanggalMasukLabel} className="border-b" />
              <Cell row={row} col="jenisPaket" value={row.jenisPaket} className="border-b" />
              <Cell row={row} col="jumlahPax" value={row.jumlahPax} className="border-b text-center tabular-nums" />
              <Cell row={row} col="daerah" value={row.daerah} className="border-b" />
              <Cell row={row} col="sumber" value={row.sumber} className="border-b" />
              <td className="border-b px-3 py-3 align-middle">
                <CategoryBadge kategori={row.kategori} />
              </td>
              <Cell row={row} col="prioritas" value={row.prioritas} className="border-b" />
              <td className="max-w-56 truncate border-b px-3 py-3 align-middle" title={row.keterangan ?? undefined}>
                {row.keterangan ?? (
                  <span className="text-muted-foreground" aria-label="kosong">
                    —
                  </span>
                )}
                {row.keterangan && row.auto.keterangan && <AutoDot />}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
