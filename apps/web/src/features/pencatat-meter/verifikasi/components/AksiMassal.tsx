"use client"

// features/dashboard/verifikasi/components/AksiMassal.tsx — bilah aksi
// untuk baris terpilih, plus pintasan papan ketik.
//
// Tampil dinamis menggantikan isi bilah bawah (footer pagination) saat ada
// baris yang dipilih, sehingga tinggi tabel tetap stabil tanpa lompatan layout.
//
// PENGAMAN YANG DIJAGA: aksi massal SELALU meminta konfirmasi yang menyebut
// JUMLAH dan RING-nya. "Verifikasi 4.812 baris ke V3" harus terbaca sebelum
// ditekan, karena V3 menerbitkan pembacaan resmi dan membatalkannya jauh
// lebih mahal daripada mengulang klik.

import * as React from "react"
import { cn } from "@/lib/utils"
import {
  CheckCheck,
  Download,
  Keyboard,
  Loader2,
  ShieldCheck,
  X,
} from "@/components/ui/hugeicons-compat"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"

export type Ring = 1 | 2 | 3

const RING_INFO: Record<
  Ring,
  { label: string; pintasan: string; jelas: string; kelasTombol: string }
> = {
  1: {
    label: "V1 Periksa",
    pintasan: "F1",
    jelas:
      "Menandai baris sudah diperiksa supervisor. Meter tujuan diisi otomatis dari meter aktif pelanggan.",
    kelasTombol:
      "border-amber-300/80 bg-amber-100/85 text-amber-800 hover:bg-amber-100 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-300 dark:hover:bg-amber-400/25",
  },
  2: {
    label: "V2 Validasi",
    pintasan: "F2",
    jelas: "Validasi manajemen. Hanya baris yang sudah lolos V1.",
    kelasTombol:
      "border-sky-300/80 bg-sky-100/85 text-sky-800 hover:bg-sky-100 dark:border-sky-400/30 dark:bg-sky-400/15 dark:text-sky-300 dark:hover:bg-sky-400/25",
  },
  3: {
    label: "V3 Resmi",
    pintasan: "F3",
    jelas:
      "Persetujuan final — MENERBITKAN pembacaan meter resmi. Hanya baris yang sudah lolos V1 dan V2.",
    kelasTombol:
      "border-teal-300/80 bg-teal-100/85 text-teal-800 hover:bg-teal-100 dark:border-teal-400/30 dark:bg-teal-400/15 dark:text-teal-300 dark:hover:bg-teal-400/25",
  },
}

