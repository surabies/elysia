import type { Metadata } from "next"
import Link from "next/link"
import {
  AlertCircle,
  ArrowRight,
  Clock,
  MapPin,
} from "lucide-react"
import { Bagian, HalamanInfo } from "@/components/shared/HalamanInfo"
import { RUTE } from "@/config/site"
import {
  pengaturanService,
  DEFAULT_INFO_GANGGUAN,
  DEFAULT_PROFIL_PERUSAHAAN,
} from "@/server/services/pengaturan/pengaturan.service"

export const metadata: Metadata = {
  title: "Info Gangguan & Pemeliharaan Air",
  description:
    "Pemantauan jadwal pemeliharaan berkala, status perbaikan kebocoran pipa, dan estimasi normalisasi pasokan air minum PERUMDA Tirtawening Kota Bandung.",
}
export const dynamic = "force-dynamic"

export default async function InfoGangguanPage() {
  const [data, profil] = await Promise.all([
    pengaturanService.getPengaturan("info_gangguan", DEFAULT_INFO_GANGGUAN),
    pengaturanService.getPengaturan(
      "profil_perusahaan",
      DEFAULT_PROFIL_PERUSAHAAN
    ),
  ])

  return (
    <HalamanInfo
      badge="Status Jaringan & Pemeliharaan"
      judul="Informasi Gangguan &amp; Pemeliharaan Air"
      deskripsi={`Pemantauan status penanganan teknis kebocoran pipa, pemeliharaan berkala, dan normalisasi pasokan air ${profil.nama}.`}
      actions={
        <Link
          href={RUTE.pengaduan}
          className="android-pressable inline-flex h-9 items-center gap-1.5 rounded-xl bg-foreground px-4 text-xs font-semibold text-background shadow-2xs transition-opacity hover:opacity-90 md:rounded-lg"
        >
          <AlertCircle className="size-3.5" />
          <span>Laporkan Gangguan Air</span>
        </Link>
      }
    >
      {/* 1. DAFTAR PEKERJAAN & STATUS PENANGANAN */}
      <Bagian
        judul="Jadwal &amp; Status Penanganan Lapangan Terkini"
        subjudul="Informasi wilayah terdampak perbaikan dan perkiraan waktu pemulihan aliran air minum."
      >
        <div className="grid grid-cols-1 gap-3.5 sm:gap-4 lg:grid-cols-2">
          {data.daftarGangguan.map((g) => {
            const isSelesai = g.status === "Selesai"
            return (
              <div
                key={g.id}
                className="flex flex-col justify-between space-y-4 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs transition-colors hover:border-foreground/20 sm:p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        isSelesai
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                      }`}
                    >
                      <span
                        className={`size-1.5 rounded-full bg-current ${
                          !isSelesai ? "animate-pulse" : ""
                        }`}
                      />
                      <span>{g.status}</span>
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      ID: {g.id}
                    </span>
                  </div>

                  <div>
                    <h3 className="flex items-start gap-2 text-sm leading-snug font-semibold tracking-tight text-foreground sm:text-base">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      <span>{g.wilayah}</span>
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                      {g.penyebab}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 font-mono text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="size-3.5 text-muted-foreground" />
                    <span>Perkiraan Normal: {g.perkiraan}</span>
                  </span>
                  {g.tanggal ? <span>{g.tanggal}</span> : null}
                </div>
              </div>
            )
          })}
        </div>
      </Bagian>

      {/* 2. BANNER LAPOR GANGGUAN BARU */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:flex-row sm:items-center sm:p-5">
        <div className="space-y-1">
          <h3 className="text-xs font-semibold tracking-tight text-foreground sm:text-sm">
            Wilayah Anda Mengalami Gangguan yang Belum Tercantum?
          </h3>
          <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
            Sampaikan laporan gangguan beserta titik lokasi Anda agar segera
            diverifikasi dan ditindaklanjuti regu lapangan.
          </p>
        </div>
        <Link
          href={RUTE.pengaduan}
          className="android-pressable inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-foreground px-4 text-xs font-semibold text-background shadow-2xs transition-opacity hover:opacity-90 md:rounded-lg"
        >
          <span>Buat Laporan Aduan</span>
          <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </HalamanInfo>
  )
}
