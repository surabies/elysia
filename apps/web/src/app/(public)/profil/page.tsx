import type { Metadata } from "next"
import Link from "next/link"
import {
  Building2,
  Compass,
  History,
  Newspaper,
  Phone,
  ShieldCheck,
  Target,
} from "lucide-react"
import { HalamanInfo } from "@/components/shared/HalamanInfo"
import { RUTE } from "@/config/site"
import {
  pengaturanService,
  DEFAULT_PROFIL_PERUSAHAAN,
} from "@/server/services/pengaturan/pengaturan.service"

export const metadata: Metadata = {
  title: "Profil & Sejarah Perusahaan",
  description:
    "Profil resmi, sejarah pelayanan air bersih, visi, misi strategis, dan tata kelola perusahaan PERUMDA Tirtawening Kota Bandung.",
}
export const dynamic = "force-dynamic"

export default async function ProfilPerusahaanPage() {
  const profil = await pengaturanService.getPengaturan(
    "profil_perusahaan",
    DEFAULT_PROFIL_PERUSAHAAN
  )

  return (
    <HalamanInfo
      judul={profil.nama || "Profil & Sejarah Perusahaan"}
      deskripsi={`Badan Usaha Milik Daerah (BUMD) pengelola pelayanan air minum perpipaan dan air limbah Kota Bandung${profil.tagline ? ` — ${profil.tagline}` : "."}`}
      actions={
        <>
          <Link
            href={RUTE.berita}
            className="android-pressable inline-flex h-9 items-center gap-1.5 rounded-xl border border-border/85 bg-card px-3.5 text-xs font-medium text-foreground shadow-2xs transition-colors hover:border-foreground/25 hover:bg-muted/60 md:rounded-lg"
          >
            <Newspaper className="size-3.5 text-muted-foreground" />
            <span>Berita Resmi</span>
          </Link>
          <Link
            href={RUTE.kontak}
            className="android-pressable inline-flex h-9 items-center gap-1.5 rounded-xl bg-foreground px-4 text-xs font-semibold text-background shadow-2xs transition-opacity hover:opacity-90 md:rounded-lg"
          >
            <Phone className="size-3.5" />
            <span>Kontak &amp; Cabang</span>
          </Link>
        </>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Kolom Kiri: Tentang Kami & Sejarah (7 kolom) */}
        <div className="space-y-4 sm:space-y-5 lg:col-span-7">
          <div className="space-y-3.5 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-6">
            <div className="flex items-center gap-2.5 border-b border-border/70 pb-3.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/85">
                <Building2 className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
                  Tentang Perusahaan
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Mandat pelayanan publik air minum dan sanitasi Kota Bandung
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed whitespace-pre-line text-muted-foreground sm:text-sm">
              {profil.tentang}
            </p>
          </div>

          <div className="space-y-3.5 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-6">
            <div className="flex items-center gap-2.5 border-b border-border/70 pb-3.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/85">
                <History className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
                  Sejarah &amp; Perjalanan Layanan
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Jejak pengelolaan infrastruktur air bersih warga Bandung
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed whitespace-pre-line text-muted-foreground sm:text-sm">
              {profil.sejarah}
            </p>
          </div>
        </div>

        {/* Kolom Kanan: Visi, Misi Strategis & Tata Kelola (5 kolom) */}
        <div className="space-y-4 sm:space-y-5 lg:col-span-5">
          {/* Kartu Visi */}
          <div className="space-y-3.5 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-7.5 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/85">
                  <Compass className="size-4" />
                </span>
                <span className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Visi Perusahaan
                </span>
              </div>
            </div>
            <blockquote className="border-l-2 border-[#0070f3] pl-3.5 text-sm leading-snug font-semibold text-foreground sm:text-base dark:border-sky-400">
              &ldquo;{profil.visi}&rdquo;
            </blockquote>
          </div>

          {/* Kartu Misi */}
          <div className="space-y-4 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-6">
            <div className="flex items-center gap-2.5 border-b border-border/70 pb-3.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/85">
                <Target className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-base">
                  Misi Strategis
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Pilar operasional peningkatan mutu layanan pelanggan
                </p>
              </div>
            </div>

            <ol className="space-y-2.5">
              {profil.misi.map((m, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 rounded-xl border border-border/70 bg-background/75 p-3 text-xs leading-relaxed text-muted-foreground dark:bg-muted/15"
                >
                  <span className="mt-0.5 flex size-5.5 shrink-0 items-center justify-center rounded-full border border-border/85 bg-card font-mono text-[10px] font-semibold text-foreground">
                    0{idx + 1}
                  </span>
                  <span>{m}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* Kartu Tata Kelola GCG */}
          <div className="flex items-start gap-3 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="size-4" />
            </span>
            <div className="space-y-0.5">
              <h3 className="text-xs font-semibold tracking-tight text-foreground">
                Tata Kelola Perusahaan Baik (GCG)
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Menjalankan prinsip transparansi, akuntabilitas, dan kepatuhan
                pelayanan publik dalam setiap proses pencatatan hingga penagihan.
              </p>
            </div>
          </div>
        </div>
      </div>
    </HalamanInfo>
  )
}
