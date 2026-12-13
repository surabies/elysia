import type { Metadata } from "next"
import { Camera, FileCheck2, KeyRound } from "lucide-react"
import { HalamanInfo } from "@/components/shared/HalamanInfo"

export const metadata: Metadata = {
  title: "Syarat & Ketentuan",
  description:
    "Ketentuan penggunaan layanan mandiri pelanggan pada portal resmi PERUMDA Tirtawening Kota Bandung.",
}

const KETENTUAN_LAYANAN = [
  {
    judul: "Penggunaan Layanan Mandiri",
    icon: FileCheck2,
    isi: "Dengan mengakses portal layanan publik ini, pengguna menyatakan bahwa setiap data, nomor sambungan, dan laporan yang dikirimkan (termasuk pelaporan angka meter mandiri maupun laporan gangguan jaringan pipa) adalah benar sesuai kondisi faktual di lapangan.",
  },
  {
    judul: "Verifikasi Pelaporan Stand Meter",
    icon: Camera,
    isi: "Pelaporan mandiri angka stand meter dibuka setiap tanggal 1 hingga tanggal 20. Foto fisik meter wajib memperlihatkan deret angka stand meter secara jelas dan terbaca. Laporan yang tidak jelas atau tidak sesuai pemeriksaan verifikator dapat disesuaikan berdasarkan ketentuan pencatatan resmi.",
  },
  {
    judul: "Keamanan & Kerahasiaan Akun",
    icon: KeyRound,
    isi: "Pengguna bertanggung jawab menjaga kerahasiaan kredensial akun masing-masing. Segera perbarui kata sandi atau hubungi saluran layanan resmi PERUMDA Tirtawening apabila ditemukan aktivitas akses yang tidak dikenali.",
  },
] as const

export default function SyaratKetentuanPage() {
  return (
    <HalamanInfo
      judul="Syarat &amp; Ketentuan"
      deskripsi="Ketentuan penggunaan portal pelayanan digital dan layanan mandiri pelanggan PERUMDA Tirtawening Kota Bandung."
    >
      <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-3">
        {KETENTUAN_LAYANAN.map((item, idx) => {
          const Icon = item.icon
          return (
            <section
              key={item.judul}
              className="space-y-3 rounded-2xl border border-border/80 bg-card p-4 shadow-2xs sm:p-6"
            >
              <div className="flex items-center justify-between border-b border-border/70 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/85">
                    <Icon className="size-4" />
                  </span>
                  <h2 className="text-sm font-semibold tracking-tight text-foreground">
                    {item.judul}
                  </h2>
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">
                  0{idx + 1}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                {item.isi}
              </p>
            </section>
          )
        })}
      </div>
    </HalamanInfo>
  )
}
