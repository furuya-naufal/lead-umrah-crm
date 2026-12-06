'use client'

import { useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { BottomSheet } from '@/components/crm/bottom-sheet'
import { CategoryBadge } from '@/components/crm/badges'
import { LeadAvatar } from '@/components/crm/lead-avatar'
import { displayName } from '@/lib/format'
import { filterPickLeads, type PickLead } from '@/lib/followups/leadPicker'
import { AddFollowUpSheet } from './add-follow-up-sheet'
import { usePickLeads } from './use-pick-leads'

// Tombol besar berlabel "Tambah follow-up" di Hari Ini (mudah ditemukan responden SUS): pilih lead dulu → lalu sheet jadwal (sama dengan di Chat).
export function AddFollowUpButton({ onAdded }: { onAdded: () => Promise<void> }) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [target, setTarget] = useState<PickLead | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [query, setQuery] = useState('')
  const { state, retry } = usePickLeads(pickerOpen)

  const choose = (lead: PickLead) => {
    setTarget(lead)
    setPickerOpen(false)
    setSheetOpen(true)
  }
  const leads = state.status === 'ready' ? filterPickLeads(state.leads, query) : []

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setQuery('')
          setPickerOpen(true)
        }}
        className="flex h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-primary bg-card text-base font-semibold text-primary shadow-soft hover:bg-primary-soft"
      >
        <Plus className="size-6" aria-hidden />
        Tambah follow-up
      </button>

      <BottomSheet
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        title="Follow-up untuk siapa?"
        description="Pilih calon jamaah yang masih berjalan (bukan Closing/Batal)."
      >
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama atau nomor"
            aria-label="Cari nama atau nomor"
            className="h-12 w-full rounded-xl border border-input bg-background pl-10 pr-4 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
          />
        </div>

        {state.status === 'loading' && (
          <p className="py-6 text-center text-muted-foreground" aria-busy="true">
            Memuat…
          </p>
        )}
        {state.status === 'error' && (
          <div role="alert" className="py-6 text-center">
            <p className="text-destructive">Gagal memuat daftar. Periksa internet Anda.</p>
            <button type="button" onClick={retry} className="mt-2 h-12 rounded-xl border px-4 font-semibold hover:bg-muted">
              Coba lagi
            </button>
          </div>
        )}
        {state.status === 'ready' &&
          (leads.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">
              {state.leads.length === 0 ? 'Belum ada lead yang bisa diberi follow-up.' : 'Tidak ada yang cocok.'}
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-1">
              {leads.map((lead) => (
                <li key={lead.id}>
                  <button
                    type="button"
                    onClick={() => choose(lead)}
                    className="flex min-h-14 w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-muted"
                  >
                    <LeadAvatar nama={lead.nama ?? ''} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{displayName(lead)}</span>
                      <span className="block text-sm text-muted-foreground">{lead.tahap}</span>
                    </span>
                    <CategoryBadge kategori={lead.kategori} />
                  </button>
                </li>
              ))}
            </ul>
          ))}
      </BottomSheet>

      {target && (
        <AddFollowUpSheet
          leadId={target.id}
          leadName={displayName(target)}
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          onAdded={onAdded}
        />
      )}
    </>
  )
}
