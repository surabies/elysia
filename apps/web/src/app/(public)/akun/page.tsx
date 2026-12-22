import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { auth } from "@/lib/auth/index"
import { FormKontakAkun } from "@/features/auth/components/FormKontakAkun"

export const metadata: Metadata = {
  title: "Kontak Akun",
  description: "Kelola nomor HP yang terhubung dengan akun pelanggan.",
}

export default async function AkunPage() {
  const session = await auth()
  if (!session?.user) {
    redirect("/login?callbackUrl=%2Fakun")
  }

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 sm:px-6">
      <Card>
        <CardHeader>
          <CardTitle>Kontak akun pelanggan</CardTitle>
          <CardDescription>
            Nomor HP akun digunakan untuk memverifikasi Cek Tagihan bersama NOLG.
            Pastikan email akun juga sudah diverifikasi.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FormKontakAkun
            initialNoTelp={session.user.noTelp ?? ""}
            nolg={session.user.nolg}
          />
        </CardContent>
      </Card>
    </main>
  )
}
