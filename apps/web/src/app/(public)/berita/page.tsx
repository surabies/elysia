import type { Metadata } from "next"
import Link from "next/link"
import { AlertTriangle, Calendar, Newspaper, User } from "lucide-react"
import { Bagian, HalamanInfo } from "@/components/shared/HalamanInfo"
import { RUTE } from "@/config/site"
import { filterPublishedNews } from "@/features/public/lib/publikasi"
import {
  pengaturanService,
  DEFAULT_BERITA_PENGUMUMAN,
  DEFAULT_PROFIL_PERUSAHAAN,
} from "@/server/services/pengaturan/pengaturan.service"

export const metadata: Metadata = {
  title: "Berita & Pengumuman",
  description:
    "Pusat publikasi berita resmi, siaran pers, dan pengumuman pelayanan air minum PERUMDA Tirtawening Kota Bandung.",
}
export const dynamic = "force-dynamic"

export default async function BeritaPage() {
  const [data, profil] = await Promise.all([
    pengaturanService.getPengaturan(
      "berita_pengumuman",
      DEFAULT_BERITA_PENGUMUMAN
    ),
    pengaturanService.getPengaturan(
      "profil_perusahaan",
      DEFAULT_PROFIL_PERUSAHAAN
    ),
  ])

  const daftar = filterPublishedNews(data.daftarBerita || [])
  const beritaUtama = daftar[0]
  const beritaLainnya = daftar.slice(1)

  return (
    <HalamanInfo
      judul="Berita &amp; Pengumuman"
      deskripsi={`Pusat publikasi kabar terkini, siaran pers, dan pengumuman operasional resmi ${profil.nama}.`}
      actions={
        <Link
          href={RUTE.infoGangguan}
          className="android-pressable inline-flex h-9 items-center gap-1.5 rounded-xl border border-border/85 bg-card px-3.5 text-xs font-medium text-foreground shadow-2xs transition-colors hover:border-foreground/25 hover:bg-muted/60 md:rounded-lg"
        >
          <AlertTriangle className="size-3.5 text-muted-foreground" />
          <span>Info Gangguan Terkini</span>
        </Link>
      }
    >
      {/* 1. BERITA UTAMA / SOROTAN */}
      {beritaUtama ? (
        <article className="space-y-3.5 rounded-2xl border border-border/80 bg-card p-5 shadow-2xs transition-colors hover:border-foreground/20 sm:space-y-4 sm:p-7">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-foreground px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-background uppercase">
              Sorotan Utama
            </span>
            {beritaUtama.tag ? (
              <span className="rounded-md border border-border/80 bg-muted/55 px-2 py-0.5 font-mono text-[10px] font-medium text-foreground/85">
                {beritaUtama.tag}
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
              <Calendar className="size-3" />
              <span>{beritaUtama.tanggal}</span>
            </span>
            {beritaUtama.penulis ? (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <span>·</span>
                <User className="size-3" />
                <span>{beritaUtama.penulis}</span>
              </span>
            ) : null}
          </div>

          <div className="space-y-2">
            <h2 className="max-w-4xl text-lg leading-snug font-bold tracking-tight text-foreground sm:text-2xl">
              {beritaUtama.judul}
            </h2>
            <p className="max-w-4xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {beritaUtama.ringkasan}
            </p>
          </div>
        </article>
      ) : (
        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-border/80 bg-card p-8 text-center shadow-2xs">
          <span className="flex size-9 items-center justify-center rounded-xl border border-border/75 bg-muted/60 text-muted-foreground">
            <Newspaper className="size-4.5" />
          </span>
          <p className="text-sm font-semibold text-foreground">
            Belum ada publikasi berita terbaru
          </p>
          <p className="max-w-md text-xs text-muted-foreground">
            Silakan periksa halaman Info Gangguan untuk memantau status
            pemeliharaan jaringan pipa terkini.
          </p>
        </div>
      )}

      {/* 2. DAFTAR BERITA LAINNYA */}
      {beritaLainnya.length > 0 ? (
        <Bagian
          judul="Arsip Publikasi &amp; Pengumuman Terkini"
          subjudul="Rangkuman informasi perkembangan layanan, program pelanggan, dan pemeliharaan infrastruktur air minum."
        >
          <div className="grid grid-cols-1 gap-3.5 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
            {beritaLainnya.map((b, idx) => (
              <article
                key={b.slug || idx}
                className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-4 shadow-2xs transition-colors hover:border-foreground/20 sm:p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 font-mono text-xs text-muted-foreground">
                    <span className="rounded-md border border-border/75 bg-muted/55 px-2 py-0.5 text-[10px] font-medium text-foreground/90">
                      {b.tag || "Pengumuman"}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px]">
                      <Calendar className="size-3" />
                      <span>{b.tanggal}</span>
                    </span>
                  </div>

                  <div>
                    <h3 className="line-clamp-2 text-sm leading-snug font-semibold tracking-tight text-foreground sm:text-base">
                      {b.judul}
                    </h3>
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                      {b.ringkasan}
                    </p>
                  </div>
                </div>

                {b.penulis ? (
                  <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <User className="size-3" />
                      <span>{b.penulis}</span>
                    </span>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </Bagian>
      ) : null}
    </HalamanInfo>
  )
}
