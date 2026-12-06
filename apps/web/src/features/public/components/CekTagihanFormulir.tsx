"use client"

import * as React from "react"
import { Search, TriangleAlert, CheckCircle2, CreditCard, Sparkles } from "@/components/ui/hugeicons-compat"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { cekTagihan, ApiError, type HasilCekTagihan } from "../lib/api"
import { HasilTagihan } from "./hasil-tagihan/index"
import { TombolUtama } from "./TombolUtama"
import { cn } from "@/lib/utils"

export function CekTagihanForm({ nomorAwal }: { nomorAwal?: string }) {
  const [nomorLangganan, setNomorLangganan] = React.useState(nomorAwal ?? "")
  const [pending, setPending] = React.useState(false)
  const [pesanError, setPesanError] = React.useState<string | null>(null)
  const [hasil, setHasil] = React.useState<HasilCekTagihan | null>(null)

  const isLengkap = nomorLangganan.length === 11

  const cari = React.useCallback(async (targetNomor: string) => {
    const nomor = targetNomor.trim()
    if (nomor.length !== 11) {
      setPesanError("Nomor langganan harus 11 digit.")
      return
    }

    setPesanError(null)
    setHasil(null)
    setPending(true)
    try {
      setHasil(await cekTagihan({ nomorLangganan: nomor }))
    } catch (err) {
      setPesanError(
        err instanceof ApiError ? err.message : "Terjadi kesalahan. Coba lagi."
      )
    } finally {
      setPending(false)
    }
  }, [])

  React.useEffect(() => {
    if (nomorAwal && nomorAwal.trim().length === 11) {
      React.startTransition(() => {
        void cari(nomorAwal.trim())
      })
    }
  }, [nomorAwal, cari])

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <div className="overflow-hidden rounded-2xl border border-border/85 bg-card text-card-foreground shadow-2xs">
        <div className="flex flex-row items-center justify-between gap-2 border-b border-border/80 bg-muted/30 px-3.5 py-2.5 sm:px-6 sm:py-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="size-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <h2 className="text-xs sm:text-sm font-bold text-foreground tracking-tight truncate">
              Cek Tagihan Rekening Air
            </h2>
          </div>
          <span className="inline-flex shrink-0 items-center rounded-full border border-border/80 bg-card px-2 py-0.5 font-mono text-[10px] sm:text-xs font-semibold text-muted-foreground">
            24 Jam
          </span>
        </div>

        <div className="p-3.5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="nomorLangganan"
              className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold tracking-wide text-foreground"
            >
              <CreditCard className="size-3.5 sm:size-4 text-blue-600 dark:text-sky-400 shrink-0" />
              <span>Nomor Langganan</span>
            </label>
            <span
              className={cn(
                "font-mono text-[10.5px] sm:text-xs transition-colors shrink-0",
                isLengkap
                  ? "font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1"
                  : "text-muted-foreground"
              )}
            >
              {isLengkap ? (
                <>
                  <CheckCircle2 className="size-3.5 text-emerald-500" /> 11 / 11 Siap
                </>
              ) : (
                `${nomorLangganan.length} / 11 Digit`
              )}
            </span>
          </div>

          <div className="mt-2 flex items-center gap-1.5 sm:gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Input
                id="nomorLangganan"
                value={nomorLangganan}
                onChange={(e) =>
                  setNomorLangganan(e.target.value.replace(/\D/g, "").slice(0, 11))
                }
                onKeyDown={(e) => e.key === "Enter" && cari(nomorLangganan)}
                inputMode="numeric"
                autoComplete="off"
                placeholder="00401700010"
                maxLength={11}
                disabled={pending}
                size="lg"
                className="w-full h-11 font-mono text-base tracking-wider rounded-xl border-border focus-visible:ring-blue-500/20 focus-visible:border-blue-600 pr-8"
              />
              {nomorLangganan.length > 0 && !pending && (
                <button
                  type="button"
                  onClick={() => setNomorLangganan("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
                  title="Hapus"
                >
                  ✕
                </button>
              )}
            </div>
            <TombolUtama
              onClick={() => void cari(nomorLangganan)}
              disabled={pending || !isLengkap}
              size="lg"
              className="android-pressable shrink-0 h-11 px-3.5 sm:px-6 rounded-xl text-xs sm:text-sm font-semibold shadow-sm transition-all"
            >
              {pending ? <Spinner className="size-4" /> : <Search className="size-4" />}
              <span className="sm:hidden">{pending ? "…" : "Cek"}</span>
              <span className="hidden sm:inline">{pending ? "Mencari Data…" : "Cek Tagihan"}</span>
            </TombolUtama>
          </div>

          {/* Demo Helper Pill */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 text-xs text-muted-foreground">
            <p className="text-[11px] sm:text-xs">Tertera pada kwitansi pembayaran Anda.</p>
            <button
              type="button"
              onClick={() => setNomorLangganan("00401700010")}
              className="android-pressable inline-flex items-center gap-1 rounded-md border border-border bg-muted/60 px-2 py-0.5 font-mono text-[10px] sm:text-[11px] text-blue-600 dark:text-sky-400 hover:bg-muted transition-colors cursor-pointer"
            >
              <Sparkles className="size-2.5 sm:size-3 text-amber-500" />
              Contoh: 00401700010
            </button>
          </div>

          {pesanError && (
            <Alert variant="destructive" className="mt-3.5 rounded-xl">
              <TriangleAlert />
              <AlertDescription>{pesanError}</AlertDescription>
            </Alert>
          )}
        </div>
      </div>

      {hasil && (
        <div className="rounded-2xl sm:rounded-3xl border border-border/85 bg-card text-card-foreground shadow-2xs sm:shadow-[0_8px_30px_rgb(0,0,0,0.04)] overflow-hidden">
          <HasilTagihan hasil={hasil} />
        </div>
      )}
    </div>
  )
}
