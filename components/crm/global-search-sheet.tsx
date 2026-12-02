'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Search } from 'lucide-react'
import { useCrm } from '@/lib/store'
import { displayName, formatPhone } from '@/lib/format'
import { BottomSheet } from './bottom-sheet'
import { CategoryBadge, StageChip } from './badges'
import { LeadAvatar } from './lead-avatar'

export function GlobalSearchSheet({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { leads } = useCrm()
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const digits = q.replace(/\D/g, '')
  const results = q
    ? leads.filter(
        (l) =>
          l.nama.toLowerCase().includes(q) ||
          l.daerah.toLowerCase().includes(q) ||
          (digits.length >= 3 && l.noTelp.includes(digits.replace(/^0/, ''))),
      )
    : []

  return (
    <BottomSheet open={open} onOpenChange={onOpenChange} title="Cari calon jamaah">
      <label className="relative block">
        <span className="sr-only">Nama, nomor HP, atau daerah</span>
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nama, nomor HP, atau daerah"
          className="h-12 w-full rounded-xl border border-input bg-background pr-4 pl-12 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
        />
      </label>
      <ul className="mt-3 flex min-h-48 flex-col">
        {q && results.length === 0 && (
          <li className="py-10 text-center text-muted-foreground">Tidak ada yang cocok dengan &quot;{query}&quot;</li>
        )}
        {results.map((lead) => (
          <li key={lead.id}>
            <Link
              href={`/chat/${lead.id}`}
              onClick={() => onOpenChange(false)}
              className="flex min-h-16 items-center gap-3 rounded-xl px-2 py-2 hover:bg-muted"
            >
              <LeadAvatar nama={lead.nama} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{displayName(lead)}</span>
                <span className="block truncate text-sm text-muted-foreground">
                  {formatPhone(lead.noTelp)}
                  {lead.daerah && ` · ${lead.daerah}`}
                </span>
              </span>
              <span className="flex flex-col items-end gap-1">
                <CategoryBadge kategori={lead.kategori} />
                <StageChip tahap={lead.tahap} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </BottomSheet>
  )
}
