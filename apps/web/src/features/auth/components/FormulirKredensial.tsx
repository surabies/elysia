"use client"

// features/auth/components/FormulirKredensial.tsx — form masuk email/username +
// password.
//
// Memakai signIn dari "@/lib/auth-client" (Better Auth) dengan
// `redirect: false`. Dua alasan:
//  1. Endpoint /api/auth/* dilayani Better Auth Next.js handler, dan
//     jalur HTTP inilah yang sudah terbukti bekerja end-to-end.
//  2. `redirect: false` membuat pesan "password salah" tampil di tempat,
//     tanpa memuat ulang halaman dan tanpa membuang isi form.
import * as React from "react"
import { useRouter } from "next/navigation"
import { signIn } from "@/lib/auth-client"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { TriangleAlert } from "lucide-react"
import { loginSchema } from "../lib/auth-schema"
import { startNavigationProgress } from "@/components/layout/NavigationProgress"

export function CredentialsForm({ callbackUrl }: { callbackUrl: string }) {
  const router = useRouter()
  const [pending, setPending] = React.useState(false)
  const [pesanError, setPesanError] = React.useState<string | null>(null)
  const [errors, setErrors] = React.useState<Record<string, string>>({})

  async function onSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    setPesanError(null)
    setErrors({})

    const formData = new FormData(e.currentTarget)
    const parsed = loginSchema.safeParse({
      identifier: formData.get("identifier"),
      password: formData.get("password"),
    })

    if (!parsed.success) {
      const next: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path[0]
        if (typeof key === "string" && !next[key]) next[key] = issue.message
      }
      setErrors(next)
      return
    }

    setPending(true)
    let succeeded = false
    try {
      const hasil = await signIn.email({
        email: parsed.data.identifier,
        password: parsed.data.password,
        callbackURL: callbackUrl,
      })

      if (hasil?.error) {
        setPesanError(hasil.error.message || "Email/username atau password salah.")
        return
      }

      // Cek role aktual user dari server agar pelanggan (USER) diarahkan ke beranda publik (/)
      // dan hanya petugas/staf internal yang diarahkan ke dashboard operasional.
      let targetUrl = "/"
      try {
        const meRes = await fetch("/api/me", { credentials: "include" })
        if (meRes.ok) {
          const meJson = await meRes.json()
          if (meJson?.data?.user?.isInternal) {
            targetUrl = callbackUrl.startsWith("/") && !callbackUrl.startsWith("//")
              ? callbackUrl
              : "/dashboard"
          }
        }
      } catch {
        targetUrl = "/"
      }

      succeeded = true
      startNavigationProgress(targetUrl)
      router.push(targetUrl)
      router.refresh()
    } catch (err: unknown) {
      const errorMsg =
        err instanceof Error
          ? err.message
          : "Gagal terhubung ke server autentikasi. Silakan periksa koneksi internet Anda."
      setPesanError(errorMsg)
    } finally {
      if (!succeeded) {
        setPending(false)
      }
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <FieldGroup className="gap-4">
        {pesanError && (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertDescription>{pesanError}</AlertDescription>
          </Alert>
        )}

        <Field data-invalid={!!errors.identifier}>
          <FieldLabel htmlFor="identifier">Email atau username</FieldLabel>
          <Input
            id="identifier"
            name="identifier"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="nama@tirtawening.co.id"
            aria-invalid={!!errors.identifier}
            disabled={pending}
          />
          {errors.identifier && <FieldError>{errors.identifier}</FieldError>}
        </Field>

        <Field data-invalid={!!errors.password}>
          <div className="flex items-center justify-between">
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <Link
              href="/forgot-password"
              className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Lupa password?
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={!!errors.password}
            disabled={pending}
          />
          {errors.password && <FieldError>{errors.password}</FieldError>}
        </Field>

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending && <Spinner className="size-4" />}
          {pending ? "Memeriksa…" : "Masuk"}
        </Button>
      </FieldGroup>
    </form>
  )
}
