"use client"

import * as React from "react"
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
  const [empatDigitKontak, setEmpatDigitKontak] = React.useState("")
  const [pending, setPending] = React.useState(false)
  const [pesanError, setPesanError] = React.useState<string | null>(null)
  const [hasil, setHasil] = React.useState<HasilCekTagihan | null>(null)
  const pencarianTerbaru = React.useRef(0)

  const cari = React.useCallback(async (
    targetNomor: string,
    kodeKontak = empatDigitKontak,
  ) => {
    const nomor = targetNomor.replace(/\D/g, "").slice(0, 11)
    if (nomor.length !== 11) {
      setPesanError("Nomor langganan harus 11 digit.")
      return
    }
    if (kodeKontak.length !== 4) {
      setPesanError("Masukkan 4 digit terakhir nomor HP yang terdaftar.")
      return
    }

    const id = ++pencarianTerbaru.current
    setPesanError(null)
    setHasil(null)
    setPending(true)
    try {
      const respons = await cekTagihan({
        nomorLangganan: nomor,
        empatDigitKontak: kodeKontak,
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
  }, [empatDigitKontak])

  React.useEffect(() => {
    const bersih = (nomorAwal ?? "").replace(/\D/g, "")
    if (bersih.length === 11) setNomorLangganan(bersih)
  }, [nomorAwal, cari])

  function onNomorChange(digitBaru: string) {
    const digits = digitBaru.replace(/\D/g, "").slice(0, 11)
    setNomorLangganan(digits)
    if (digits.length === 11 && empatDigitKontak.length === 4) {
      void cari(digits, empatDigitKontak)
    } else {
      pencarianTerbaru.current++
      setHasil(null)
      setPesanError(null)
      setPending(false)
      setEmpatDigitKontak("")
    }
  }

  function onEmpatDigitKontakChange(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 4)
    setEmpatDigitKontak(digits)
    if (digits.length === 4 && nomorLangganan.length === 11) {
      void cari(nomorLangganan, digits)
    } else {
      pencarianTerbaru.current++
      setHasil(null)
      setPesanError(null)
      setPending(false)
    }
  }

  function reset() {
    pencarianTerbaru.current++
    setNomorLangganan("")
    setEmpatDigitKontak("")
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
            <Label htmlFor="verifikasi-kontak-tagihan">
              4 digit terakhir nomor HP terdaftar
            </Label>
            <Input
              id="verifikasi-kontak-tagihan"
              value={empatDigitKontak}
              onChange={(event) => onEmpatDigitKontakChange(event.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={4}
              disabled={pending}
              placeholder="••••"
              className="h-11 max-w-40 rounded-xl font-mono tracking-[0.3em]"
            />
          </div>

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
