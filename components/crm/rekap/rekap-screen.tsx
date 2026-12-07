'use client'

import { useMemo, useState } from 'react'
import { Download, Search, SlidersHorizontal, Table2, X } from 'lucide-react'
import { AppTopBar } from '@/components/crm/app-top-bar'
import { EmptyState, ErrorState } from '@/components/crm/state-views'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { activeFilterCount, EMPTY_FILTER, filterRekap, type RekapFilter } from '@/lib/rekap'
import { buildCsv, csvFilename } from '@/lib/rekapCsv'
import { downloadCsv } from './download-csv'
import { RekapFilterSheet } from './rekap-filter-sheet'
import { RekapTable } from './rekap-table'
import { useRekap } from './use-rekap'

export function RekapScreen() {
  const { state, retry } = useRekap()
  const [filter, setFilter] = useState<RekapFilter>(EMPTY_FILTER)
  const [sheetOpen, setSheetOpen] = useState(false)

  const ready = state.status === 'ready' ? state : null
  const visible = useMemo(() => (ready ? filterRekap(ready.rows, filter) : []), [ready, filter])
  const active = activeFilterCount(filter)
  // Pencarian punya kotaknya sendiri; angka di tombol Filter hanya untuk filter di dalam sheet.
  const sheetActive = active - (filter.q.trim() ? 1 : 0)
  const clear = () => setFilter(EMPTY_FILTER)
  // Pesan "diunduh" hanya berlaku untuk filter yang sama (objek filter berganti tiap ada perubahan).
  const [exportedFor, setExportedFor] = useState<RekapFilter | null>(null)
  // Opsi A: CSV dari baris HASIL FILTER yang sedang tampil (persis sama dengan layar), dibuat di browser.
  const exportCsv = () => {
    downloadCsv(csvFilename(), buildCsv(visible))
    setExportedFor(filter)
  }

  return (
    <>
      <AppTopBar
        title="Rekap"
        subtitle={ready ? `${visible.length}${active > 0 ? ` dari ${ready.rows.length}` : ''} calon jamaah` : undefined}
      />

      <div className="sticky top-16 z-20 flex gap-2 border-b bg-background px-4 py-3">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Cari nama atau nomor</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            inputMode="search"
            placeholder="Cari nama atau nomor"
            value={filter.q}
            onChange={(e) => setFilter({ ...filter, q: e.target.value })}
            className="h-12 w-full rounded-xl border border-input bg-card pl-10 pr-3 text-base"
          />
        </label>
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          disabled={!ready}
          className="flex h-12 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-card px-4 text-sm font-semibold hover:bg-muted disabled:opacity-50"
        >
          <SlidersHorizontal className="size-5" aria-hidden />
          Filter
          {sheetActive > 0 && (
            <span className="rounded-full bg-primary px-1.5 text-xs tabular-nums text-primary-foreground">
              {sheetActive}
              <span className="sr-only"> filter aktif</span>
            </span>
          )}
        </button>
      </div>

      <main className="flex min-w-0 flex-1 flex-col pb-24">
        {state.status === 'loading' && <RekapSkeleton />}
        {state.status === 'error' && <ErrorState onRetry={retry} />}

        {ready && ready.rows.length === 0 && (
          <EmptyState
            icon={Table2}
            title="Belum ada calon jamaah"
            description="Rekap terisi otomatis saat ada chat WhatsApp masuk."
          />
        )}

        {ready && ready.rows.length > 0 && (
          <>
            <div className="flex items-center gap-3 px-4 pt-3">
              <Button size="xl" variant="outline" onClick={exportCsv} disabled={visible.length === 0}>
                <Download aria-hidden />
                Export CSV
              </Button>
              <p className="min-w-0 flex-1 text-sm text-muted-foreground">
                {exportedFor === filter ? `${visible.length} baris diunduh` : `${visible.length} baris sesuai filter`}
              </p>
            </div>
            <p className="px-4 py-2 text-sm text-muted-foreground">
              Geser tabel ke samping untuk semua kolom. Titik <span aria-hidden className="inline-block size-1.5 rounded-full bg-primary align-middle" />{' '}
              hijau = diisi otomatis oleh sistem. Ketuk baris untuk membuka chat.
            </p>
            {visible.length === 0 ? (
              <EmptyState
                icon={Search}
                title="Tidak ada yang cocok"
                description="Coba ubah atau hapus filter."
                action={
                  <Button size="xl" variant="outline" onClick={clear}>
                    <X aria-hidden />
                    Hapus filter
                  </Button>
                }
              />
            ) : (
              <RekapTable rows={visible} />
            )}
          </>
        )}
      </main>

      {ready && (
        <RekapFilterSheet
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          filter={filter}
          onChange={setFilter}
          packages={ready.packages}
          resultCount={visible.length}
          activeCount={active}
          onClear={clear}
        />
      )}
    </>
  )
}

function RekapSkeleton() {
  return (
    <div aria-busy aria-label="Memuat rekap" className="space-y-px pt-2">
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} className="h-12 w-full rounded-none" />
      ))}
    </div>
  )
}
