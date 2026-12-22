"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { perbaruiNomorHpAkun } from "../actions/update-no-telp"

export function FormKontakAkun({
  initialNoTelp,
  nolg,
}: {
  initialNoTelp: string
  nolg: string | null
}) {
  const router = useRouter()
  const [noTelp, setNoTelp] = React.useState(initialNoTelp)
  const [pending, setPending] = React.useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    try {
      const result = await perbaruiNomorHpAkun(noTelp)
      if (!result.success) {
        toast.error(result.message)
        return
      }
      toast.success(result.message)
      router.refresh()
    } catch (error) {
      console.error("[ACCOUNT_PHONE_UPDATE_ERROR]", error)
      toast.error("Nomor HP gagal diperbarui. Silakan coba lagi.")
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field>
        <FieldLabel htmlFor="akun-nolg">Nomor Pelanggan (NOLG)</FieldLabel>
        <Input
          id="akun-nolg"
          value={nolg ?? "Belum terhubung"}
          readOnly
          aria-readonly="true"
        />
        <FieldDescription>
          Nomor HP disimpan sebagai kontak akun dan tidak mengubah data master
          pelanggan.
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="akun-no-telp">Nomor HP aktif</FieldLabel>
        <Input
          id="akun-no-telp"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={noTelp}
          onChange={(event) => setNoTelp(event.target.value)}
          placeholder="081234567890"
          maxLength={30}
          disabled={pending}
          required
        />
        <FieldDescription>
          Gunakan nomor yang akan Anda masukkan saat Cek Tagihan dan yang dapat
          dihubungi untuk pengaduan.
        </FieldDescription>
      </Field>
      <Button type="submit" disabled={pending}>
        {pending && <Spinner className="size-4" />}
        Simpan nomor HP
      </Button>
    </form>
  )
}
