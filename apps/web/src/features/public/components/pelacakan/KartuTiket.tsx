import {
  AlertTriangle,
  CircleUser,
  Clock,
  ImageIcon,
  MapPin,
  Star,
  Video,
} from "lucide-react"
import { BingkaiFoto } from "@/components/BingkaiFoto"
import { BingkaiVideo } from "@/components/BingkaiVideo"
import type { StatusTiket } from "../../lib/api"
import {
  formatSisaWaktu,
  formatWaktu,
  LABEL_JENIS_PENGADUAN,
  statusPengaduanWarga,
  urlVideoTeroptimasi,
} from "../../lib/format"
import { cn } from "@/lib/utils"
import { Linimasa } from "./Linimasa"
import { AksiPelapor } from "./AksiPelapor"

function KartuMeta({
  ikon: Ikon,
  label,
  children,
}: {
  ikon: React.ElementType
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-2xl border border-border/80 bg-muted/30 p-3 dark:border-white/8 dark:bg-zinc-900/45">
      <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-card text-muted-foreground shadow-2xs dark:bg-zinc-800">
        <Ikon className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
          {label}
        </p>
        <div className="mt-0.5 text-xs font-medium text-foreground">
          {children}
        </div>
      </div>
    </div>
  )
}

export function KartuTiket({
  tiket,
  onPerbarui,
}: {
  tiket: StatusTiket
  onPerbarui: () => void
}) {
  const status = statusPengaduanWarga(tiket.status)
  const { sla } = tiket

  return (
    <div className="space-y-4">
      {/* Header Ringkasan Tiket */}
      <div className="rounded-2xl border border-border/85 bg-muted/25 p-4 dark:border-white/10 dark:bg-zinc-900/50">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
          <span className="text-[11px] font-semibold text-muted-foreground">
            {LABEL_JENIS_PENGADUAN[tiket.jenis] ?? tiket.jenis}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-2xs",
              status.badgeClass
            )}
          >
            <span className={cn("size-1.5 rounded-full", status.dotClass)} />
            {status.label}
          </span>
        </div>

        <h3 className="text-sm font-bold tracking-tight text-foreground sm:text-base">
          {tiket.judul}
        </h3>
        {tiket.deskripsi && tiket.deskripsi !== "-" ? (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {tiket.deskripsi}
          </p>
        ) : null}
        <p className="mt-2 font-mono text-[10.5px] text-muted-foreground">
          Dilaporkan {formatWaktu(tiket.createdAt)} WIB
        </p>
      </div>

      {/* Peringatan Keterlambatan SLA */}
      {sla.melanggar && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-600 dark:text-red-400" />
          <p className="leading-relaxed">
            Penanganan tiket ini melewati target SLA (
            <strong>{formatSisaWaktu(sla.sisaMenit)}</strong>). Laporan Anda
            tetap dalam antrean prioritas petugas.
          </p>
        </div>
      )}

      {sla.terjeda && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-violet-500/30 bg-violet-500/10 p-3.5 text-xs text-violet-800 dark:text-violet-300">
          <Clock className="mt-0.5 size-4 shrink-0 text-violet-600 dark:text-violet-400" />
          <p className="leading-relaxed">
            Petugas sedang menunggu tanggapan Anda. Hitungan waktu SLA dijeda
            hingga Anda memberikan konfirmasi.
          </p>
        </div>
      )}

      {/* Grid Metadata Penanganan */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {sla.targetSelesaiAt && (
          <KartuMeta ikon={Clock} label="Target Penanganan (SLA)">
            <p className="font-mono font-semibold">
              {formatWaktu(sla.targetSelesaiAt)} WIB
            </p>
            {!["SELESAI", "DITUTUP", "DITOLAK"].includes(tiket.status) &&
              sla.sisaMenit !== null && (
                <p
                  className={cn(
                    "mt-0.5 text-[11px]",
                    sla.melanggar ? "text-red-600 dark:text-red-400" : "text-muted-foreground"
                  )}
                >
                  {formatSisaWaktu(sla.sisaMenit)}
                </p>
              )}
          </KartuMeta>
        )}

        <KartuMeta ikon={CircleUser} label="Petugas Penanggung Jawab">
          {tiket.ditugaskanKe?.name ? (
            <p className="font-semibold">{tiket.ditugaskanKe.name}</p>
          ) : (
            <p className="text-muted-foreground">
              Menunggu penugasan regu lapangan
            </p>
          )}
        </KartuMeta>

        {tiket.alamatKejadian && (
          <KartuMeta ikon={MapPin} label="Lokasi Kejadian">
            <p className="leading-snug">{tiket.alamatKejadian}</p>
          </KartuMeta>
        )}

        {tiket.ratingKepuasan !== null && (
          <KartuMeta ikon={Star} label="Penilaian Anda">
            <p className="inline-flex items-center gap-1 font-mono font-bold">
              <span>{tiket.ratingKepuasan} / 5</span>
              <Star className="size-3.5 fill-amber-400 text-amber-400" />
            </p>
          </KartuMeta>
        )}
      </div>

      {/* Bukti Media */}
      {(tiket.fotoUrl || tiket.videoUrl) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {tiket.fotoUrl && (
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <ImageIcon className="size-3.5 text-[#0070f3] dark:text-sky-400" />
                <span>Foto Bukti</span>
              </p>
              <div className="overflow-hidden rounded-2xl border border-border bg-neutral-950">
                <BingkaiFoto
                  src={tiket.fotoUrl}
                  alt="Foto bukti pengaduan"
                  rasio="16/9"
                />
              </div>
            </div>
          )}
          {tiket.videoUrl && (
            <div className="space-y-1.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Video className="size-3.5 text-amber-500" />
                <span>Video Bukti</span>
              </p>
              <div className="overflow-hidden rounded-2xl border border-border bg-neutral-950">
                <BingkaiVideo
                  src={urlVideoTeroptimasi(tiket.videoUrl)!}
                  rasio="16/9"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {tiket.catatanPenyelesaian && (
        <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/8 p-3.5 text-xs">
          <p className="text-[10px] font-bold tracking-wider text-emerald-800 uppercase dark:text-emerald-300">
            Catatan Penyelesaian Petugas
          </p>
          <p className="mt-1 leading-relaxed text-foreground">
            {tiket.catatanPenyelesaian}
          </p>
        </div>
      )}

      {/* Hak Konfirmasi Warga */}
      <AksiPelapor
        nomorTiket={tiket.nomorTiket}
        bisaDinilai={tiket.bisaDinilai}
        bisaDibukaKembali={tiket.bisaDibukaKembali}
        onSelesai={onPerbarui}
      />

      {/* Linimasa Tindak Lanjut */}
      <div className="rounded-2xl border border-border/80 bg-muted/20 p-4 dark:border-white/8 dark:bg-zinc-900/40">
        <p className="mb-3.5 text-[10.5px] font-bold tracking-wider text-muted-foreground uppercase">
          Linimasa Tindak Lanjut
        </p>
        <Linimasa riwayat={tiket.riwayat} />
      </div>
    </div>
  )
}
