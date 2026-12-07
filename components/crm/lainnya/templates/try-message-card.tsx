'use client'

import { useRef, useState } from 'react'
import { FlaskConical, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { createInFlightGuard } from '@/lib/inFlightGuard'
import { MAX_TRY_MESSAGE } from '@/lib/templates/planTemplate'
import { templateActions, type TemplateSuggestion } from './template-actions'

// "Coba pesan": ketik pesan calon jamaah → lihat template yang akan disarankan (tidak menyimpan, tidak mengirim).
export function TryMessageCard({ version }: { version: unknown }) {
  const [text, setText] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ asked: string; items: TemplateSuggestion[]; version: unknown } | null>(null)
  const guard = useRef(createInFlightGuard())

  const run = () =>
    guard.current.run(async () => {
      const asked = text.trim()
      if (asked === '') {
        setError('Ketik contoh pesan dulu.')
        return
      }
      setPending(true)
      setError(null)
      try {
        const res = await templateActions.tryMessage(asked)
        if (!res.ok) {
          setError(res.message)
          return
        }
        setResult({ asked, items: res.suggestions, version })
      } finally {
        setPending(false)
      }
    })

  // Daftar template berubah (tambah/ubah/hapus) → hasil lama basi, sembunyikan.
  const fresh = result && result.version === version ? result : null

  return (
    <section aria-label="Coba pesan" className="rounded-2xl border bg-card p-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <FlaskConical className="size-5 text-primary" aria-hidden />
        Coba pesan
      </h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        Ketik pesan seperti dari calon jamaah, lihat template mana yang akan disarankan. Hanya template yang aktif.
      </p>
      <textarea
        value={text}
        maxLength={MAX_TRY_MESSAGE}
        onChange={(e) => setText(e.target.value)}
        rows={2}
        aria-label="Contoh pesan calon jamaah"
        placeholder="Contoh: kak, berapa biaya umrah bulan maret?"
        className="mt-3 w-full rounded-xl border border-input bg-background px-4 py-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
      />
      <Button size="xl" variant="outline" className="mt-2 w-full" disabled={pending} onClick={run}>
        {pending && <Loader2 className="animate-spin" aria-hidden />}
        {pending ? 'Mencoba…' : 'Coba'}
      </Button>

      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      )}

      {fresh && !error && (
        <div className="mt-3" aria-live="polite">
          {fresh.items.length === 0 ? (
            <p className="rounded-xl bg-muted px-3 py-2.5 text-sm">Tidak ada template yang cocok untuk pesan ini.</p>
          ) : (
            <ol className="space-y-2">
              {fresh.items.map((s, i) => (
                <li key={s.template_id} className="rounded-xl border px-3 py-2.5">
                  <p className="font-semibold">
                    {i + 1}. {s.judul}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    Cocok karena kata kunci:{' '}
                    {s.matched_keywords.map((k) => (
                      <span key={k} className="mr-1 rounded-md border border-warm-border bg-warm px-1.5 py-0.5 text-warm-foreground">
                        {k}
                      </span>
                    ))}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  )
}
