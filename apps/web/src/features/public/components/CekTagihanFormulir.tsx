"use client"

import * as React from "react"
import Link from "next/link"
import { AlertCircle, ReceiptText, ShieldCheck } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cekTagihan, ApiError, type HasilCekTagihan } from "../lib/api"
import { simpanSambunganPerangkat } from "../lib/perangkat-pelanggan"
import { InputNomorLangganan } from "./MasukanNomorLangganan"
import { HasilTagihan } from "./hasil-tagihan/index"

export function CekTagihanForm({ nomorAwal }: { nomorAwal?: string }) {
  const [nomorLangganan, setNomorLangganan] = React.useState(nomorAwal ?? "")
  const [nomorTeleponTerdaftar, setNomorTeleponTerdaftar] = React.useState("")
  const [pending, setPending] = React.useState(false)
  const [pesanError, setPesanError] = React.useState<string | null>(null)
  const [hasil, setHasil] = React.useState<HasilCekTagihan | null>(null)
  const pencarianTerbaru = React.useRef(0)

  const cari = React.useCallback(
    async (
      targetNomor: string,
      nomorTelepon = nomorTeleponTerdaftar,
    ) => {
      const nomor = targetNomor.replace(/\D/g, "").slice(0, 11)
      if (nomor.length !== 11) {
        setPesanError("Nomor langganan harus 11 digit.")
        return
      }
      if (nomorTelepon.replace(/\D/g, "").length < 8) {
        setPesanError("Masukkan nomor HP yang didaftarkan pada akun.")
        return
      }

      const id = ++pencarianTerbaru.current
      setPesanError(null)
      setHasil(null)
      setPending(true)
      try {
        const respons = await cekTagihan({
          nomorLangganan: nomor,
          nomorTeleponTerdaftar: nomorTelepon,
        })
        if (id === pencarianTerbaru.current) {
          setHasil(respons)
          simpanSambunganPerangkat({
            nomorLangganan: respons.pelanggan.nomorLangganan,
            nama: respons.pelanggan.nama,
            alamat: respons.pelanggan.alamat,
            kategoriTarif: respons.pelanggan.tarifGolongan?.kategori,
          })
        }
      } catch (err) {
        if (id === pencarianTerbaru.current) {
          setPesanError(
            err instanceof ApiError ? err.message : "Terjadi kesalahan. Coba lagi."
          )
        }
      } finally {
        if (id === pencarianTerbaru.current) setPending(false)
      }
    },
    [nomorTeleponTerdaftar],
  )

  React.useEffect(() => {
    const bersih = (nomorAwal ?? "").replace(/\D/g, "")
    if (bersih.length === 11) setNomorLangganan(bersih)
  }, [nomorAwal])

  function onNomorChange(digitBaru: string) {
    const digits = digitBaru.replace(/\D/g, "").slice(0, 11)
    setNomorLangganan(digits)
    pencarianTerbaru.current++
    setHasil(null)
    setPesanError(null)
    setPending(false)
  }

  function onNomorTeleponChange(value: string) {
    setNomorTeleponTerdaftar(value)
    pencarianTerbaru.current++
    setHasil(null)
    setPesanError(null)
    setPending(false)
  }

  function reset() {
    pencarianTerbaru.current++
    setNomorLangganan("")
    setNomorTeleponTerdaftar("")
    setHasil(null)
    setPesanError(null)
    setPending(false)
  }

  return (
    <div className="overflow-hidden rounded-[24px] border border-border/85 bg-card text-card-foreground shadow-[0_14px_34px_-12px_rgba(0,0,0,0.09)] ring-1 ring-black/[0.02] sm:rounded-3xl dark:border-white/10 dark:bg-[#111215] dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.7)] dark:ring-white/[0.04]">
      {hasil ? (
        <HasilTagihan hasil={hasil} onReset={reset} />
      ) : (
        <div className="space-y-4 p-4 sm:p-6">
          {/* Status Strip Ringkas */}
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-border/75 bg-muted/45 px-3.5 py-2.5 text-[11px] dark:border-white/8 dark:bg-zinc-900/70">
            <span className="inline-flex min-w-0 items-center gap-2 font-medium text-foreground">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-[#0070f3]/12 text-[#0070f3] dark:bg-sky-400/15 dark:text-sky-400">
                <ReceiptText className="size-3.5" />
              </span>
              <span className="truncate font-semibold">
                Informasi Rekening &amp; Pemakaian
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/12 dark:text-emerald-300">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              <span>24 Jam</span>
            </span>
          </div>

          <InputNomorLangganan
            id="nomorLangganan"
            nomor={nomorLangganan}
            onNomorChange={onNomorChange}
            onCari={cari}
            pending={pending}
            tampilkanTersimpan
          />
          <div className="space-y-1.5">
            <Label htmlFor="telepon-terdaftar-tagihan">
              Nomor HP yang terdaftar di akun
            </Label>
            <Input
              id="telepon-terdaftar-tagihan"
              value={nomorTeleponTerdaftar}
              onChange={(event) => onNomorTeleponChange(event.target.value)}
              inputMode="tel"
              autoComplete="tel"
              maxLength={20}
              disabled={pending}
              placeholder="08xxxxxxxxxx"
              className="h-11 rounded-xl font-mono"
            />
          </div>
          <p className="text-[11px] text-muted-foreground">
            Masukkan nomor yang didaftarkan bersama NOLG, bukan nomor dari data
            pelanggan lama.{" "}
            <Link href="/daftar" className="font-medium text-primary underline">
              Daftar akun
            </Link>
            {" · "}
            <Link href="/akun" className="font-medium text-primary underline">
              Perbarui nomor akun
            </Link>
          </p>
          <p className="text-[11px] text-muted-foreground">
            Cek Tagihan tersedia setelah akun dibuat dan emailnya diverifikasi.
          </p>

          {pesanError && (
            <Alert variant="destructive" className="rounded-2xl">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-xs font-medium">
                {pesanError}
              </AlertDescription>
            </Alert>
          )}

          <p className="flex items-center justify-center gap-1.5 pt-1 text-center text-[11px] text-muted-foreground">
            <ShieldCheck className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>
              Data terhubung langsung dengan sistem penagihan resmi Tirtawening
            </span>
          </p>
        </div>
      )}
    </div>
  )
}
