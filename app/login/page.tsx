import { Suspense } from "react"
import type { Metadata } from "next"

import { LoginForm } from "./login-form"

export const metadata: Metadata = {
  title: "Masuk · Umrah Lead CRM",
}

export default function LoginPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col justify-center bg-background px-6 py-10 shadow-soft">
      <div className="mb-8 flex flex-col items-center gap-3 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl bg-primary text-2xl font-bold text-primary-foreground">
          U
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Umrah Lead CRM</h1>
          <p className="mt-1 text-sm text-muted-foreground">Masuk untuk mengelola calon jamaah dari WhatsApp.</p>
        </div>
      </div>

      {/* useSearchParams (untuk ?next=) wajib dibungkus Suspense di Next.js 16 */}
      <Suspense fallback={<div className="h-64" aria-hidden />}>
        <LoginForm />
      </Suspense>
    </div>
  )
}
