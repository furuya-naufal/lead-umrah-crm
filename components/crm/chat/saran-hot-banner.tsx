'use client'

import { useState } from 'react'
import { Flame, Loader2 } from 'lucide-react'
import type { ChatLead } from '@/lib/chat'
import { leadActions } from './lead-actions'

// Aturan 2 (human-in-the-loop): sistem hanya MENYARANKAN HOT; agen yang memutuskan.
// Jadikan HOT → kategori HOT + log. Abaikan → saran disembunyikan + log
// (muncul lagi hanya jika ada request khusus BARU di pesan berikutnya).
export function SaranHotBanner({ lead }: { lead: ChatLead }) {
  const [pending, setPending] = useState<'accept' | 'dismiss' | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!lead.saranHot) return null

  const decide = async (saran: 'accept' | 'dismiss') => {
    setPending(saran)
    setError(null)
    const res = await leadActions.decideSaranHot(lead.id, saran)
    setPending(null)
    if (!res.ok) setError(res.message) // berhasil → banner hilang lewat Realtime
  }

  return (
    <section
      aria-labelledby="saran-hot"
      className="border-b border-dashed border-hot-border bg-hot/40 px-4 py-3"
    >
      <h2 id="saran-hot" className="flex items-center gap-1.5 font-bold text-hot-foreground">
        <Flame className="size-5" aria-hidden />
        Saran: jadikan HOT?
      </h2>
      <p className="mt-0.5 text-sm text-foreground">
        {lead.saranHotAlasan ?? 'Sistem menemukan tanda calon jamaah serius.'}
      </p>
      <p className="text-xs text-muted-foreground">Sistem hanya menyarankan. Anda yang memutuskan.</p>
      {error && (
        <p role="alert" className="mt-1 text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => decide('accept')}
          className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-hot-foreground font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
        >
          {pending === 'accept' && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Jadikan HOT
        </button>
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => decide('dismiss')}
          className="flex h-12 items-center justify-center gap-1.5 rounded-xl border-2 border-border bg-card font-semibold hover:bg-muted disabled:opacity-60"
        >
          {pending === 'dismiss' && <Loader2 className="size-4 animate-spin" aria-hidden />}
          Abaikan
        </button>
      </div>
    </section>
  )
}
