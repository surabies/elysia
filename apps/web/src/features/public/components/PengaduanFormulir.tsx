"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Hash,
  MapPin,
  Phone,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  User,
  UserPlus,
} from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { kirimPengaduan, ApiError, type HasilPengaduan } from "../lib/api"
import {
  LABEL_JENIS_PENGADUAN,
  LABEL_KLASIFIKASI_PENGADUAN,
  formatWaktu,
} from "../lib/format"
import {
  ambilKontakPelaporTersimpan,
  ambilSambunganTersimpan,
  langgananPerubahanPerangkat,
  simpanKontakPelaporPerangkat,
  simpanTiketPerangkat,
  type SambunganTersimpan,
} from "../lib/perangkat-pelanggan"
import { PemilihFoto } from "./PemilihFoto"
import { PemilihVideo } from "./PemilihVideo"
import { TombolUtama } from "./TombolUtama"
import type { PetaCakupan } from "@/lib/domain/peta-tipe"

const PemilihLokasiPeta = dynamic(
  () => import("./PemilihLokasiPeta").then((mod) => mod.PemilihLokasiPeta),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-52 w-full animate-pulse items-center justify-center rounded-2xl border border-border/85 bg-muted/45 text-xs text-muted-foreground sm:h-72">
        Memuat peta interaktif…
      </div>
    ),
  }
)

type Koordinat = { lat: number; lng: number }

function normalisasiHp(v: string): string {
  return v.trim().replace(/[\s().-]/g, "")
}

function hpValid(v: string): boolean {
  return /^(\+?62|0)\d{7,13}$/.test(normalisasiHp(v))
}

