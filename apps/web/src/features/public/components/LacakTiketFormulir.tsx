"use client"

import * as React from "react"
import { Search, TriangleAlert, Ticket, Sparkles } from "@/components/ui/hugeicons-compat"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Input } from "@/components/ui/input"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { lacakTiket, ApiError, type StatusTiket } from "../lib/api"
import { KartuTiket } from "./pelacakan/KartuTiket"
import { TombolUtama } from "./TombolUtama"

export function LacakTiketForm({ nomorAwal }: { nomorAwal?: string } = {}) {
  const [pending, setPending] = React.useState(false)
  const [pesanError, setPesanError] = React.useState<string | null>(null)
  const [tiket, setTiket] = React.useState<StatusTiket | null>(null)
  const [nomor, setNomor] = React.useState(nomorAwal ?? "")

  async function ambil(nomorTiket: string) {
    setPesanError(null)
    setPending(true)
    try {
      setTiket(await lacakTiket(nomorTiket))
    } catch (err) {
      setTiket(null)
      setPesanError(
        err instanceof ApiError && err.status === 404
          ? "Nomor tiket tidak ditemukan. Periksa kembali nomor yang Anda terima saat melapor."
          : err instanceof ApiError
            ? err.message
            : "Terjadi kesalahan. Coba lagi."
      )
    } finally {
      setPending(false)
    }
  }

  const cariNomorAwal = React.useEffectEvent(() => {
    if (nomorAwal?.trim()) void ambil(nomorAwal.trim())
  })

  React.useEffect(() => {
    React.startTransition(cariNomorAwal)
  }, [])

  async function onSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    const input = nomor.trim()
    if (input) await ambil(input)
  }

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup className="gap-2.5 sm:gap-3">
          <Field>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel
                htmlFor="nomorTiket"
                className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-foreground uppercase truncate"
              >
                <Ticket className="size-3.5 text-blue-600 dark:text-sky-400 shrink-0" />
                <span className="truncate">Nomor Tiket Pengaduan</span>
              </FieldLabel>
              <span className="font-mono text-[10px] sm:text-[11px] text-muted-foreground shrink-0">
                14 Karakter
              </span>
            </div>

            <div className="mt-1.5 flex items-center gap-1.5 sm:gap-2.5">
              <div className="relative flex-1 min-w-0">
                <Input
                  id="nomorTiket"
                  name="nomorTiket"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  placeholder="BP012611190001"
                  maxLength={14}
                  value={nomor}
                  onChange={(e) => setNomor(e.target.value.toUpperCase())}
                  disabled={pending}
                  required
                  size="lg"
                  className="h-11 font-mono text-base tracking-wider uppercase rounded-xl border-border focus-visible:ring-blue-500/20 focus-visible:border-blue-600 pr-8"
                />
                {nomor.length > 0 && !pending && (
                  <button
                    type="button"
                    onClick={() => setNomor("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
                    title="Hapus"
                  >
                    ✕
                  </button>
                )}
              </div>
              <TombolUtama
                type="submit"
                size="lg"
                className="android-pressable shrink-0 h-11 px-3.5 sm:px-6 rounded-xl text-xs sm:text-sm font-semibold shadow-sm transition-all"
                disabled={pending || !nomor.trim()}
              >
                {pending ? <Spinner className="size-4" /> : <Search className="size-4" />}
                <span className="sm:hidden">{pending ? "…" : "Lacak"}</span>
                <span className="hidden sm:inline">{pending ? "Melacak Tiket…" : "Lacak Tiket"}</span>
              </TombolUtama>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 text-xs text-muted-foreground">
              <FieldDescription className="text-[11px] sm:text-xs text-muted-foreground">
                Kunci pelacakan yang terbit saat melapor.
              </FieldDescription>
              <button
                type="button"
                onClick={() => setNomor("BP012611190001")}
                className="android-pressable inline-flex items-center gap-1 rounded-md border border-border bg-muted/60 px-2 py-0.5 font-mono text-[10px] sm:text-[11px] text-blue-600 dark:text-sky-400 hover:bg-muted transition-colors cursor-pointer"
              >
                <Sparkles className="size-2.5 sm:size-3 text-amber-500" />
                Contoh: BP012611190001
              </button>
            </div>
          </Field>

          {pesanError && (
            <Alert variant="destructive" className="rounded-xl">
              <TriangleAlert />
              <AlertDescription>{pesanError}</AlertDescription>
            </Alert>
          )}
        </FieldGroup>
      </form>

      {tiket && (
        <KartuTiket tiket={tiket} onPerbarui={() => ambil(tiket.nomorTiket)} />
      )}
    </div>
  )
}
