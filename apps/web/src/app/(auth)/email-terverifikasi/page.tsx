import type { Metadata } from "next"
import Link from "next/link"
import { CheckCircle2, XCircle } from "lucide-react"
import { AppLogo } from "@/components/LogoAplikasi"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export const metadata: Metadata = {
  title: "Verifikasi email",
  description: "Status verifikasi alamat email akun Anda",
}

export default async function EmailTerverifikasiPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const gagal = Boolean(error)
  const kedaluwarsa = error?.toUpperCase().includes("EXPIRED")

  return (
    <Card className="[--card-spacing:--spacing(6)]">
      <CardHeader>
        <AppLogo />
        <div className="mt-4 flex items-center gap-2">
          {gagal ? (
            <XCircle className="size-5 text-destructive" />
          ) : (
            <CheckCircle2 className="size-5 text-blue-600" />
          )}
          <CardTitle className="text-lg">
            {gagal ? "Verifikasi gagal" : "Email berhasil diverifikasi"}
          </CardTitle>
        </div>
        <CardDescription>
          {gagal
            ? kedaluwarsa
              ? "Tautan verifikasi sudah kedaluwarsa (berlaku 60 menit). Silakan masuk, lalu minta tautan verifikasi baru."
              : "Tautan verifikasi tidak valid atau sudah pernah dipakai."
            : "Terima kasih. Alamat email Anda telah terkonfirmasi dan akun Anda siap digunakan."}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-2">
        {gagal ? (
          <Button render={<Link href="/login" />} nativeButton={false}>
            Ke halaman masuk
          </Button>
        ) : (
          <>
            <Button render={<Link href="/" />} nativeButton={false}>
              Lanjutkan
            </Button>
            <Button
              variant="outline"
              render={<Link href="/login" />}
              nativeButton={false}
            >
              Ke halaman masuk
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  )
}
