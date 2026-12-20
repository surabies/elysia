// src/components/layout/page/MenuPage.tsx
//
// Halaman TEMPLATE untuk menu yang modulnya belum dibangun.
// Satu komponen ini dipakai banyak route: cukup kirim `href` menu-nya, judul
// dan breadcrumb diambil otomatis dari `config/Navigasi.ts`.
//
// Contoh pemakaian (app/(dashboard)/jaringan/aset/page.tsx):
//
//   export default function Page() {
//     return <MenuPage href="/jaringan/aset" />
//   }
//
// Jika `href` tidak terdaftar di menu, akan tampil halaman 404.
//
// Saat modul sudah siap, JANGAN edit file ini. Buat halaman sungguhan di
// route-nya dan ganti pemakaian <MenuPage /> di route tersebut.

import { notFound } from "next/navigation"

import { findNavItem } from "@/config/navigasi"
import { PageContainer } from "./PageContainer"

export function MenuPage({
  href,
  className,
}: {
  href: string
  className?: string
}) {
  const found = findNavItem(href)
  if (!found) notFound() // notFound() bertipe `never`, jadi `found` aman di bawah

  // group : Direktorat tempat halaman berada
  // item  : halaman yang sedang dibuka
  const { item } = found

  return (
    <PageContainer className={className}>
      {/* Banner status eksplisit — tidak menampilkan angka atau data palsu */}
      <div className="mb-6 rounded-lg border border-(--ds-blue-300) bg-(--ds-blue-100) p-4 text-copy-13 text-(--ds-blue-900) sm:mb-6 sm:p-5 dark:border-(--ds-blue-400) dark:bg-(--ds-blue-100) dark:text-(--ds-blue-900)">
        <p className="text-label-14 font-semibold">Modul belum tersedia</p>
        <p className="mt-1 text-copy-13">
          Halaman ini belum memiliki workflow operasional atau sumber data
          yang terverifikasi. Tidak ada data pelanggan, wilayah, atau transaksi
          yang ditampilkan sebagai hasil nyata.
        </p>
      </div>
    </PageContainer>
  )
}