export function AksiMassal({
  jumlah,
  bolehRing,
  onJalankan,
  onBersihkan,
  onEkspor,
  sedangJalan,
  kemajuan,
}: {
  jumlah: number
  /// Ring mana yang boleh ditekan pengguna ini — cermin RBAC server.
  bolehRing: (r: Ring) => boolean
  onJalankan: (ring: Ring, sertakanAnomali: boolean) => void
  onBersihkan: () => void
  onEkspor: () => void
  sedangJalan: boolean
  kemajuan: { selesai: number; total: number } | null
}) {
  const [konfirmasi, setKonfirmasi] = React.useState<Ring | null>(null)
  const [sertakanAnomali, setSertakanAnomali] = React.useState(false)

  // Pintasan papan ketik. Sengaja TIDAK langsung menjalankan: F1/F2/F3
  // membuka dialog konfirmasi yang sama dengan tombolnya. Pintasan
  // mempercepat menjangkau, bukan melewati pemeriksaan.
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null
      if (t && ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return
      const peta: Record<string, Ring> = { F1: 1, F2: 2, F3: 3 }
      const ring = peta[e.key]
      if (ring && jumlah > 0 && bolehRing(ring)) {
        e.preventDefault()
        setKonfirmasi(ring)
      }
      if (e.key === "Escape" && jumlah > 0) onBersihkan()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [jumlah, bolehRing, onBersihkan])

  if (jumlah === 0 && !sedangJalan) return null

  return (
    <>
      <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Pill Jumlah Baris Dipilih (Kontras Lembut ala REUI Primary Pill) */}
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-(--shell-ink) px-2.5 text-xs font-medium text-white tabular-nums dark:bg-white/15">
            <span className="font-mono font-semibold">
              {jumlah.toLocaleString("id-ID")}
            </span>
            <span>baris dipilih</span>
          </span>

          {sedangJalan && kemajuan ? (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-(--shell-line) bg-(--shell-sheet) px-2.5 text-xs text-(--shell-ink-soft) tabular-nums">
              <Loader2 className="size-3.5 animate-spin text-teal-600" aria-hidden />
              <span className="font-mono font-medium text-(--shell-ink)">
                {kemajuan.selesai.toLocaleString("id-ID")}
              </span>
              <span>/</span>
              <span className="font-mono">
                {kemajuan.total.toLocaleString("id-ID")}
              </span>
              <span>diproses…</span>
            </span>
          ) : (
            <>
              {([1, 2, 3] as const).map((r) => (
                <Tooltip key={r}>
                  <TooltipTrigger asChild>
                    <span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className={cn(
                          RING_INFO[r].kelasTombol,
                          "h-7 rounded-full gap-1.5 px-2.5 text-xs font-medium shadow-none transition-colors cursor-pointer",
                        )}
                        disabled={!bolehRing(r)}
                        onClick={() => setKonfirmasi(r)}
                      >
                        {r === 3 ? (
                          <ShieldCheck className="size-3.5" aria-hidden />
                        ) : (
                          <CheckCheck className="size-3.5" aria-hidden />
                        )}
                        <span>{RING_INFO[r].label}</span>
                        <kbd className="rounded-full bg-white/75 px-1.5 py-0.5 font-mono text-[10px] leading-none text-current dark:bg-black/25">
                          {RING_INFO[r].pintasan}
                        </kbd>
                      </Button>
                    </span>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-64">
                    {bolehRing(r)
                      ? RING_INFO[r].jelas
                      : "Role Anda tidak berwenang untuk ring ini."}
                  </TooltipContent>
                </Tooltip>
              ))}

              <span
                aria-hidden="true"
                className="hidden sm:block h-4 w-px shrink-0 bg-(--shell-line) mx-0.5"
              />

              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 rounded-full gap-1.5 px-2.5 text-xs font-medium border-(--shell-line) bg-(--shell-sheet) text-(--shell-ink) hover:border-(--shell-dot) hover:bg-white dark:hover:bg-white/10 shadow-none transition-colors cursor-pointer"
                onClick={onEkspor}
              >
                <Download className="size-3.5 text-(--shell-ink-icon)" aria-hidden />
                <span>Ekspor terpilih</span>
              </Button>

              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 rounded-full gap-1 px-2.5 text-xs font-medium text-(--shell-ink-soft) hover:bg-(--shell-sheet) hover:text-(--shell-ink) transition-colors cursor-pointer"
                onClick={onBersihkan}
              >
                <X className="size-3.5" aria-hidden />
                <span>Batal pilih</span>
                <kbd className="ml-0.5 rounded-full border border-(--shell-line) bg-(--shell-pill) px-1.5 py-0.5 font-mono text-[10px] leading-none text-(--shell-ink-soft)">
                  Esc
                </kbd>
              </Button>
            </>
          )}
        </div>

        <span className="ml-auto hidden items-center gap-1.5 text-[11px] text-(--shell-ink-soft) xl:flex">
          <Keyboard className="size-3.5 text-(--shell-ink-icon)" aria-hidden />
          <kbd className="rounded-md border border-(--shell-line) bg-(--shell-sheet) px-1.5 py-0.5 font-mono text-[10px] text-(--shell-ink)">
            Ctrl+A
          </kbd>
          <span>pilih semua</span>
          <span className="text-(--shell-dot)">·</span>
          <kbd className="rounded-md border border-(--shell-line) bg-(--shell-sheet) px-1.5 py-0.5 font-mono text-[10px] text-(--shell-ink)">
            Shift+klik
          </kbd>
          <span>pilih rentang</span>
        </span>
      </div>

      <AlertDialog
        open={konfirmasi !== null}
        onOpenChange={(b) => {
          if (!b) setKonfirmasi(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Verifikasi {jumlah.toLocaleString("id-ID")} baris ke{" "}
              {konfirmasi ? RING_INFO[konfirmasi].label : ""}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {konfirmasi ? RING_INFO[konfirmasi].jelas : ""}
              {konfirmasi === 3 && (
                <span className="mt-2 block font-medium">
                  V3 menerbitkan pembacaan meter resmi yang jadi dasar
                  penagihan. Membatalkannya jauh lebih mahal daripada mengulang
                  langkah ini.
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {/* Anomali: bawaannya DILEWATI. Pengguna harus menyatakan niatnya
              secara sadar — kotak ini sengaja tidak tercentang. */}
          <label className="flex items-start gap-2 text-copy-13">
            <Checkbox
              checked={sertakanAnomali}
              onCheckedChange={(v) => setSertakanAnomali(v === true)}
              className="mt-0.5"
            />
            <span>
              Ikutkan baris anomali.
              <span className="block text-muted-foreground">
                Tanpa ini, baris di luar ambang penyimpangan dilewati dan
                dilaporkan — supaya &ldquo;verifikasi semua&rdquo; tidak pernah
                berarti meloloskan yang mencurigakan tanpa dilihat.
              </span>
            </span>
          </label>

          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault()
                if (konfirmasi) onJalankan(konfirmasi, sertakanAnomali)
                setKonfirmasi(null)
              }}
            >
              Ya, jalankan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
