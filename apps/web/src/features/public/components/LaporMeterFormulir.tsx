"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Tag,
  Upload,
  User,
} from "lucide-react"
import type { JendelaLaporMandiri } from "@/lib/domain/lapor-mandiri"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import {
  ambilJendelaLaporMandiri,
  ambilPeriodeUjiLaporMandiri,
  cariPelanggan,
  laporMeter,
  ApiError,
  type PelangganPratinjau,
  type PeriodeUjiLaporMeter,
} from "../lib/api"
import {
  formatPeriode,
  formatWaktu,
  kodeStatusLaporanMandiri,
  statusLaporanMandiriWarga,
} from "../lib/format"
import {
  ambilKontakPelaporTersimpan,
  simpanKontakPelaporPerangkat,
  simpanSambunganPerangkat,
} from "../lib/perangkat-pelanggan"
import { cn } from "@/lib/utils"
import { PemilihFoto } from "./PemilihFoto"
import {
  LaporMeterSukses,
  type HasilLaporanTampilan,
} from "./LaporMeterSukses"
import { InputNomorLangganan } from "./MasukanNomorLangganan"
import { OdometerMeterDigital } from "./OdometerMeterDigital"
import { TombolUtama } from "./TombolUtama"

function getPeriodeDefault(): string {
  const sekarang = new Date()
  const wib = new Date(sekarang.getTime() + 7 * 60 * 60 * 1000)
  return `${wib.getUTCFullYear()}${String(wib.getUTCMonth() + 1).padStart(2, "0")}`
}

