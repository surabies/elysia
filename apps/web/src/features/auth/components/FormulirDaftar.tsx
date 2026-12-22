"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { signUp } from "@/lib/auth-client"
import { startNavigationProgress } from "@/components/layout/NavigationProgress"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { TriangleAlert } from "lucide-react"
import { registerSchema, PANJANG_PASSWORD_MIN } from "../lib/auth-schema"

export function DaftarForm({ callbackUrl }: { callbackUrl: string }) {
  const router = useRouter()
  const [pending, setPending] = React.useState(false)
  const [pesanError, setPesanError] = React.useState<string | null>(null)
  const [errors, setErrors] = React.useState<Record<string, string>>({})

  async function onSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    setPesanError(null)
    setErrors({})

    const fd = new FormData(e.currentTarget)
    const parsed = registerSchema.safeParse({
      nolg: fd.get("nolg"),
      name: fd.get("name"),
      noTelp: fd.get("noTelp"),
      email: fd.get("email"),
      password: fd.get("password"),
      konfirmasi: fd.get("konfirmasi"),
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
    const hasil = await signUp.email({
      nolg: parsed.data.nolg,
      name: parsed.data.name,
      noTelp: parsed.data.noTelp,
      email: parsed.data.email,
      password: parsed.data.password,
      callbackURL: "/email-terverifikasi",
    })

    if (hasil?.error) {
      setPending(false)
      setPesanError(hasil.error.message || "Pendaftaran gagal. Coba lagi.")
      return
    }

    // Pelanggan selalu diarahkan ke beranda publik setelah mendaftar.
    toast.success("Pendaftaran berhasil", {
      description: `Kami telah mengirim tautan verifikasi ke ${parsed.data.email}. Periksa kotak masuk atau folder Spam.`,
      duration: 8000,
    })
    startNavigationProgress("/")
    router.push("/")
    router.refresh()
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <FieldGroup className="gap-4">
        {pesanError && (
          <Alert variant="destructive">
            <TriangleAlert className="size-4" />
            <AlertDescription>{pesanError}</AlertDescription>
          </Alert>
        )}

        <Field data-invalid={!!errors.nolg}>
          <FieldLabel htmlFor="nolg">Nomor Pelanggan (NOLG)</FieldLabel>
          <Input
            id="nolg"
            name="nolg"
            autoComplete="off"
            spellCheck={false}
            placeholder="Contoh: 00703600750"
            aria-invalid={!!errors.nolg}
            disabled={pending}
          />
          {errors.nolg ? (
            <FieldError>{errors.nolg}</FieldError>
          ) : (
            <FieldDescription>
              Wajib menggunakan Nomor Pelanggan PERUMDA Tirtawening yang terdaftar.
            </FieldDescription>
          )}
        </Field>

        <Field data-invalid={!!errors.name}>
          <FieldLabel htmlFor="name">Nama lengkap</FieldLabel>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            placeholder="Ahmad Subagja"
            aria-invalid={!!errors.name}
            disabled={pending}
          />
          {errors.name && <FieldError>{errors.name}</FieldError>}
        </Field>

        <Field data-invalid={!!errors.noTelp}>
          <FieldLabel htmlFor="noTelp">Nomor HP aktif</FieldLabel>
          <Input
            id="noTelp"
            name="noTelp"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="081234567890"
            aria-invalid={!!errors.noTelp}
            disabled={pending}
          />
          {errors.noTelp ? (
            <FieldError>{errors.noTelp}</FieldError>
          ) : (
            <FieldDescription>
              Nomor ini ditautkan ke NOLG akun untuk Cek Tagihan dan pengaduan.
            </FieldDescription>
          )}
        </Field>

        <Field data-invalid={!!errors.email}>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="nama@email.com"
            aria-invalid={!!errors.email}
            disabled={pending}
          />
          {errors.email && <FieldError>{errors.email}</FieldError>}
        </Field>

        <Field data-invalid={!!errors.password}>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            disabled={pending}
          />
          {errors.password ? (
            <FieldError>{errors.password}</FieldError>
          ) : (
            <FieldDescription>
              Minimal {PANJANG_PASSWORD_MIN} karakter.
            </FieldDescription>
          )}
        </Field>

        <Field data-invalid={!!errors.konfirmasi}>
          <FieldLabel htmlFor="konfirmasi">Konfirmasi password</FieldLabel>
          <Input
            id="konfirmasi"
            name="konfirmasi"
            type="password"
            autoComplete="new-password"
            aria-invalid={!!errors.konfirmasi}
            disabled={pending}
          />
          {errors.konfirmasi && <FieldError>{errors.konfirmasi}</FieldError>}
        </Field>

        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending && <Spinner className="size-4" />}
          {pending ? "Mendaftar…" : "Daftar akun"}
        </Button>

        <p className="text-center text-xs text-muted-foreground">
          Sudah punya akun?{" "}
          <Link
            href={`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`}
            className="underline underline-offset-4 hover:text-foreground"
          >
            Masuk
          </Link>
        </p>
      </FieldGroup>
    </form>
  )
}
