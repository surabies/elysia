import type { Metadata } from "next"
import Link from "next/link"
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Clock,
  Mail,
  MapPin,
  MessageSquareWarning,
  Phone,
  PhoneCall,
  ShieldAlert,
} from "lucide-react"
import { Bagian, HalamanInfo } from "@/components/shared/HalamanInfo"
import { RUTE } from "@/config/site"
import {
  pengaturanService,
  DEFAULT_KONTAK_LAYANAN,
  DEFAULT_PROFIL_PERUSAHAAN,
} from "@/server/services/pengaturan/pengaturan.service"

export const metadata: Metadata = {
  title: "Kontak & Kantor Cabang",
  description:
    "Saluran komunikasi resmi Call Center 24 jam, WhatsApp layanan, alamat kantor pusat, serta daftar kantor pelayanan cabang wilayah PERUMDA Tirtawening Kota Bandung.",
}
export const dynamic = "force-dynamic"

export default async function KontakPage() {
  const [kontak, profil] = await Promise.all([
    pengaturanService.getPengaturan("kontak_layanan", DEFAULT_KONTAK_LAYANAN),
    pengaturanService.getPengaturan(
      "profil_perusahaan",
      DEFAULT_PROFIL_PERUSAHAAN
    ),
  ])

  const kartuKontakUtama = [
    {
      label: "Kantor Pusat",
      isi: kontak.kantorPusat.alamat,
      icon: Building2,
      sub: "Layanan administrasi & pengaduan terpadu",
    },
    {
      label: "Call Center 24 Jam",
      isi: kontak.kantorPusat.callCenter,
      icon: Phone,
      sub: "Siaga pelaporan gangguan & darurat pipa",
      href: "tel:0222509030",
      cta: "Panggil Langsung",
    },
    {
      label: "WhatsApp Layanan",
      isi: kontak.kantorPusat.whatsapp,
      icon: PhoneCall,
      sub: "Konsultasi pelanggan & kirim bukti aduan",
      href: `https://wa.me/62${kontak.kantorPusat.whatsapp.replace(/\D/g, "").replace(/^0/, "")}`,
      cta: "Kirim Pesan WhatsApp",
      isExternal: true,
    },
    {
      label: "Email Resmi",
      isi: kontak.kantorPusat.email,
      icon: Mail,
      sub: "Surat dinas & korespondensi resmi",
      href: `mailto:${kontak.kantorPusat.email}`,
      cta: "Kirim Email",
    },
    {
      label: "Jam Layanan Loket",
      isi: kontak.kantorPusat.jamLayanan,
      icon: Clock,
      sub: "Loket kasir & pelayanan pelanggan langsung",
    },
  ]

  return (
    <HalamanInfo
      judul="Kontak &amp; Kantor Cabang"
      deskripsi={`Pusat komunikasi resmi dan jaringan kantor pelayanan wilayah ${profil.nama} di seluruh Kota Bandung.`}
      actions={
        <Link
          href={RUTE.pengaduan}
          className="android-pressable inline-flex h-9 items-center gap-1.5 rounded-xl bg-foreground px-4 text-xs font-semibold text-background shadow-2xs transition-opacity hover:opacity-90 md:rounded-lg"
        >
          <MessageSquareWarning className="size-3.5" />
          <span>Pengaduan Online</span>
        </Link>
      }
    >
      {/* 1. SALURAN KOMUNIKASI UTAMA */}
      <Bagian
        judul="Saluran Komunikasi Utama"
        subjudul="Hubungi kanal resmi kantor pusat kami untuk informasi rekening, konsultasi pasang baru, maupun laporan gangguan."
      >
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {kartuKontakUtama.map((k, idx) => {
            const Icon = k.icon
            return (
              <div
                key={idx}
                className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-4 shadow-2xs transition-colors hover:border-foreground/20 sm:p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="flex size-8.5 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/85">
                      <Icon className="size-4" />
                    </span>
                    <span className="rounded-md border border-border/75 bg-background/75 px-2 py-0.5 font-mono text-[10px] font-medium text-muted-foreground">
                      Kanal Resmi
                    </span>
                  </div>
                  <div>
                    <h3 className="font-mono text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      {k.label}
                    </h3>
                    <p className="mt-1 text-sm leading-snug font-semibold text-foreground sm:text-[15px]">
                      {k.isi}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {k.sub}
                    </p>
                  </div>
                </div>

                {k.href ? (
                  <div className="mt-4 border-t border-border/70 pt-3">
                    <a
                      href={k.href}
                      target={k.isExternal ? "_blank" : undefined}
                      rel={k.isExternal ? "noopener noreferrer" : undefined}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground transition-colors hover:text-[#0070f3] dark:hover:text-sky-400"
                    >
                      <span>{k.cta || "Hubungi"}</span>
                      {k.isExternal ? (
                        <ArrowUpRight className="size-3.5" />
                      ) : (
                        <ArrowRight className="size-3.5" />
                      )}
                    </a>
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </Bagian>

      {/* 2. JARINGAN KANTOR CABANG / PELAYANAN WILAYAH */}
      <Bagian
        judul="Jaringan Kantor Pelayanan Wilayah"
        subjudul="Kunjungi kantor cabang operasional terdekat sesuai pembagian wilayah pelayanan domisili Anda."
      >
        <div className="grid grid-cols-1 gap-3.5 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
          {kontak.kantorCabang.map((c, idx) => (
            <div
              key={c.id || idx}
              className="flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-4 shadow-2xs transition-colors hover:border-foreground/20 sm:p-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md border border-border/80 bg-muted/60 px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                    {c.wilayah || `Wilayah ${idx + 1}`}
                  </span>
                  <span className="font-mono text-[10.5px] text-muted-foreground">
                    Kantor Cabang
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-semibold tracking-tight text-foreground">
                    {c.nama}
                  </h3>
                  <p className="mt-1.5 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                    <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                    <span>{c.alamat}</span>
                  </p>
                </div>

                <div className="space-y-1.5 rounded-xl border border-border/70 bg-background/75 p-2.5 font-mono text-xs dark:bg-muted/15">
                  <div className="flex items-center gap-2">
                    <Phone className="size-3 shrink-0 text-muted-foreground" />
                    <span className="font-semibold text-foreground">
                      {c.kontak}
                    </span>
                  </div>
                  {c.jamLayanan ? (
                    <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                      <Clock className="size-3 shrink-0 text-muted-foreground" />
                      <span>{c.jamLayanan}</span>
                    </div>
                  ) : null}
                </div>
              </div>

              {c.keterangan ? (
                <div className="mt-3.5 border-t border-border/70 pt-3 text-[11px] leading-relaxed text-muted-foreground">
                  <strong className="font-semibold text-foreground">
                    Cakupan:
                  </strong>{" "}
                  {c.keterangan}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </Bagian>

      {/* 3. BANNER TANGGAP DARURAT KEBOCORAN 24 JAM */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:flex-row sm:items-center sm:p-5">
        <div className="flex items-start gap-3.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400">
            <ShieldAlert className="size-4.5" />
          </span>
          <div className="space-y-1">
            <h3 className="text-xs font-semibold tracking-tight text-foreground sm:text-sm">
              Layanan Tanggap Darurat Pipa Bocor &amp; Aliran Mati 24 Jam
            </h3>
            <p className="max-w-3xl text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
              {kontak.daruratPipa ||
                "Menemukan pipa distribusi bocor di jalan umum atau aliran air padam mendadak? Tim Reaksi Cepat (TRC) lapangan kami siaga 24 jam nonstop."}
            </p>
          </div>
        </div>

        <Link
          href={RUTE.pengaduan}
          className="android-pressable inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-foreground px-4 text-xs font-semibold text-background shadow-2xs transition-opacity hover:opacity-90 md:rounded-lg"
        >
          <span>Sampaikan Aduan Cepat</span>
          <ArrowRight className="size-3.5" />
        </Link>
      </div>
    </HalamanInfo>
  )
}