export function LaporMeterForm({ nomorAwal }: { nomorAwal?: string } = {}) {
  const [jendela, setJendela] = React.useState<JendelaLaporMandiri | null>(null)
  const [jendelaPending, setJendelaPending] = React.useState(true)
  const [jendelaError, setJendelaError] = React.useState<string | null>(null)
  const [periodeUji, setPeriodeUji] =
    React.useState<PeriodeUjiLaporMeter | null>(null)
  const [periodeUjiError, setPeriodeUjiError] = React.useState<string | null>(
    null
  )
  const [pilihanPeriode, setPilihanPeriode] = React.useState(getPeriodeDefault)
  const [nomorLangganan, setNomorLangganan] = React.useState(nomorAwal ?? "")
  const [empatDigitKontak, setEmpatDigitKontak] = React.useState("")
  const [pratinjau, setPratinjau] = React.useState<PelangganPratinjau | null>(
    null
  )
  const [cariPending, setCariPending] = React.useState(false)
  const [cariError, setCariError] = React.useState<string | null>(null)
  const pencarianTerbaru = React.useRef(0)

  const [standInput, setStandInput] = React.useState("")
  const [fotoFile, setFotoFile] = React.useState<File | null>(null)
  const [fotoPreviewUrl, setFotoPreviewUrl] = React.useState<string | null>(
    null
  )
  const [namaPelapor, setNamaPelapor] = React.useState("")
  const [nomorPelapor, setNomorPelapor] = React.useState("")
  const [kontakDiingat, setKontakDiingat] = React.useState(false)

  const [kirimError, setKirimError] = React.useState<string | null>(null)
  const [kirimPending, setKirimPending] = React.useState(false)
  const [hasil, setHasil] = React.useState<HasilLaporanTampilan | null>(null)

  // Prefill nama & nomor WA pelapor dari penyimpanan perangkat
  React.useEffect(() => {
    const tersimpan = ambilKontakPelaporTersimpan()
    if (!tersimpan) return
    React.startTransition(() => {
      setNamaPelapor((prev) => prev || tersimpan.namaPelapor)
      setNomorPelapor((prev) => prev || tersimpan.nomorPelapor)
      if (tersimpan.namaPelapor || tersimpan.nomorPelapor) {
        setKontakDiingat(true)
      }
    })
  }, [])

  const muatJendela = React.useCallback(async () => {
    setJendelaPending(true)
    setJendelaError(null)
    try {
      const dataJendela = await ambilJendelaLaporMandiri()
      setJendela(dataJendela)
      if (dataJendela?.periode) {
        setPilihanPeriode((prev) =>
          prev === "202601" ? String(dataJendela.periode) : prev
        )
      }
    } catch (err) {
      setJendelaError(
        err instanceof ApiError
          ? err.message
          : "Jadwal pelaporan gagal dimuat. Coba lagi."
      )
    } finally {
      setJendelaPending(false)
    }
  }, [])

  React.useEffect(() => {
    React.startTransition(() => {
      void muatJendela()
    })
  }, [muatJendela])

  React.useEffect(() => {
    let batal = false
    ambilPeriodeUjiLaporMandiri()
      .then((data) => {
        if (!batal) {
          setPeriodeUji(data)
          setPeriodeUjiError(null)
          if (data.aktif && data.periodes.length > 0) {
            setPilihanPeriode(String(data.periodes[0]))
          }
        }
      })
      .catch((err) => {
        if (!batal) {
          setPeriodeUjiError(
            err instanceof ApiError
              ? err.message
              : "Pilihan periode uji gagal dimuat."
          )
        }
      })
    return () => {
      batal = true
    }
  }, [])

  React.useEffect(() => {
    return () => {
      if (fotoPreviewUrl) URL.revokeObjectURL(fotoPreviewUrl)
    }
  }, [fotoPreviewUrl])

  const periodeOverride = periodeUji?.aktif
    ? Number(pilihanPeriode) || Number(getPeriodeDefault())
    : undefined

  const cari = React.useCallback(
    async (
      nomor: string,
      periode?: number,
      kodeKontak = empatDigitKontak,
    ) => {
      const id = ++pencarianTerbaru.current
      setCariError(null)
      setPratinjau(null)
      if (kodeKontak.length !== 4) {
        setCariError("Masukkan 4 digit terakhir nomor HP yang terdaftar.")
        return
      }
      setCariPending(true)
      try {
        const targetPeriode =
          periode ?? (Number(pilihanPeriode) || Number(getPeriodeDefault()))
        const dataPelanggan = await cariPelanggan(
          nomor,
          targetPeriode,
          kodeKontak,
        )
        if (id === pencarianTerbaru.current) {
          setPratinjau(dataPelanggan)
          simpanSambunganPerangkat({
            nomorLangganan: dataPelanggan.nomorLangganan,
            nama: dataPelanggan.nama,
            alamat: dataPelanggan.alamat,
            kategoriTarif: dataPelanggan.tarifGolongan?.kategori,
          })
        }
      } catch (err) {
        if (id === pencarianTerbaru.current)
          setCariError(
            err instanceof ApiError
              ? err.message
              : "Gagal mencari nomor pelanggan."
          )
      } finally {
        if (id === pencarianTerbaru.current) setCariPending(false)
      }
    },
    [pilihanPeriode, empatDigitKontak]
  )

  const cariNomorAwal = React.useEffectEvent((nomor: string) => {
    if (empatDigitKontak.length !== 4) return
    void cari(nomor, periodeOverride)
  })
  React.useEffect(() => {
    const clean = (nomorAwal ?? "").replace(/\D/g, "")
    if (clean.length === 11) {
      React.startTransition(() => cariNomorAwal(clean))
    }
  }, [nomorAwal])

  function ubahPeriode(nilai: string) {
    setPilihanPeriode(nilai)
    if (nomorLangganan.length === 11 && empatDigitKontak.length === 4) {
      void cari(
        nomorLangganan,
        Number(nilai) || Number(getPeriodeDefault()),
        empatDigitKontak,
      )
    }
  }

  function onNomorChange(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 11)
    setNomorLangganan(digits)
    if (digits.length === 11 && empatDigitKontak.length === 4) {
      void cari(
        digits,
        Number(pilihanPeriode) || Number(getPeriodeDefault()),
        empatDigitKontak,
      )
    } else {
      pencarianTerbaru.current++
      setPratinjau(null)
      setCariError(null)
      setCariPending(false)
      setEmpatDigitKontak("")
    }
  }

  function onEmpatDigitKontakChange(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 4)
    setEmpatDigitKontak(digits)
    if (digits.length === 4 && nomorLangganan.length === 11) {
      void cari(
        nomorLangganan,
        Number(pilihanPeriode) || Number(getPeriodeDefault()),
        digits,
      )
    } else {
      pencarianTerbaru.current++
      setPratinjau(null)
      setCariError(null)
      setCariPending(false)
    }
  }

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

  async function kirim() {
    if (!pratinjau) return
    if (!standInput || Number.isNaN(Number(standInput)))
      return setKirimError("Angka stand meter wajib diisi dengan angka valid.")
    if (!fotoFile || !fotoPreviewUrl)
      return setKirimError(
        "Foto fisik dial meteran wajib dilampirkan sebagai bukti verifikasi."
      )
    if (!namaPelapor.trim()) return setKirimError("Nama pelapor wajib diisi.")
    if (!nomorPelapor.trim())
      return setKirimError("Nomor WhatsApp/HP pelapor wajib diisi.")

    setKirimError(null)
    setKirimPending(true)
    try {
      const targetPeriode =
        Number(pilihanPeriode) || Number(getPeriodeDefault())
      const form = new FormData()
      form.set("nomorLangganan", pratinjau.nomorLangganan)
      form.set("standDilaporkan", standInput)
      form.set("standMeter", standInput)
      form.set("foto", fotoFile)
      form.set("nomorPelapor", nomorPelapor.trim())
      form.set("namaPelapor", namaPelapor.trim())
      form.set("thbl", String(targetPeriode))
      form.set("periodeUji", String(targetPeriode))

      const respons = await laporMeter(form, empatDigitKontak)

      // Simpan kontak pelapor di perangkat untuk kemudahan bulan depan
      simpanKontakPelaporPerangkat({
        namaPelapor: namaPelapor.trim(),
        nomorPelapor: nomorPelapor.trim(),
      })
      setKontakDiingat(true)

      setHasil({
        nomorLangganan: pratinjau.nomorLangganan,
        nama: pratinjau.nama,
        periodeLabel: formatPeriode(respons.periode),
        stand: Number(standInput),
        fotoPreviewUrl,
        status: respons.status,
        createdAt: respons.createdAt,
        pesan: respons.pesan,
      })
    } catch (err) {
      setKirimError(
        err instanceof ApiError ? err.message : "Terjadi kesalahan. Coba lagi."
      )
    } finally {
      setKirimPending(false)
    }
  }

  function reset() {
    setNomorLangganan("")
    setEmpatDigitKontak("")
    setPratinjau(null)
    setStandInput("")
    hapusFoto()
    setKirimError(null)
    setHasil(null)
  }

  if (hasil) return <LaporMeterSukses hasil={hasil} onReset={reset} />

  if (jendelaPending) {
    return (
      <div className="flex flex-col items-center justify-center gap-2.5 py-10 text-xs text-muted-foreground">
        <Spinner className="size-5 text-[#0070f3] dark:text-sky-400" />
        <span>Menyiapkan jadwal pelaporan mandiri…</span>
      </div>
    )
  }

  if (!jendela) {
    return (
      <Alert variant="destructive" className="rounded-2xl">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
          <span>{jendelaError ?? "Jadwal pelaporan tidak tersedia."}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={muatJendela}
          >
            Coba lagi
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  const pemilihPeriodeUji = periodeUji?.aktif ? (
    <div className="space-y-1.5 rounded-2xl border border-dashed border-amber-500/60 bg-amber-500/10 p-3 text-xs sm:p-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label
            htmlFor="periode-uji"
            className="truncate text-[11px] font-semibold text-amber-900 sm:text-xs dark:text-amber-200"
          >
            Mode Uji · Pilih Periode Target
          </Label>
          <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 text-[9.5px] font-bold text-amber-800 sm:text-[10px] dark:text-amber-200">
            Testing
          </span>
        </div>
        <Select value={pilihanPeriode} onValueChange={ubahPeriode}>
          <SelectTrigger
            id="periode-uji"
            className="h-10 rounded-xl border-amber-500/30 bg-white text-xs dark:bg-background"
          >
            <SelectValue placeholder="Pilih periode uji..." />
          </SelectTrigger>
          <SelectContent>
            {periodeUji.periodes.map((periode) => (
              <SelectItem
                key={periode}
                value={String(periode)}
                className="text-xs"
              >
                Periode Database: {formatPeriode(periode)} ({periode})
              </SelectItem>
            ))}
            {jendela && !periodeUji.periodes.includes(jendela.periode) && (
              <SelectItem value={String(jendela.periode)} className="text-xs">
                Bulan Berjalan Kalender ({formatPeriode(jendela.periode)})
              </SelectItem>
            )}
          </SelectContent>
        </Select>
      </div>
    </div>
  ) : periodeUjiError ? (
    <Alert variant="destructive" className="rounded-2xl">
      <AlertDescription>{periodeUjiError}</AlertDescription>
    </Alert>
  ) : null

  const bisaLapor =
    (periodeOverride !== undefined || jendela.boleh) &&
    !!pratinjau &&
    pratinjau.bisaKirimUlang
  const perluKirimUlang =
    !!pratinjau?.sudahLaporBulanIni && pratinjau.bisaKirimUlang

  if (!jendela.boleh && periodeOverride === undefined) {
    return (
      <div className="space-y-4">
        {pemilihPeriodeUji}
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/8 p-4 text-xs">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <CalendarClock className="size-4.5" />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-bold text-foreground">
                Jendela Pelaporan Mandiri Ditutup
              </p>
              <p className="leading-relaxed text-muted-foreground">
                {jendela.pesan}
              </p>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-border/80 bg-muted/40 p-4 text-xs leading-relaxed text-muted-foreground">
          <p className="font-semibold text-foreground">Jadwal Resmi Bulanan</p>
          <p className="mt-1">
            Dibuka setiap tanggal{" "}
            <strong className="text-foreground">
              {jendela.tanggalBuka} sampai {jendela.tanggalTutup}
            </strong>
            . Di luar rentang tersebut, petugas sedang merampungkan validasi dan
            penerbitan rekening tagihan bulan berjalan.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Status Jadwal Periode Aktif — Sleek Fintech Pill Bar */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-border/75 bg-muted/45 px-3.5 py-2.5 text-[11px] dark:border-white/8 dark:bg-zinc-900/70">
        <span className="inline-flex min-w-0 items-center gap-2 font-medium text-foreground">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-[#0070f3]/12 text-[#0070f3] dark:bg-sky-400/15 dark:text-sky-400">
            <CalendarClock className="size-3.5" />
          </span>
          <span className="truncate">
            Periode{" "}
            <strong className="font-semibold">
              {formatPeriode(periodeOverride ?? jendela.periode)}
            </strong>
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/12 dark:text-emerald-300">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          <span>
            Tgl {jendela.tanggalBuka}–{jendela.tanggalTutup}
          </span>
        </span>
      </div>

      {pemilihPeriodeUji}

      {jendela.sisaHari !== null && jendela.sisaHari <= 5 && (
        <Alert className="rounded-2xl border-amber-500/30 bg-amber-500/8">
          <CalendarClock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <AlertDescription className="text-xs">
            {jendela.pesan}
          </AlertDescription>
        </Alert>
      )}

      {/* STEP 1: IDENTIFIKASI SAMBUNGAN PELANGGAN */}
      <div className="space-y-3">
        {!pratinjau ? (
          <div className="space-y-3">
            <InputNomorLangganan
              id="nomorLangganan"
              nomor={nomorLangganan}
              onNomorChange={onNomorChange}
              onCari={cari}
              pending={cariPending}
              tampilkanTersimpan
            />
            <div className="space-y-1.5">
              <Label htmlFor="verifikasi-kontak-lapor">
                4 digit terakhir nomor HP terdaftar
              </Label>
              <Input
                id="verifikasi-kontak-lapor"
                value={empatDigitKontak}
                onChange={(event) =>
                  onEmpatDigitKontakChange(event.target.value)
                }
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={4}
                disabled={cariPending}
                placeholder="••••"
                className="h-11 max-w-40 rounded-xl font-mono tracking-[0.3em]"
              />
            </div>
          </div>
        ) : (
          /* Kartu Identitas Sambungan Tunggal ("Verified Customer Pass") */
          <div className="relative overflow-hidden rounded-2xl border border-emerald-500/30 bg-linear-to-br from-emerald-500/[0.07] via-card to-card p-3.5 shadow-2xs sm:p-4 dark:border-emerald-400/25 dark:from-emerald-500/[0.11] dark:via-zinc-900/90 dark:to-zinc-900/90">
            <div className="flex items-start justify-between gap-2.5 border-b border-border/65 pb-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="size-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-sm font-bold tracking-tight text-foreground">
                      {pratinjau.nama}
                    </p>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <span className="font-mono text-xs font-semibold text-muted-foreground">
                      {pratinjau.nomorLangganan}
                    </span>
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.2 font-mono text-[9.5px] font-bold tracking-wider text-emerald-700 uppercase dark:text-emerald-300">
                      Aktif
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={reset}
                className="android-pressable inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-border/85 bg-background/85 px-2.5 text-[11px] font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted dark:bg-zinc-800/90"
              >
                <RefreshCw className="size-3 text-muted-foreground" />
                <span>Ganti</span>
              </button>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 text-xs min-[420px]:grid-cols-2">
              <div className="flex items-start gap-2 min-w-0">
                <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Alamat Sambungan
                  </p>
                  <p className="mt-0.5 leading-snug font-medium text-foreground break-words">
                    {pratinjau.alamat}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2 min-w-0">
                <Tag className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Golongan Tarif
                  </p>
                  <p className="mt-0.5 truncate font-mono font-medium text-foreground">
                    {pratinjau.tarifGolongan?.kategori ?? "Tarif Standar"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {cariError && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-red-500/30 bg-red-500/8 p-3.5 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-red-600 dark:text-red-400" />
            <p className="font-semibold">{cariError}</p>
          </div>
        )}

        {/* Info Kirim Ulang bila Laporan Sebelumnya Ditolak */}
        {pratinjau && perluKirimUlang && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs">
            <p className="font-bold text-amber-800 dark:text-amber-200">
              Laporan periode {formatPeriode(pratinjau.periodeBerjalan)} perlu
              dikirim ulang
              {pratinjau.alasanDitolak ? `: ${pratinjau.alasanDitolak}` : "."}
            </p>
            <p className="mt-1 leading-relaxed text-amber-800/90 dark:text-amber-300/90">
              Silakan ambil foto ulang yang lebih jelas dan masukkan angka hitam
              meteran di bawah.
            </p>
          </div>
        )}

        {/* Kondisi Sudah Lapor Bulan Ini (Terkunci 1x per Periode) */}
        {pratinjau?.sudahLaporBulanIni &&
          !perluKirimUlang &&
          (() => {
            const kode = kodeStatusLaporanMandiri(
              pratinjau.statusLaporanBulanIni ?? "PENDING"
            )
            const statusInfo = statusLaporanMandiriWarga(
              pratinjau.statusLaporanBulanIni ?? "PENDING"
            )
            return (
              <div className="space-y-4 rounded-2xl border border-border/85 bg-muted/25 p-4 dark:border-white/10 dark:bg-zinc-900/50">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
                  <div>
                    <p className="text-xs font-bold text-foreground sm:text-sm">
                      Laporan {formatPeriode(pratinjau.periodeBerjalan)} Telah
                      Tercatat
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {pratinjau.laporanBulanIni?.createdAt
                        ? `Dikirim ${formatWaktu(pratinjau.laporanBulanIni.createdAt)} WIB`
                        : "Tersimpan dalam sistem verifikasi Cater"}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] font-semibold shadow-2xs",
                      statusInfo.badgeClass
                    )}
                  >
                    <span
                      className={cn("size-1.5 rounded-full", statusInfo.dotClass)}
                    />
                    {statusInfo.label}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-border/80 bg-card p-3">
                    <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Stand Dilaporkan
                    </p>
                    <p className="mt-1 font-mono text-lg font-bold text-foreground">
                      {pratinjau.laporanBulanIni?.standDilaporkan.toLocaleString(
                        "id-ID"
                      ) ?? "—"}{" "}
                      <span className="text-xs font-normal text-muted-foreground">
                        m³
                      </span>
                    </p>
                  </div>

                  <div className="rounded-xl border border-border/80 bg-card p-3">
                    <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Tahap Rekening
                    </p>
                    <p className="mt-1.5 text-xs font-semibold text-foreground">
                      {kode === "DIGUNAKAN"
                        ? "Disahkan untuk tagihan"
                        : "Dalam verifikasi petugas"}
                    </p>
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Pelaporan mandiri dibatasi{" "}
                  <strong className="text-foreground">
                    1 kali per periode
                  </strong>{" "}
                  demi akurasi penerbitan rekening.
                </p>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <TombolUtama
                    asChild
                    size="lg"
                    className="h-11 w-full rounded-xl bg-[#0070f3] text-xs font-semibold text-white hover:bg-[#0060df] sm:flex-1 sm:text-sm"
                  >
                    <Link
                      href={`/lapor-meter?tab=cek&nomor=${encodeURIComponent(pratinjau.nomorLangganan)}`}
                    >
                      <span>Lihat Detail &amp; Foto Bukti</span>
                      <ArrowRight className="size-4" />
                    </Link>
                  </TombolUtama>

                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    className="h-11 w-full rounded-xl px-4 text-xs font-semibold sm:w-auto sm:text-sm"
                    onClick={reset}
                  >
                    Lapor Nomor Lain
                  </Button>
                </div>
              </div>
            )
          })()}
      </div>

      {/* STEP 2 & 3: INPUT ODOMETER, KAMERA FISIK & KONTAK PELAPOR */}
      {pratinjau && (!pratinjau.sudahLaporBulanIni || perluKirimUlang) && (
        <div className="space-y-4 pt-1">
          {/* Blok Pembacaan Angka Meter + Live Digital Odometer */}
          <div className="space-y-2.5 rounded-2xl border border-border/80 bg-muted/20 p-3.5 sm:p-4 dark:border-white/8 dark:bg-zinc-900/40">
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor="standDilaporkan"
                className="text-xs font-bold tracking-tight text-foreground sm:text-sm"
              >
                1. Angka Stand Meter (m³)
              </Label>
              <span className="font-mono text-[10.5px] font-medium text-muted-foreground">
                Tanpa desimal
              </span>
            </div>

            <OdometerMeterDigital nilaiStand={standInput} />

            <div className="relative pt-0.5">
              <Input
                id="standDilaporkan"
                value={standInput}
                onChange={(e) =>
                  setStandInput(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                inputMode="numeric"
                placeholder="Ketik angka hitam (cth: 1428)"
                size="lg"
                className="h-12 rounded-xl border-border/90 bg-card pr-14 font-mono text-base font-bold tracking-wider tabular-nums shadow-2xs focus-visible:border-[#0070f3] focus-visible:ring-[#0070f3]/20 sm:text-lg dark:bg-zinc-900"
              />
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
                <span className="rounded-lg border border-border/80 bg-muted/70 px-2 py-0.5 font-mono text-xs font-bold text-foreground">
                  m³
                </span>
              </span>
            </div>
          </div>

          {/* Blok Kamera Viewfinder */}
          <div className="rounded-2xl border border-border/80 bg-muted/20 p-3.5 sm:p-4 dark:border-white/8 dark:bg-zinc-900/40">
            <PemilihFoto
              previewUrl={fotoPreviewUrl}
              onPilih={pilihFoto}
              onHapus={hapusFoto}
              onError={setKirimError}
              label="2. Bukti Foto Meteran"
              deskripsi="Foto wajib memperlihatkan angka pada dial meteran dengan jelas."
              disabled={kirimPending}
              mode="isi"
              dualKamera
            />
          </div>

          {/* Blok Identitas Pelapor (Auto-Remembered) */}
          <div className="space-y-2.5 rounded-2xl border border-border/80 bg-muted/20 p-3.5 sm:p-4 dark:border-white/8 dark:bg-zinc-900/40">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-xs font-bold tracking-tight text-foreground sm:text-sm">
                3. Kontak Pelapor
              </Label>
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
                  aria-label="Nama lengkap pelapor"
                  placeholder="Nama lengkap pelapor"
                  value={namaPelapor}
                  onChange={(e) => setNamaPelapor(e.target.value)}
                  size="lg"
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
                  aria-label="Nomor WhatsApp aktif pelapor"
                  placeholder="08xxxxxxxxxx (WhatsApp)"
                  value={nomorPelapor}
                  onChange={(e) =>
                    setNomorPelapor(
                      e.target.value.replace(/\D/g, "").slice(0, 14)
                    )
                  }
                  inputMode="tel"
                  size="lg"
                  className="h-11.5 rounded-xl border-border/85 bg-card pl-9 font-mono text-sm shadow-2xs dark:bg-zinc-900"
                />
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Digunakan verifikator bila diperlukan konfirmasi bacaan meter.
            </p>
          </div>
        </div>
      )}

      {kirimError && (
        <Alert variant="destructive" className="rounded-2xl">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription className="text-xs font-medium">
            {kirimError}
          </AlertDescription>
        </Alert>
      )}

      {pratinjau && (!pratinjau.sudahLaporBulanIni || perluKirimUlang) && (
        <div className="space-y-2.5 pt-1">
          <TombolUtama
            onClick={kirim}
            disabled={kirimPending}
            nonaktif={!bisaLapor}
            className="android-pressable h-12.5 w-full rounded-2xl bg-[#0070f3] text-sm font-semibold text-white shadow-[0_8px_20px_-4px_rgba(0,112,243,0.48)] transition-all hover:bg-[#0060df]"
          >
            {kirimPending ? (
              <Spinner className="size-4" />
            ) : (
              <Upload className="size-4" />
            )}
            <span>
              {kirimPending
                ? "Mengirim Laporan…"
                : perluKirimUlang
                  ? "Kirim Ulang Laporan Meter"
                  : "Kirim Laporan ke Verifikator"}
            </span>
          </TombolUtama>

          <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-muted-foreground">
            <ShieldCheck className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>
              Terlindungi &amp; diverifikasi petugas Cater PERUMDA Tirtawening
            </span>
          </p>
        </div>
      )}
    </div>
  )
}
