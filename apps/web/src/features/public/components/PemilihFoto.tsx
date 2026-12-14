"use client"

import * as React from "react"
import {
  Camera,
  CheckCircle2,
  ImagePlus,
  Loader2,
  RefreshCw,
  X,
  ZoomIn,
} from "lucide-react"
import { AspectRatio } from "@/components/ui/aspect-ratio"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { FotoZoom, type RasioFoto } from "@/components/BingkaiFoto"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { compressImage } from "../lib/kompresi-gambar"

const MAKS_FOTO_ASLI_BYTE = 15 * 1024 * 1024

const RASIO_MAP = {
  "16/9": 16 / 9,
  "4/3": 4 / 3,
  "1/1": 1 / 1,
  "3/4": 3 / 4,
} as const

function formatUkuranKb(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function PemilihFoto({
  previewUrl,
  onPilih,
  onHapus,
  onError,
  label,
  deskripsi,
  disabled = false,
  rasio = "16/9",
  mode = "isi",
  compact = false,
  dualKamera = false,
}: {
  previewUrl: string | null
  onPilih: (file: File, previewUrl: string) => void
  onHapus: () => void
  onError: (pesan: string | null) => void
  label: string
  deskripsi?: string
  disabled?: boolean
  rasio?: RasioFoto
  mode?: "isi" | "utuh"
  compact?: boolean
  /** Mode Native App Viewfinder: pisahkan tombol Buka Kamera Belakang langsung vs Pilih Galeri */
  dualKamera?: boolean
}) {
  const galeriInputRef = React.useRef<HTMLInputElement>(null)
  const kameraInputRef = React.useRef<HTMLInputElement>(null)
  const [memproses, setMemproses] = React.useState(false)
  const [ukuranKompresi, setUkuranKompresi] = React.useState<number | null>(
    null
  )

  async function pilih(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    if (!file.type.startsWith("image/"))
      return onError("File harus berupa gambar (JPG, PNG, atau WEBP).")
    if (file.size > MAKS_FOTO_ASLI_BYTE)
      return onError("Ukuran foto maksimal 15 MB.")

    onError(null)
    setMemproses(true)
    try {
      const kompres = await compressImage(file)
      setUkuranKompresi(kompres.size)
      onPilih(kompres, URL.createObjectURL(kompres))
    } catch {
      onError("Gagal memproses foto. Coba foto lain.")
    } finally {
      setMemproses(false)
    }
  }

  const numericRatio = RASIO_MAP[rasio] || 16 / 9
  const infoUkuran = previewUrl ? formatUkuranKb(ukuranKompresi) : null

  return (
    <Field>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel>{label}</FieldLabel>
        {previewUrl ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="size-3" />
            <span>Teroptimasi{infoUkuran ? ` · ${infoUkuran}` : ""}</span>
          </span>
        ) : null}
      </div>

      {/* Input Galeri / File Umum */}
      <input
        ref={galeriInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={pilih}
        disabled={disabled || memproses}
      />

      {/* Input Kamera Belakang Langsung (Native Mobile Capture) */}
      {dualKamera ? (
        <input
          ref={kameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={pilih}
          disabled={disabled || memproses}
        />
      ) : null}

      {previewUrl ? (
        <div className="group relative w-full overflow-hidden rounded-2xl border border-border bg-neutral-950 shadow-md [isolation:isolate] [transform:translateZ(0)]">
          <Dialog>
            <DialogTrigger className="block w-full cursor-zoom-in text-left">
              <AspectRatio ratio={numericRatio} className="w-full bg-neutral-950">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt={label}
                  className={`size-full rounded-[inherit] transition-transform duration-300 group-hover:scale-102 ${
                    mode === "utuh" ? "object-contain" : "object-cover"
                  }`}
                />

                {/* Petunjuk Ketuk untuk Perbesar */}
                <div className="pointer-events-none absolute bottom-2.5 left-2.5 z-10 flex items-center gap-1.5 rounded-full border border-white/20 bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white shadow-xs backdrop-blur-md">
                  <ZoomIn className="size-3.5 text-sky-400" />
                  <span>Perbesar</span>
                </div>
              </AspectRatio>
            </DialogTrigger>

            <DialogContent className="max-w-[calc(100vw-1.5rem)] gap-0 overflow-hidden rounded-2xl border border-border bg-background p-0 text-foreground shadow-2xl sm:max-w-4xl dark:border-white/15 dark:bg-neutral-950 dark:text-white [&_[data-slot=dialog-close]]:top-3 [&_[data-slot=dialog-close]]:right-3 [&_[data-slot=dialog-close]]:z-30 [&_[data-slot=dialog-close]]:size-8 [&_[data-slot=dialog-close]]:rounded-full [&_[data-slot=dialog-close]]:border [&_[data-slot=dialog-close]]:border-border [&_[data-slot=dialog-close]]:bg-background/80 [&_[data-slot=dialog-close]]:text-foreground [&_[data-slot=dialog-close]]:hover:bg-muted dark:[&_[data-slot=dialog-close]]:border-white/20 dark:[&_[data-slot=dialog-close]]:bg-black/60 dark:[&_[data-slot=dialog-close]]:text-white dark:[&_[data-slot=dialog-close]]:hover:bg-white/20">
              <DialogTitle className="sr-only">{label}</DialogTitle>
              <DialogDescription className="sr-only">
                Penampil foto interaktif dengan zoom, geser, dan putar. Tekan Esc untuk menutup.
              </DialogDescription>
              <FotoZoom url={previewUrl} label={label} />
            </DialogContent>
          </Dialog>

          {/* Kontrol Foto Ulang & Hapus */}
          <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
            {dualKamera ? (
              <button
                type="button"
                disabled={disabled || memproses}
                onClick={(e) => {
                  e.stopPropagation()
                  kameraInputRef.current?.click()
                }}
                className="android-pressable inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-black/75 px-3 text-[11px] font-semibold text-white shadow-md backdrop-blur-md transition-colors hover:bg-black/90"
              >
                <RefreshCw className="size-3" />
                <span>Foto Ulang</span>
              </button>
            ) : null}
            <button
              onClick={(e) => {
                e.stopPropagation()
                setUkuranKompresi(null)
                onHapus()
              }}
              disabled={disabled || memproses}
              className="android-pressable flex size-8 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/75 text-white shadow-md backdrop-blur-md transition-transform hover:scale-105"
              aria-label="Hapus foto"
              type="button"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      ) : compact ? (
        <button
          onClick={() => galeriInputRef.current?.click()}
          className="android-pressable group flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border bg-muted/40 px-2.5 py-3.5 text-foreground transition-all hover:border-blue-500 hover:bg-blue-500/5"
          type="button"
          disabled={disabled || memproses}
        >
          <div className="flex size-9 items-center justify-center rounded-xl bg-card shadow-2xs ring-1 ring-border group-hover:ring-blue-400">
            {memproses ? (
              <Loader2 className="size-4.5 animate-spin text-blue-600 dark:text-sky-400" />
            ) : (
              <Camera className="size-4.5 text-blue-600 dark:text-sky-400" />
            )}
          </div>
          <p className="text-center text-xs leading-tight font-semibold text-foreground">
            {memproses ? "Mengoptimasi…" : "Ambil / Pilih Foto"}
          </p>
          <span className="text-[10px] text-muted-foreground">JPG, PNG, WEBP</span>
        </button>
      ) : dualKamera ? (
        <div className="relative overflow-hidden rounded-2xl border border-border/85 bg-linear-to-b from-muted/35 to-muted/65 p-4 shadow-2xs dark:border-white/10 dark:from-zinc-900/50 dark:to-zinc-900/90">
          {/* Viewfinder Corner Framing Brackets */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 size-3 rounded-tl-sm border-t-2 border-l-2 border-[#0070f3]/45 dark:border-sky-400/45" />
          <div className="pointer-events-none absolute top-2.5 right-2.5 size-3 rounded-tr-sm border-t-2 border-r-2 border-[#0070f3]/45 dark:border-sky-400/45" />
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 size-3 rounded-bl-sm border-b-2 border-l-2 border-[#0070f3]/45 dark:border-sky-400/45" />
          <div className="pointer-events-none absolute bottom-2.5 right-2.5 size-3 rounded-br-sm border-b-2 border-r-2 border-[#0070f3]/45 dark:border-sky-400/45" />

          <div className="flex flex-col items-center text-center">
            <div className="flex size-11 items-center justify-center rounded-2xl border border-[#0070f3]/20 bg-card text-[#0070f3] shadow-xs dark:border-sky-400/25 dark:bg-zinc-800 dark:text-sky-400">
              {memproses ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <Camera className="size-5" />
              )}
            </div>
            <p className="mt-2.5 text-xs font-bold tracking-tight text-foreground sm:text-sm">
              {memproses
                ? "Memproses & mengompresi foto…"
                : "Foto Fisik Dial Meteran Air"}
            </p>
            <p className="mt-0.5 max-w-xs text-[11px] leading-relaxed text-muted-foreground">
              Arahkan kamera tegak lurus agar seluruh angka hitam pada meteran terbaca tajam.
            </p>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
            <button
              type="button"
              disabled={disabled || memproses}
              onClick={() => kameraInputRef.current?.click()}
              className="android-pressable inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0070f3] px-3.5 text-xs font-semibold text-white shadow-[0_4px_12px_-2px_rgba(0,112,243,0.4)] transition-all hover:bg-[#0060df] disabled:opacity-50"
            >
              <Camera className="size-4 shrink-0" />
              <span>Buka Kamera</span>
            </button>

            <button
              type="button"
              disabled={disabled || memproses}
              onClick={() => galeriInputRef.current?.click()}
              className="android-pressable inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border/90 bg-card px-3.5 text-xs font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted/70 disabled:opacity-50 dark:bg-zinc-800/85"
            >
              <ImagePlus className="size-4 shrink-0 text-muted-foreground" />
              <span>Pilih dari Galeri</span>
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => galeriInputRef.current?.click()}
          className="android-pressable group relative flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-muted/40 p-4 text-foreground transition-all hover:border-blue-500 hover:bg-blue-500/5 sm:p-7"
          type="button"
          disabled={disabled || memproses}
        >
          <div className="absolute top-2 left-2 size-2.5 rounded-tl-sm border-t-2 border-l-2 border-border transition-colors group-hover:border-blue-500 sm:size-3" />
          <div className="absolute top-2 right-2 size-2.5 rounded-tr-sm border-t-2 border-r-2 border-border transition-colors group-hover:border-blue-500 sm:size-3" />
          <div className="absolute bottom-2 left-2 size-2.5 rounded-bl-sm border-b-2 border-l-2 border-border transition-colors group-hover:border-blue-500 sm:size-3" />
          <div className="absolute bottom-2 right-2 size-2.5 rounded-br-sm border-b-2 border-r-2 border-border transition-colors group-hover:border-blue-500 sm:size-3" />

          <div className="flex size-10 items-center justify-center rounded-xl bg-card shadow-2xs ring-1 ring-border transition-transform group-hover:scale-105 group-hover:ring-blue-400 sm:size-12 sm:rounded-2xl">
            {memproses ? (
              <Loader2 className="size-5 animate-spin text-blue-600 sm:size-6 dark:text-sky-400" />
            ) : (
              <Camera className="size-5 text-blue-600 sm:size-6 dark:text-sky-400" />
            )}
          </div>

          <div className="text-center">
            <p className="text-xs font-semibold text-foreground sm:text-sm">
              {memproses ? "Memproses foto…" : "Ambil Foto / Pilih Galeri"}
            </p>
            <p className="mt-0.5 text-[10.5px] text-muted-foreground sm:text-xs">
              Ketuk untuk membuka kamera ponsel
            </p>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2 py-0.5 text-[9.5px] font-medium text-muted-foreground shadow-2xs sm:text-[10px]">
            JPG, PNG, WEBP · Otomatis Kompresi
          </span>
        </button>
      )}
      {deskripsi && <FieldDescription>{deskripsi}</FieldDescription>}
    </Field>
  )
}
