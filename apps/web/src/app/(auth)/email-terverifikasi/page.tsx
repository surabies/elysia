import type { Metadata } from "next"
import Link from "next/link"
import { CheckCircle2, MailCheck, XCircle } from "lucide-react"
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
  searchParams: Promise<{ error?: string; status?: string }>
}) {
  const { error, status } = await searchParams
  const gagal = Boolean(error)
  const menunggu = !gagal && status === "menunggu"
  const kedaluwarsa = error?.toUpperCase().includes("EXPIRED")

  return (
    <Card className="[--card-spacing:--spacing(6)]">
      <CardHeader>
        <AppLogo />
        <div className="mt-4 flex items-center gap-2">
          {gagal ? (
            <XCircle className="size-5 text-destructive" />
          ) : menunggu ? (
            <MailCheck className="size-5 text-blue-600" />
          ) : (
            <CheckCircle2 className="size-5 text-blue-600" />
          )}
          <CardTitle className="text-lg">
            {gagal
              ? "Verifikasi gagal"
              : menunggu
                ? "Periksa email Anda"
                : "Email berhasil diverifikasi"}
          </CardTitle>
        </div>
        <CardDescription>
          {gagal
            ? kedaluwarsa
              ? "Tautan verifikasi sudah kedaluwarsa (berlaku 60 menit). Silakan masuk, lalu minta tautan verifikasi baru."
              : "Tautan verifikasi tidak valid atau sudah pernah dipakai."
            : menunggu
              ? "Kami sudah mengirim tautan verifikasi ke email yang Anda daftarkan. Buka email tersebut dan tekan tautannya; periksa folder Spam/Junk jika belum terlihat. Setelah verifikasi, kembali ke Cek Tagihan. Email terverifikasi diperlukan sebelum tagihan dapat ditampilkan."
              : "Terima kasih. Alamat email Anda telah terkonfirmasi dan akun Anda siap digunakan."}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-2">
        {gagal ? (
          <Button asChild>
            <Link href="/login">Ke halaman masuk</Link>
          </Button>
        ) : menunggu ? (
          <>
            <Button asChild>
              <Link href="/cek-tagihan">Buka Cek Tagihan setelah verifikasi</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Kembali ke beranda</Link>
            </Button>
          </>
        ) : (
          <>
            <Button asChild>
              <Link href="/">Lanjutkan</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/login">Ke halaman masuk</Link>
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  )
}
