"use client"

import * as React from "react"
import {
  CheckCircle2,
  Hash,
  History,
  Loader2,
  Search,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import {
  ambilSambunganTersimpan,
  hapusSambunganPerangkat,
  langgananPerubahanPerangkat,
  type SambunganTersimpan,
} from "../lib/perangkat-pelanggan"

export function InputNomorLangganan({
  id,
  nomor,
  onNomorChange,
  onCari,
  pending,
  tampilkanTersimpan = false,
}: {
  id: string
  nomor: string
  onNomorChange: (digitBaru: string) => void
  onCari: (nomor: string) => void
  pending: boolean
  tampilkanTersimpan?: boolean
}) {
  const isLengkap = nomor.length === 11
  const [tersimpan, setTersimpan] = React.useState<SambunganTersimpan[]>([])

  React.useEffect(() => {
    if (!tampilkanTersimpan) return
    const sinkron = () => setTersimpan(ambilSambunganTersimpan())
    sinkron()
    return langgananPerubahanPerangkat(sinkron)
  }, [tampilkanTersimpan])

  const persentase = Math.min(100, Math.round((nomor.length / 11) * 100))

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <Label
          htmlFor={id}
          className="text-xs font-semibold tracking-tight text-foreground sm:text-sm"
        >
          Nomor Langganan
        </Label>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold transition-all sm:text-[11px]",
            isLengkap
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-400/12 dark:text-emerald-300"
              : nomor.length > 0
                ? "border-[#0070f3]/25 bg-[#0070f3]/8 text-[#0070f3] dark:border-sky-400/25 dark:bg-sky-400/10 dark:text-sky-300"
                : "border-border/75 bg-muted/50 text-muted-foreground"
          )}
        >
          {isLengkap ? (
            <>
              <CheckCircle2 className="size-3 text-emerald-500 dark:text-emerald-400" />
              <span>11 / 11 Siap</span>
            </>
          ) : (
            <span>{nomor.length} / 11 Digit</span>
          )}
        </span>
      </div>

      {/* Fintech Input Shell */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground/80"
            >
              <Hash className="size-4" />
            </span>
            <Input
              id={id}
              value={nomor}
              onChange={(e) =>
                onNomorChange(e.target.value.replace(/\D/g, "").slice(0, 11))
              }
              onKeyDown={(e) =>
                e.key === "Enter" && isLengkap && onCari(nomor)
              }
              inputMode="numeric"
              autoComplete="off"
              placeholder="00401700010"
              maxLength={11}
              disabled={pending}
              size="lg"
              className="h-12 w-full rounded-2xl border-border/85 bg-background/80 pr-9 pl-9 font-mono text-[16px] font-semibold tracking-[0.11em] tabular-nums shadow-2xs focus-visible:border-[#0070f3] focus-visible:ring-[#0070f3]/20 dark:bg-zinc-900/60"
            />
            {nomor.length > 0 && !pending && (
              <button
                type="button"
                onClick={() => onNomorChange("")}
                className="android-pressable absolute top-1/2 right-2.5 flex size-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-muted/85 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                title="Hapus nomor"
                aria-label="Hapus nomor"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <Button
            type="button"
            size="lg"
            className="android-pressable h-12 shrink-0 rounded-2xl px-4 text-xs font-semibold shadow-xs transition-all sm:px-5 sm:text-sm"
            onClick={() => onCari(nomor)}
            disabled={!isLengkap || pending}
            aria-label="Cari nomor pelanggan"
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Search className="size-4" />
            )}
            <span className="ml-1.5">{pending ? "Mencari" : "Cari"}</span>
          </Button>
        </div>

        {/* Micro 11-Digit Progress Bar */}
        <div
          aria-hidden="true"
          className="h-1 w-full overflow-hidden rounded-full bg-muted/80"
        >
          <div
            className={cn(
              "h-full rounded-full transition-all duration-200 ease-out",
              isLengkap
                ? "bg-emerald-500"
                : "bg-[#0070f3] dark:bg-sky-400"
            )}
            style={{ width: `${persentase}%` }}
          />
        </div>
      </div>

      {/* Quick-Tap Saved Connections (Native App Feel) atau Contoh Nomor */}
      {tampilkanTersimpan && tersimpan.length > 0 ? (
        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-medium">
              <History className="size-3 text-[#0070f3] dark:text-sky-400" />
              <span>Sambungan Tersimpan di Perangkat</span>
            </span>
            <span className="text-[10px]">Ketuk untuk pilih</span>
          </div>
          <div className="no-scrollbar -mx-0.5 flex items-center gap-1.5 overflow-x-auto px-0.5 pb-0.5">
            {tersimpan.map((item) => (
              <div
                key={item.nomorLangganan}
                className="inline-flex shrink-0 items-center rounded-xl border border-border/80 bg-muted/45 p-0.5 transition-colors hover:border-[#0070f3]/40 hover:bg-muted/80 dark:bg-zinc-900/70"
              >
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => onNomorChange(item.nomorLangganan)}
                  className="android-pressable flex max-w-[210px] cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 text-left"
                >
                  <span className="truncate text-[11px] font-semibold text-foreground">
                    {item.nama}
                  </span>
                  <span className="text-muted-foreground/50">·</span>
                  <span className="shrink-0 font-mono text-[10.5px] text-muted-foreground">
                    {item.nomorLangganan}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => hapusSambunganPerangkat(item.nomorLangganan)}
                  aria-label={`Hapus riwayat ${item.nama}`}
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
            {pending
              ? "Memverifikasi data sambungan pelanggan…"
              : "Masukkan 11 digit nomor pada struk rekening air."}
          </p>
          <button
            type="button"
            onClick={() => onNomorChange("00401700010")}
            className="android-pressable inline-flex cursor-pointer items-center rounded-lg border border-border/80 bg-muted/50 px-2.5 py-1 font-mono text-[10.5px] font-medium text-foreground/85 transition-colors hover:bg-muted hover:text-foreground sm:text-[11px]"
          >
            Contoh: 00401700010
          </button>
        </div>
      )}
    </div>
  )
}

export const MasukanNomorLangganan = InputNomorLangganan