export function PengaduanForm({
  sudahLogin,
  kontakAwal = "",
  peta: _peta = null,
}: {
  sudahLogin: boolean
  kontakAwal?: string
  peta?: PetaCakupan | null
}) {
  const [clientRequestId] = React.useState(() => crypto.randomUUID())
  const [pending, setPending] = React.useState(false)
  const [pesanError, setPesanError] = React.useState<string | null>(null)
  const [hasil, setHasil] = React.useState<HasilPengaduan | null>(null)
  const [klasifikasi, setKlasifikasi] = React.useState(
    "BUKAN_NILAI_TAGIHAN_REKENING"
  )
  const [jenis, setJenis] = React.useState("LAPOR_STAND_METER")
  const [deskripsi, setDeskripsi] = React.useState("")
  const [koordinat, setKoordinat] = React.useState<Koordinat | null>(null)
  const [alamatKejadian, setAlamatKejadian] = React.useState("")
  const [pelapor, setPelapor] = React.useState("")
  const [kontakPelapor, setKontakPelapor] = React.useState(kontakAwal)
  const [nomorLangganan, setNomorLangganan] = React.useState("")
  const [kontakDiingat, setKontakDiingat] = React.useState(false)
  const [sambunganTersimpan, setSambunganTersimpan] = React.useState<
    SambunganTersimpan[]
  >([])

  const [fotoFile, setFotoFile] = React.useState<File | null>(null)
  const [fotoPreviewUrl, setFotoPreviewUrl] = React.useState<string | null>(
    null
  )
  const [videoFile, setVideoFile] = React.useState<File | null>(null)
  const [videoPreviewUrl, setVideoPreviewUrl] = React.useState<string | null>(
    null
  )
  const [disalin, setDisalin] = React.useState(false)

  // Prefill kontak & riwayat sambungan tersimpan di perangkat
  React.useEffect(() => {
    const sinkron = () => {
      React.startTransition(() => {
        setSambunganTersimpan(ambilSambunganTersimpan())
      })
    }
    const kontak = ambilKontakPelaporTersimpan()
    React.startTransition(() => {
      setSambunganTersimpan(ambilSambunganTersimpan())
      if (kontak) {
        setPelapor((prev) => prev || kontak.namaPelapor)
        setKontakPelapor((prev) => prev || kontak.nomorPelapor)
        if (kontak.namaPelapor || kontak.nomorPelapor) {
          setKontakDiingat(true)
        }
      }
    })
    return langgananPerubahanPerangkat(sinkron)
  }, [])

  function salinTiket(nomor: string) {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(nomor)
      setDisalin(true)
      toast.success("Nomor tiket berhasil disalin")
      setTimeout(() => setDisalin(false), 2000)
    }
  }

  async function bagikanTiket(nomor: string) {
    const teks = [
      "TIKET PENGADUAN RESMI — PERUMDA TIRTAWENING",
      `Nomor Tiket: ${nomor}`,
      `Jenis: ${LABEL_JENIS_PENGADUAN[jenis] ?? jenis}`,
      hasil?.targetSelesaiAt
        ? `Target SLA: ${formatWaktu(hasil.targetSelesaiAt)} WIB`
        : null,
    ]
      .filter(Boolean)
      .join("\n")

    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: `Tiket Pengaduan ${nomor}`,
          text: teks,
          url: `${window.location.origin}/pengaduan-air?tab=lacak&nomor=${encodeURIComponent(nomor)}`,
        })
        return
      } catch {
        // fallback ke salin
      }
    }
    salinTiket(nomor)
  }

  function resetForm() {
    setHasil(null)
    setKlasifikasi("BUKAN_NILAI_TAGIHAN_REKENING")
    setJenis("LAPOR_STAND_METER")
    setDeskripsi("")
    setKoordinat(null)
    setAlamatKejadian("")
    hapusFoto()
    hapusVideo()
    setPesanError(null)
  }

  React.useEffect(() => {
    return () => {
      if (fotoPreviewUrl) URL.revokeObjectURL(fotoPreviewUrl)
    }
  }, [fotoPreviewUrl])
  React.useEffect(() => {
    return () => {
      if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl)
    }
  }, [videoPreviewUrl])

  function pilihFoto(file: File, url: string) {
    setFotoFile(file)
    setFotoPreviewUrl((lama) => {
      if (lama) URL.revokeObjectURL(lama)
      return url
    })
  }
  function hapusFoto() {
    setFotoFile(null)
    setFotoPreviewUrl((lama) => {
      if (lama) URL.revokeObjectURL(lama)
      return null
    })
  }
  function pilihVideo(file: File, url: string) {
    setVideoFile(file)
    setVideoPreviewUrl((lama) => {
      if (lama) URL.revokeObjectURL(lama)
      return url
    })
  }
  function hapusVideo() {
    setVideoFile(null)
    setVideoPreviewUrl((lama) => {
      if (lama) URL.revokeObjectURL(lama)
      return null
    })
  }

  const butuhLokasi = jenis === "BOCOR_PIPA_DINAS"

  async function onSubmit(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()

    if (!deskripsi.trim()) {
      setPesanError("Keterangan / detail kendala wajib diisi.")
      return
    }

    if (butuhLokasi && !koordinat) {
      setPesanError(
        "Untuk laporan bocor pipa dinas, silakan tandai titik lokasi pada peta agar regu teknisi dapat langsung menuju sasaran."
      )
      return
    }

    if (!pelapor.trim()) {
      setPesanError("Nama pelapor wajib diisi.")
      return
    }

    if (!hpValid(kontakPelapor)) {
      setPesanError(
        "Nomor HP/telepon tidak valid. Contoh: 081234567890 atau 022xxxxxxx."
      )
      return
    }

    setPesanError(null)
    setPending(true)
    try {
      const respons = await kirimPengaduan({
        klasifikasi,
        jenis,
        deskripsi: deskripsi.trim(),
        pelapor: pelapor.trim(),
        kontakPelapor: normalisasiHp(kontakPelapor),
        alamatKejadian: alamatKejadian.trim() || undefined,
        nomorLangganan: nomorLangganan.trim() || undefined,
        koordinat: koordinat ?? undefined,
        foto: fotoFile,
        video: videoFile,
        clientRequestId,
      })

      simpanKontakPelaporPerangkat({
        namaPelapor: pelapor.trim(),
        nomorPelapor: normalisasiHp(kontakPelapor),
      })
      setKontakDiingat(true)

      simpanTiketPerangkat({
        nomorTiket: respons.nomorTiket,
        labelJenis: LABEL_JENIS_PENGADUAN[jenis] ?? jenis,
      })

      setHasil(respons)
    } catch (err) {
      setPesanError(
        err instanceof ApiError ? err.message : "Terjadi kesalahan. Coba lagi."
      )
    } finally {
      setPending(false)
    }
  }

  if (hasil) {
    return (
      <div className="space-y-4 sm:space-y-5">
        {/* Radiant Fintech Confirmation Header */}
        <div className="flex flex-col items-center gap-2.5 pt-1 text-center">
          <div className="relative flex size-14 items-center justify-center sm:size-16">
            <span
              aria-hidden="true"
              className="absolute inset-0 animate-pulse rounded-full bg-emerald-500/20 blur-xl"
            />
            <span className="relative flex size-14 items-center justify-center rounded-full border border-emerald-500/35 bg-emerald-500/12 text-emerald-600 shadow-sm sm:size-16 dark:text-emerald-400">
              <BadgeCheck className="size-7 sm:size-8" />
            </span>
          </div>

          <div className="space-y-1">
            <h2 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
              Tiket Pengaduan Berhasil Terbit
            </h2>
            <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
              {hasil.pesan}
            </p>
          </div>
        </div>

        {/* 3-Step Handling Progress Stepper */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-border/80 bg-muted/35 p-2.5 text-center dark:border-white/8 dark:bg-zinc-900/60">
          <div className="flex flex-col items-center gap-1 rounded-xl bg-card px-2 py-2 shadow-2xs dark:bg-zinc-800/90">
            <span className="flex size-5 items-center justify-center rounded-full bg-emerald-500 text-white">
              <Check className="size-3 stroke-[2.75]" />
            </span>
            <span className="text-[10.5px] font-bold text-foreground">
              1. Terbit
            </span>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-xl border border-[#0070f3]/25 bg-[#0070f3]/8 px-2 py-2 dark:border-sky-400/25 dark:bg-sky-400/10">
            <span className="relative flex size-5 items-center justify-center rounded-full bg-[#0070f3]/20 text-[#0070f3] dark:text-sky-300">
              <span className="size-2 animate-pulse rounded-full bg-[#0070f3] dark:bg-sky-400" />
            </span>
            <span className="text-[10.5px] font-semibold text-[#0070f3] dark:text-sky-300">
              2. Tindakan
            </span>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 opacity-60">
            <span className="flex size-5 items-center justify-center rounded-full border border-border bg-background font-mono text-[10px] font-semibold text-muted-foreground">
              3
            </span>
            <span className="text-[10.5px] font-medium text-muted-foreground">
              Konfirmasi
            </span>
          </div>
        </div>

        {/* Digital Ticket Key Card */}
        <div className="overflow-hidden rounded-2xl border border-border/85 bg-muted/25 dark:border-white/10 dark:bg-zinc-900/50">
          <div className="flex items-center justify-between border-b border-dashed border-border px-4 py-2.5 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
            <span>Kunci Pelacakan Tiket</span>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-sans text-[10px] font-semibold text-emerald-700 normal-case dark:text-emerald-300">
              Tersimpan di HP
            </span>
          </div>

          <div className="space-y-3 p-4">
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-border/85 bg-card p-3 shadow-2xs dark:bg-zinc-900">
              <code className="truncate font-mono text-base font-extrabold tracking-wider text-[#0070f3] min-[380px]:text-lg sm:text-xl dark:text-sky-400">
                {hasil.nomorTiket}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="android-pressable h-8 shrink-0 gap-1.5 rounded-xl px-3 text-xs font-semibold"
                onClick={() => salinTiket(hasil.nomorTiket)}
              >
                {disalin ? (
                  <>
                    <CheckCircle2 className="size-3.5 text-emerald-500" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="size-3.5" />
                    <span>Salin</span>
                  </>
                )}
              </Button>
            </div>

            {hasil.targetSelesaiAt ? (
              <div className="flex items-center justify-between border-t border-dashed border-border/70 pt-2.5 text-xs">
                <span className="flex items-center gap-1.5 text-muted-foreground">
                  <Clock className="size-3.5 text-[#0070f3] dark:text-sky-400" />
                  <span>Target Respons (SLA)</span>
                </span>
                <span className="font-mono font-semibold text-foreground">
                  {formatWaktu(hasil.targetSelesaiAt)} WIB
                </span>
              </div>
            ) : null}
          </div>
        </div>

        {/* Akun Helper Note */}
        {sudahLogin ? (
          <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/25 bg-emerald-500/8 p-3.5 text-xs text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <p className="leading-relaxed">
              Laporan ini juga otomatis terarsip di akun Anda.{" "}
              <Link
                href="/pengaduan-air"
                className="font-semibold underline underline-offset-2"
              >
                Lihat riwayat akun
              </Link>
              .
            </p>
          </div>
        ) : (
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#0070f3]/20 bg-[#0070f3]/6 p-3.5 text-xs text-foreground/85 dark:border-sky-400/25 dark:bg-sky-400/8">
            <UserPlus className="mt-0.5 size-4 shrink-0 text-[#0070f3] dark:text-sky-400" />
            <p className="leading-relaxed">
              Nomor tiket sudah tersimpan otomatis di perangkat ini, atau{" "}
              <Link
                href="/daftar?callbackUrl=/pengaduan-air"
                className="font-semibold text-[#0070f3] underline underline-offset-2 dark:text-sky-400"
              >
                daftar akun warga
              </Link>{" "}
              untuk sinkronisasi lintas perangkat.
            </p>
          </div>
        )}

        {/* Actions */}
        <div className="space-y-2">
          <TombolUtama
            asChild
            size="lg"
            className="android-pressable h-12 w-full rounded-2xl bg-[#0070f3] text-sm font-semibold text-white shadow-[0_8px_20px_-4px_rgba(0,112,243,0.45)] hover:bg-[#0060df]"
          >
            <Link
              href={`/pengaduan-air?tab=lacak&nomor=${encodeURIComponent(hasil.nomorTiket)}`}
            >
              <span>Lacak Progres Tiket Ini</span>
              <ArrowRight className="size-4" />
            </Link>
          </TombolUtama>

          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => bagikanTiket(hasil.nomorTiket)}
              className="android-pressable h-11 rounded-xl text-xs font-semibold"
            >
              <Share2 className="size-3.5" />
              <span>Bagikan Tiket</span>
            </Button>

            <Button
              onClick={resetForm}
              variant="outline"
              size="lg"
              className="android-pressable h-11 rounded-xl text-xs font-semibold"
            >
              Aduan Baru
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {/* Status SLA Strip */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-border/75 bg-muted/45 px-3.5 py-2.5 text-[11px] dark:border-white/8 dark:bg-zinc-900/70">
        <span className="inline-flex min-w-0 items-center gap-2 font-medium text-foreground">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-[#0070f3]/12 text-[#0070f3] dark:bg-sky-400/15 dark:text-sky-400">
            <Clock className="size-3.5" />
          </span>
          <span className="truncate font-semibold">
            Layanan Gangguan &amp; TRC Lapangan
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/12 dark:text-emerald-300">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          <span>Siaga 24/7</span>
        </span>
      </div>

      {/* SECTION 1: KATEGORI & RINCIAN KENDALA */}
      <div className="space-y-3 rounded-2xl border border-border/80 bg-muted/20 p-3.5 sm:p-4 dark:border-white/8 dark:bg-zinc-900/40">
        <p className="text-xs font-bold tracking-tight text-foreground sm:text-sm">
          1. Kategori &amp; Rincian Kendala
        </p>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="klasifikasi" className="text-xs">
              Klasifikasi
            </FieldLabel>
            <Select
              value={klasifikasi}
              onValueChange={setKlasifikasi}
              disabled={pending}
            >
              <SelectTrigger
                id="klasifikasi"
                className="h-11 w-full rounded-xl border-border/85 bg-card text-xs sm:text-sm dark:bg-zinc-900"
              >
                <SelectValue placeholder="Pilih klasifikasi..." />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(LABEL_KLASIFIKASI_PENGADUAN).map(
                  ([nilai, label]) => (
                    <SelectItem
                      key={nilai}
                      value={nilai}
                      className="text-xs sm:text-sm"
                    >
                      {label}
                    </SelectItem>
                  )
                )}
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="jenis" className="text-xs">
              Jenis Pengaduan
            </FieldLabel>
            <Select value={jenis} onValueChange={setJenis} disabled={pending}>
              <SelectTrigger
                id="jenis"
                className="h-11 w-full rounded-xl border-border/85 bg-card text-xs sm:text-sm dark:bg-zinc-900"
              >
                <SelectValue placeholder="Pilih jenis pengaduan..." />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(LABEL_JENIS_PENGADUAN).map(([nilai, label]) => (
                  <SelectItem
                    key={nilai}
                    value={nilai}
                    className="text-xs sm:text-sm"
                  >
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <Field>
          <FieldLabel htmlFor="deskripsi" className="text-xs">
            Detail Kejadian
          </FieldLabel>
          <Textarea
            id="deskripsi"
            name="deskripsi"
            rows={3}
            value={deskripsi}
            onChange={(e) => setDeskripsi(e.target.value)}
            placeholder="Jelaskan kendala, sejak kapan terjadi, dan patokan lokasi terdekat…"
            disabled={pending}
            required
            className="rounded-xl border-border/85 bg-card text-sm shadow-2xs dark:bg-zinc-900"
          />
        </Field>
      </div>

      {/* SECTION 2: TITIK LOKASI & BUKTI LAPANGAN */}
      <div className="space-y-3 rounded-2xl border border-border/80 bg-muted/20 p-3.5 sm:p-4 dark:border-white/8 dark:bg-zinc-900/40">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold tracking-tight text-foreground sm:text-sm">
            2. Lokasi &amp; Bukti Visual
          </p>
          {butuhLokasi ? (
            <span className="rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-300">
              Titik GPS Wajib
            </span>
          ) : (
            <span className="font-mono text-[10.5px] text-muted-foreground">
              Opsional
            </span>
          )}
        </div>

        <Field data-invalid={butuhLokasi && !koordinat && !!pesanError}>
          <PemilihLokasiPeta
            koordinat={koordinat}
            onPilihKoordinat={setKoordinat}
            onPilihAlamat={(alamat) => {
              setAlamatKejadian(alamat)
            }}
            wajib={butuhLokasi}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="alamatKejadian" className="text-xs">
            Alamat / Patokan Lokasi
          </FieldLabel>
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground"
            >
              <MapPin className="size-4" />
            </span>
            <Input
              id="alamatKejadian"
              name="alamatKejadian"
              placeholder="Contoh: Jl. Asia Afrika No. 12, depan halte"
              value={alamatKejadian}
              onChange={(e) => setAlamatKejadian(e.target.value)}
              disabled={pending}
              className="h-11 rounded-xl border-border/85 bg-card pl-9 text-sm shadow-2xs dark:bg-zinc-900"
            />
          </div>
          <FieldDescription className="text-[11px]">
            Terisi otomatis saat Anda menandai pin pada peta di atas.
          </FieldDescription>
        </Field>

        <div
          className={
            !fotoPreviewUrl && !videoPreviewUrl
              ? "grid grid-cols-2 gap-2.5"
              : "grid grid-cols-1 gap-3 sm:grid-cols-2"
          }
        >
          <PemilihFoto
            previewUrl={fotoPreviewUrl}
            onPilih={pilihFoto}
            onHapus={hapusFoto}
            onError={setPesanError}
            label="Foto Bukti"
            disabled={pending}
            compact
          />

          <PemilihVideo
            previewUrl={videoPreviewUrl}
            onPilih={pilihVideo}
            onHapus={hapusVideo}
            onError={setPesanError}
            label="Video Bukti"
            disabled={pending}
            compact
          />
        </div>
      </div>

      {/* SECTION 3: IDENTITAS & KONTAK PELAPOR */}
      <div className="space-y-3 rounded-2xl border border-border/80 bg-muted/20 p-3.5 sm:p-4 dark:border-white/8 dark:bg-zinc-900/40">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold tracking-tight text-foreground sm:text-sm">
            3. Identitas Pelapor
          </p>
          {kontakDiingat ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#0070f3]/20 bg-[#0070f3]/8 px-2 py-0.5 text-[10px] font-semibold text-[#0070f3] dark:border-sky-400/25 dark:bg-sky-400/10 dark:text-sky-300">
              <Sparkles className="size-2.5" />
              <span>Tersimpan di HP</span>
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground"
            >
              <User className="size-4" />
            </span>
            <Input
              id="pelapor"
              name="pelapor"
              aria-label="Nama lengkap pelapor"
              placeholder="Nama lengkap Anda"
              autoComplete="name"
              value={pelapor}
              onChange={(e) => setPelapor(e.target.value)}
              disabled={pending}
              required
              className="h-11.5 rounded-xl border-border/85 bg-card pl-9 text-sm shadow-2xs dark:bg-zinc-900"
            />
          </div>

          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground"
            >
              <Phone className="size-4" />
            </span>
            <Input
              id="kontakPelapor"
              name="kontakPelapor"
              aria-label="Nomor HP atau WhatsApp aktif"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="0812xxxxxxxx (WhatsApp)"
              value={kontakPelapor}
              onChange={(e) => setKontakPelapor(e.target.value)}
              readOnly={Boolean(kontakAwal)}
              disabled={pending}
              required
              className="h-11.5 rounded-xl border-border/85 bg-card pl-9 font-mono text-sm shadow-2xs dark:bg-zinc-900"
            />
          </div>
          {kontakAwal ? (
            <FieldDescription className="sm:col-span-2">
              Nomor HP akun Anda terisi otomatis.{" "}
              <Link href="/akun" className="font-medium text-primary underline">
                Ubah di profil akun
              </Link>
            </FieldDescription>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted-foreground"
            >
              <Hash className="size-4" />
            </span>
            <Input
              id="nomorLangganan"
              name="nomorLangganan"
              aria-label="Nomor langganan opsional"
              inputMode="numeric"
              maxLength={11}
              value={nomorLangganan}
              onChange={(e) =>
                setNomorLangganan(e.target.value.replace(/\D/g, "").slice(0, 11))
              }
              placeholder="No. Langganan (kosongkan bila pipa jalan umum)"
              disabled={pending}
              className="h-11.5 rounded-xl border-border/85 bg-card pl-9 font-mono text-sm shadow-2xs dark:bg-zinc-900"
            />
          </div>

          {sambunganTersimpan.length > 0 && !nomorLangganan ? (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pt-0.5">
              <span className="shrink-0 text-[10.5px] text-muted-foreground">
                Isi cepat:
              </span>
              {sambunganTersimpan.map((item) => (
                <button
                  key={item.nomorLangganan}
                  type="button"
                  onClick={() => setNomorLangganan(item.nomorLangganan)}
                  className="android-pressable inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-border/80 bg-card px-2 py-0.5 text-[10.5px] font-medium text-foreground shadow-2xs transition-colors hover:bg-muted dark:bg-zinc-800/85"
                >
                  <span className="max-w-[110px] truncate font-semibold">
                    {item.nama}
                  </span>
                  <span className="font-mono text-muted-foreground">
                    · {item.nomorLangganan}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {pesanError && (
        <Alert variant="destructive" className="rounded-2xl">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="text-xs font-medium">
            {pesanError}
          </AlertDescription>
        </Alert>
      )}

      <div className="space-y-2.5 pt-1">
        <TombolUtama
          type="submit"
          size="lg"
          className="android-pressable h-12.5 w-full rounded-2xl bg-[#0070f3] text-sm font-semibold text-white shadow-[0_8px_20px_-4px_rgba(0,112,243,0.48)] transition-all hover:bg-[#0060df]"
          disabled={pending}
        >
          {pending ? (
            <Spinner className="size-4" />
          ) : (
            <Send className="size-4" />
          )}
          <span>{pending ? "Menerbitkan Tiket…" : "Kirim Pengaduan Resmi"}</span>
        </TombolUtama>

        <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-muted-foreground">
          <ShieldCheck className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>
            Tiket hanya ditutup setelah Anda mengonfirmasi penanganan selesai
          </span>
        </p>
      </div>
    </form>
  )
}
