"use client"

import * as React from "react"
import {
  AlertCircle,
  History,
  Loader2,
  RefreshCw,
  Search,
  Ticket,
  X,
} from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { lacakTiket, ApiError, type StatusTiket } from "../lib/api"
import { LABEL_JENIS_PENGADUAN } from "../lib/format"
import {
  ambilTiketTersimpan,
  hapusTiketPerangkat,
  langgananPerubahanPerangkat,
  simpanTiketPerangkat,
  type TiketTersimpan,
} from "../lib/perangkat-pelanggan"
import { KartuTiket } from "./pelacakan/KartuTiket"

export function LacakTiketForm({ nomorAwal }: { nomorAwal?: string } = {}) {
  const [pending, setPending] = React.useState(false)
  const [pesanError, setPesanError] = React.useState<string | null>(null)
  const [tiket, setTiket] = React.useState<StatusTiket | null>(null)
  const [nomor, setNomor] = React.useState(nomorAwal ?? "")
  const [tersimpan, setTersimpan] = React.useState<TiketTersimpan[]>([])

  React.useEffect(() => {
    const sinkron = () => {
      React.startTransition(() => {
        setTersimpan(ambilTiketTersimpan())
      })
    }
    sinkron()
    return langgananPerubahanPerangkat(sinkron)
  }, [])

  async function ambil(nomorTiket: string) {
    const bersih = nomorTiket.trim().toUpperCase()
    if (!bersih) return
    setPesanError(null)
    setPending(true)
    try {
      const data = await lacakTiket(bersih)
      setTiket(data)
      simpanTiketPerangkat({
        nomorTiket: data.nomorTiket,
        labelJenis: LABEL_JENIS_PENGADUAN[data.jenis] ?? data.jenis,
      })
    } catch (err) {
      setTiket(null)
      setPesanError(
        err instanceof ApiError && err.status === 404
          ? "Nomor tiket tidak ditemukan. Periksa kembali kode yang Anda terima saat melapor."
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

  function resetPencarian() {
    setTiket(null)
    setNomor("")
    setPesanError(null)
  }

  if (tiket) {
    return (
      <div className="space-y-3.5">
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-border/80 bg-muted/35 px-3.5 py-2.5 dark:border-white/10 dark:bg-zinc-900/60">
          <div className="flex min-w-0 items-center gap-2">
            <Ticket className="size-4 shrink-0 text-[#0070f3] dark:text-sky-400" />
            <code className="truncate font-mono text-xs font-bold tracking-wider text-foreground sm:text-sm">
              {tiket.nomorTiket}
            </code>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={pending}
              onClick={() => void ambil(tiket.nomorTiket)}
              aria-label="Perbarui status tiket"
              className="android-pressable inline-flex size-8 cursor-pointer items-center justify-center rounded-xl border border-border/85 bg-card text-muted-foreground shadow-2xs transition-colors hover:bg-muted hover:text-foreground dark:bg-zinc-800"
            >
              <RefreshCw className={`size-3.5 ${pending ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={resetPencarian}
              className="android-pressable inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl border border-border/85 bg-card px-2.5 text-[11px] font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted dark:bg-zinc-800"
            >
              <span>Tiket Lain</span>
            </button>
          </div>
        </div>

        <KartuTiket tiket={tiket} onPerbarui={() => void ambil(tiket.nomorTiket)} />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} noValidate className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <Label
            htmlFor="nomorTiket"
            className="text-xs font-semibold tracking-tight text-foreground sm:text-sm"
          >
            Nomor Tiket Pengaduan
          </Label>
          <span className="rounded-full border border-border/75 bg-muted/50 px-2 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground sm:text-[11px]">
            Kode Lacak
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground/80"
            >
              <Ticket className="size-4" />
            </span>
            <Input
              id="nomorTiket"
              name="nomorTiket"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="BP012611190001"
              maxLength={18}
              value={nomor}
              onChange={(e) => setNomor(e.target.value.toUpperCase())}
              disabled={pending}
              required
              size="lg"
              className="h-12 w-full rounded-2xl border-border/85 bg-background/80 pr-9 pl-9 font-mono text-[15px] font-semibold tracking-wider uppercase shadow-2xs focus-visible:border-[#0070f3] focus-visible:ring-[#0070f3]/20 dark:bg-zinc-900/60"
            />
            {nomor.length > 0 && !pending && (
              <button
                type="button"
                onClick={() => setNomor("")}
                className="android-pressable absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-muted/85 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                title="Hapus"
                aria-label="Hapus kode tiket"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            className="android-pressable h-12 shrink-0 rounded-2xl px-4 text-xs font-semibold shadow-xs transition-all sm:px-5 sm:text-sm"
            disabled={pending || !nomor.trim()}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Search className="size-4" />
            )}
            <span className="ml-1.5">{pending ? "Melacak" : "Lacak"}</span>
          </Button>
        </div>

        {/* Tiket Tersimpan di Perangkat (1-Ketuk) atau Contoh Tiket */}
        {tersimpan.length > 0 ? (
          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1 font-medium">
                <History className="size-3 text-[#0070f3] dark:text-sky-400" />
                <span>Tiket Tersimpan di Perangkat</span>
              </span>
              <span className="text-[10px]">Ketuk untuk lacak</span>
            </div>
            <div className="no-scrollbar -mx-0.5 flex items-center gap-1.5 overflow-x-auto px-0.5 pb-0.5">
              {tersimpan.map((item) => (
                <div
                  key={item.nomorTiket}
                  className="inline-flex shrink-0 items-center rounded-xl border border-border/80 bg-muted/45 p-0.5 transition-colors hover:border-[#0070f3]/40 hover:bg-muted/80 dark:bg-zinc-900/70"
                >
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      setNomor(item.nomorTiket)
                      void ambil(item.nomorTiket)
                    }}
                    className="android-pressable flex max-w-[230px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-left"
                  >
                    <span className="font-mono text-[11px] font-bold text-foreground">
                      {item.nomorTiket}
                    </span>
                    {item.labelJenis ? (
                      <>
                        <span className="text-muted-foreground/50">·</span>
                        <span className="truncate text-[10.5px] text-muted-foreground">
                          {item.labelJenis}
                        </span>
                      </>
                    ) : null}
                  </button>
                  <button
                    type="button"
                    onClick={() => hapusTiketPerangkat(item.nomorTiket)}
                    aria-label={`Hapus tiket ${item.nomorTiket}`}
                    className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-background/80 hover:text-foreground"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs text-muted-foreground">
            <p className="text-[11px] sm:text-xs">
              Masukkan kode tiket yang terbit saat mengirim pengaduan.
            </p>
            <button
              type="button"
              onClick={() => setNomor("BP012611190001")}
              className="android-pressable inline-flex cursor-pointer items-center rounded-lg border border-border/80 bg-muted/50 px-2.5 py-1 font-mono text-[10.5px] font-medium text-foreground/85 transition-colors hover:bg-muted hover:text-foreground sm:text-[11px]"
            >
              Contoh: BP012611190001
            </button>
          </div>
        )}
      </form>

      {pesanError && (
        <Alert variant="destructive" className="rounded-2xl">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="text-xs font-medium">
            {pesanError}
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
