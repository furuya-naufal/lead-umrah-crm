"use client"

import { useState, type FormEvent } from "react"
import { useRouter, useSearchParams } from "next/navigation"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { safeNextPath } from "@/lib/auth/routes"
import { createClient } from "@/lib/supabase/client"

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const supabase = createClient()
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (authError) {
        if (authError.code === "invalid_credentials") {
          setError("Email atau password salah.")
        } else if (authError.name === "AuthRetryableFetchError" || authError.status === 0) {
          setError("Tidak bisa terhubung. Periksa koneksi internet.")
        } else {
          setError("Gagal masuk. Coba lagi sebentar lagi.")
        }
        setLoading(false)
        return
      }

      // Kembali ke halaman yang tadi ingin dibuka (hanya path internal yang aman).
      router.replace(safeNextPath(searchParams.get("next")))
      router.refresh()
    } catch {
      setError("Tidak bisa terhubung. Periksa koneksi internet.")
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={loading}
          className="h-12 rounded-xl px-4 text-base"
          placeholder="nama@email.com"
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={loading}
          className="h-12 rounded-xl px-4 text-base"
        />
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" size="xl" disabled={loading || !email || !password} className="mt-2 w-full">
        {loading ? "Memproses..." : "Masuk"}
      </Button>
    </form>
  )
}
