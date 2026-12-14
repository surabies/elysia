import type { Metadata } from "next"
import Link from "next/link"
import {
  ArrowRight,
  CheckCircle2,
  FileCheck,
  Info,
  MapPin,
  Wrench,
} from "lucide-react"
import { HalamanInfo } from "@/components/shared/HalamanInfo"
import { RUTE } from "@/config/site"
import {
  pengaturanService,
  DEFAULT_SYARAT_PASANG_BARU,
  DEFAULT_PROFIL_PERUSAHAAN,
} from "@/server/services/pengaturan/pengaturan.service"

export const metadata: Metadata = {
  title: "Pasang Sambungan Baru",
  description:
    "Persyaratan berkas dokumen, ketentuan teknis jaringan pipa, dan alur resmi pemasangan sambungan air minum baru PERUMDA Tirtawening Kota Bandung.",
}
export const dynamic = "force-dynamic"

export default async function PasangBaruPage() {
  const [syarat, profil] = await Promise.all([
    pengaturanService.getPengaturan(
      "syarat_pasang_baru",
      DEFAULT_SYARAT_PASANG_BARU
    ),
    pengaturanService.getPengaturan(
      "profil_perusahaan",
      DEFAULT_PROFIL_PERUSAHAAN
    ),
  ])

  return (
    <HalamanInfo
      badge="Layanan Sambungan Baru"
      judul={syarat.judul || "Pasang Sambungan Baru"}
      deskripsi={
        syarat.deskripsi ||
        `Prosedur, persyaratan berkas, dan tahapan resmi pemasangan sambungan air perpipaan baru ${profil.nama}.`
      }
      actions={
        <Link
          href={RUTE.kontak}
          className="android-pressable inline-flex h-9 items-center gap-1.5 rounded-xl bg-foreground px-4 text-xs font-semibold text-background shadow-2xs transition-opacity hover:opacity-90 md:rounded-lg"
        >
          <MapPin className="size-3.5" />
          <span>Kantor Pelayanan Wilayah</span>
        </Link>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Kolom Kiri: Persyaratan Dokumen & Ketentuan Jarak Pipa (5 kolom) */}
        <div className="space-y-4 sm:space-y-5 lg:col-span-5">
          <div className="space-y-4 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-6">
            <div className="flex items-center gap-2.5 border-b border-border/70 pb-3.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/85">
                <FileCheck className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
                  Persyaratan Berkas Dokumen
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Siapkan kelengkapan berikut sebelum mengajukan pendaftaran
                </p>
              </div>
            </div>

            <ul className="space-y-2.5">
              {syarat.syaratDokumen.map((s, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-background/75 px-3.5 py-2.5 text-xs leading-relaxed text-foreground dark:bg-muted/15"
                >
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>

          {syarat.catatanPenting ? (
            <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-5">
              <div className="flex items-start gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/85">
                  <Info className="size-4" />
                </span>
                <div className="space-y-1">
                  <h3 className="text-xs font-semibold tracking-tight text-foreground sm:text-[13px]">
                    Ketentuan Jarak Pipa Retikulasi
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {syarat.catatanPenting}
                  </p>
                </div>
              </div>
            </div>
          ) : null}
        </div>

        {/* Kolom Kanan: Alur Tahapan Pemasangan & Bantuan Kantor Cabang (7 kolom) */}
        <div className="space-y-4 sm:space-y-5 lg:col-span-7">
          <div className="space-y-4 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-6">
            <div className="flex items-center gap-2.5 border-b border-border/70 pb-3.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/85">
                <Wrench className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
                  Alur &amp; Tahapan Pelaksanaan Pemasangan
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Prosedur resmi dari registrasi berkas hingga aktivasi meter air
                </p>
              </div>
            </div>

            <ol className="space-y-0 pt-1">
              {syarat.alurTahapan.map((a, idx) => (
                <li
                  key={idx}
                  className="relative flex gap-3.5 pb-5 last:pb-0"
                >
                  {idx < syarat.alurTahapan.length - 1 ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-6 left-3 h-[calc(100%-1.1rem)] w-px bg-border/80"
                    />
                  ) : null}
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border/85 bg-muted/55 font-mono text-[11px] font-semibold text-foreground">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1 pt-0.5">
                    <h3 className="text-xs font-semibold tracking-tight text-foreground sm:text-sm">
                      {a.judul}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                      {a.isi}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* Kartu Bantuan Kantor Wilayah & Estimasi Tarif */}
          <div className="flex flex-col justify-between gap-3.5 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:flex-row sm:items-center sm:p-5">
            <div className="space-y-0.5">
              <h3 className="text-xs font-semibold tracking-tight text-foreground sm:text-sm">
                Ingin Mengunjungi Kantor Pelayanan Terdekat?
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Lihat alamat loket pendaftaran, nomor telepon wilayah, dan jam
                layanan resmi di Kota Bandung.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Link
                href={RUTE.tarifAir}
                className="android-pressable inline-flex h-8.5 items-center justify-center rounded-xl border border-border/85 bg-background/80 px-3 text-xs font-medium text-foreground transition-colors hover:border-foreground/25 hover:bg-muted/60 md:rounded-lg"
              >
                Golongan Tarif
              </Link>
              <Link
                href={RUTE.kontak}
                className="android-pressable inline-flex h-8.5 items-center justify-center gap-1.5 rounded-xl bg-foreground px-3.5 text-xs font-semibold text-background shadow-2xs transition-opacity hover:opacity-90 md:rounded-lg"
              >
                <span>Kantor Cabang</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </HalamanInfo>
  )
}
