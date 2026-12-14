# Roadmap & Log Progres Penyempurnaan Mobile Web & PWA (Pre-Launch)

> **Tujuan Utama:** Menyempurnakan tampilan mobile aplikasi web & PWA publik (`apps/web`) PERUMDA Tirtawening Kota Bandung menjelang *launching* agar tampil, terasa, dan berfungsi sekelas aplikasi native iOS/Android flagship (*Fintech-Utility Quiet Luxury*), **sebelum** nantinya melangkah ke aplikasi native Expo (`apps/mobile-pelanggan`).

---

## 1. Prinsip Desain & Aturan baku yang Sudah Disepakati User (WAJIB DIIKUTI AGENT)

1. **Gaya Visual — *Fintech-Utility Quiet Luxury***:
   - Menggabungkan **Deep-Cobalt Fintech Header** (`from-[#051329] via-[#0a2348] to-[#0e366e]` di mobile `< lg`) dengan **Crisp Monochrome / Obsidian Surface Card** (`bg-card` di Light Mode, `dark:bg-[#111215]` di Dark Mode, border tipis 1px, kontras tinggi, tipografi Geist + `tabular-nums` monospasi).
   - **Layered Sheet Elevation (`-mt-7`)**: Tumpukan halus kartu form utama di atas bagian bawah *header* mobile di `HalamanPublik.tsx` **disengaja** (standar myBCA / Revolut / Apple Wallet untuk kedalaman spasial & penghematan ruang *above-the-fold*). **JANGAN DIUBAH.**
   - **Floating Frosted-Glass Bottom Dock (`MobileBottomNav.tsx`)**: Kapsul melayang minimalis dengan animasi *spring* (`motion/react` `layoutId`). **JANGAN menambahkan aksen garis cahaya di atas ikon atau ornamen berlebihan** — konsepnya sederhana, ringkas, namun terlihat mahal (*quiet luxury*).
2. **Keutuhan Tampilan Desktop (`lg+`)**:
   - Seluruh penyempurnaan mobile (`< md` / `< lg`) **tidak boleh merusak** tata letak arsitektural 2 kolom di layar Desktop (`lg+`).
3. **Memori Perangkat Fungsional (`localStorage` — `perangkat-pelanggan.ts`)**:
   - Aplikasi mengingat hingga 3 **Nomor Langganan** terakhir, **Nama & WhatsApp Pelapor**, serta hingga 3 **Nomor Tiket Pengaduan** terakhir di HP warga sebagai *quick-chip* 1 ketuk (SSR-safe, disinkronkan lintas komponen).
4. **Kepatuhan Kode (`AGENTS.md`)**:
   - Selalu cek panduan di `node_modules/next/dist/docs/` bila menyentuh API Next.js 16.
   - Hindari `setState` sinkron langsung di badan `useEffect` (gunakan `React.startTransition` atau event handler agar lolos aturan React Compiler `react-hooks/set-state-in-effect` tanpa warning).
   - Wajib lulus `bunx eslint` (0 error, 0 warning) dan `bun run typecheck` (`tsc --noEmit`) di `apps/web`.

---

## 2. Status Tahapan Pengerjaan

### [x] Tahap 0 — 3 Halaman Layanan Utama & Floating Bottom Dock *(SELESAI)*
Seluruh 3 halaman transaksi utama warga telah dirombak ke standar *Native Fintech Mobile*:
- **Shell & Navigasi Bawah**:
  - `apps/web/src/components/layout/LandingShell.tsx`: Menyembunyikan `SiteFooter` pada mobile (`max-md:hidden`) untuk `/cek-tagihan`, `/lapor-meter`, dan `/pengaduan-air` + ruang aman bawah `pb-[calc(5.25rem+env(safe-area-inset-bottom))]`.
  - `apps/web/src/components/layout/MobileBottomNav.tsx`: Floating frosted-glass capsule dock dengan *spring sliding active pill* bersih tanpa garis dekoratif di atas ikon.
  - `apps/web/src/features/public/components/HalamanPublik.tsx` & `PanduanMobileSheet.tsx`: Mode `mobileAppHero` dengan tombol kaca `"Panduan"` yang membuka *Native Bottom Sheet Drawer* (Vaul).
  - `apps/web/src/features/public/components/PillTabs.tsx`: Segmented control bergaya iOS/Android.
- **Memori Perangkat & Perbaikan API**:
  - `apps/web/src/features/public/lib/perangkat-pelanggan.ts`: Penyimpanan `SambunganTersimpan`, `KontakPelaporTersimpan`, dan `TiketTersimpan`.
  - `apps/web/src/features/public/lib/api.ts` & `format.ts`: Perbaikan bug `bisaKirimUlang`, `pemakaianM3` saat `PENDING`, pembacaan foto `FileReader` browser-safe, dan pemetaan status `PENDING`/`APPROVED`/`REJECTED`.
- **Lapor Meter (`/lapor-meter`)**:
  - `apps/web/src/app/(public)/lapor-meter/page.tsx`
  - `apps/web/src/features/public/components/LaporMeterFormulir.tsx` (Kartu Identitas Tunggal, *auto-remember* kontak)
  - `apps/web/src/features/public/components/OdometerMeterDigital.tsx` (*Live 5-digit black drum + 2 locked red decimal wheels*)
  - `apps/web/src/features/public/components/PemilihFoto.tsx` (Mode `dualKamera`: *Buka Kamera* `capture="environment"` vs *Pilih dari Galeri*, badge ukuran kompresi KB, *Foto Ulang*)
  - `apps/web/src/features/public/components/LaporMeterSukses.tsx` & `CekLaporanMeterFormulir.tsx` & `KartuLaporanMeter.tsx` (Struk digital, *3-Step Verification Stepper*, Web Share API).
- **Cek Tagihan (`/cek-tagihan`)**:
  - `apps/web/src/app/(public)/cek-tagihan/page.tsx`
  - `apps/web/src/features/public/components/CekTagihanFormulir.tsx` (Auto-search 11 digit, *quick-chip* sambungan tersimpan, *auto-collapse* ke kartu hasil)
  - `apps/web/src/features/public/components/hasil-tagihan/{index,Kepala,TabTagihan,TabRiwayat,TabInfo}.tsx` (Kartu rekening utama dengan tombol *Salin*, *Cara Bayar*, *Lapor Meter*, rincian biaya dengan total, dan grafik Recharts 6 bulan + rata-rata).
- **Pengaduan & Lacak Tiket (`/pengaduan-air`)**:
  - `apps/web/src/app/(public)/pengaduan-air/page.tsx`
  - `apps/web/src/features/public/components/PengaduanFormulir.tsx` (3 seksi terstruktur, *quick-fill* No. Langganan, struk tiket digital + *3-Step Progress* + Web Share)
  - `apps/web/src/features/public/components/LacakTiketFormulir.tsx` & `pelacakan/KartuTiket.tsx` (*Quick-chip* tiket tersimpan 1 ketuk, refresh status instan, metadata SLA & linimasa).

---

### [x] Tahap 1 — Penyempurnaan PWA Produksi *(SELESAI)*
Seluruh penyempurnaan PWA produksi telah selesai dan terverifikasi:
1. **Viewport & Safe-Area (`apps/web/src/app/layout.tsx`)**:
   - Menambahkan `viewportFit: 'cover'` agar layar iPhone ber-*Dynamic Island* merender penuh sampai area *home indicator* dalam mode *standalone PWA*.
   - Memperbaiki path ikon `/favicon/favicon.svg` (sebelumnya `/favicon.svg` 404) dan menyelaraskan `themeColor` (`#fafafa` light / `#09090b` dark).
2. **Sinkronisasi Manifest & Service Worker (`apps/web/src/app/manifest.ts`, `apps/web/public/site.webmanifest`, `apps/web/public/sw.js`)**:
   - Menyelaraskan warna latar & `theme_color` (`#fafafa`) serta path aset precache di `sw.js` (`tirtawening-pwa-v4`), membatasi caching hanya pada *same-origin* non-API/non-RSC, dan menambahkan listener `SKIP_WAITING` + notifikasi rilis versi baru.
3. **Banner & Bottom Sheet Instalasi PWA (`apps/web/src/components/pwa/PwaProvider.tsx`)**:
   - Memindahkan posisi *floating install capsule* di mobile ke atas `MobileBottomNav` (`bottom-[calc(4.9rem+env(safe-area-inset-bottom))]`) pada halaman yang memiliki Bottom Dock sehingga **tidak pernah menabrak/menutupi Bottom Dock**, serta membatasinya hanya pada rute publik (tidak bocor ke `/dashboard`).
   - Mengubah panduan instalasi di layar mobile menjadi **Native Bottom Sheet (`Drawer`)** lengkap dengan deteksi *in-app browser* (WhatsApp/Instagram/TikTok) serta panduan langkah-demi-langkah iOS Safari & Android Chrome.
4. **Halaman Offline Fungsional (`apps/web/src/app/(public)/offline/page.tsx` & `LandingShell.tsx`)**:
   - Mendesain ulang halaman `/offline` bergaya Native App dengan *Deep-Cobalt Header* + *Layered Sheet*, deteksi pemulihan sinyal otomatis (`online` event), tampilan **Nomor Langganan & Nomor Tiket Pengaduan yang tersimpan di perangkat** (`localStorage`) lengkap dengan tombol *Salin*, dan tombol panggilan langsung Call Center 24 Jam (`tel:0222509030`).

---

### [x] Tahap 2 — Penyempurnaan Halaman Pendukung Transaksi (`HalamanInfo.tsx`) *(SELESAI)*
Seluruh 10 halaman publik pendukung kini tampil menyatu penuh dengan bahasa visual *Native Fintech Mobile*:
1. **Navigasi Kembali Pintar (`apps/web/src/components/shared/TombolKembaliMobile.tsx`)**:
   - Menjalankan `router.back()` bila pengguna datang dari halaman internal aplikasi (misal dari *Cek Tagihan* ke *Cara Pembayaran*), dan *fallback* aman ke Beranda (`/`) bila dibuka langsung dari tautan WhatsApp atau *shortcut* PWA.
2. **Native Secondary App Header & Layered Canvas Sheet (`apps/web/src/components/shared/HalamanInfo.tsx`)**:
   - Di layar `< lg`: menampilkan *Deep-Cobalt Fintech Header* + tombol kaca `< Kembali` + badge kategori + dukungan *CSS variable scoping* otomatis agar seluruh tombol `actions` tampil sebagai kapsul putih/kaca kontras tinggi, dipadukan dengan *Layered Canvas Sheet* (`-mt-6`) di bawahnya.
   - Di layar Desktop (`lg+`): mempertahankan *editorial header* dan *grid* arsitektural utuh 100%.
3. **Kesinambungan Shell Aplikasi (`LandingShell.tsx` & `PwaProvider.tsx`)**:
   - Mempertahankan `MobileBottomNav` (Floating Bottom Dock) tetap tampil dan menyembunyikan `SiteFooter` website panjang pada mobile (`< md`) di seluruh 10 rute pendukung (`/cara-pembayaran`, `/info-gangguan`, `/tarif-air`, `/pasang-baru`, `/faq`, `/kontak`, `/profil`, `/berita`, `/kebijakan-privasi`, `/syarat-ketentuan`) sehingga warga tidak pernah merasa terlempar keluar dari aplikasi.

---

### [x] Tahap 3 — Beranda Mobile / PWA (`/`) *(SELESAI — perlu uji visual oleh user)*
Keputusan user: Super-App Home Hub tampil di mobile (< md); desktop tetap landing megah. Kartu "Sambungan Saya" tanpa data tersimpan menampilkan input 11 digit.
- `apps/web/src/components/home/MobileHomeHub.tsx` (baru, `md:hidden`): sapaan WIB, kartu Sambungan Saya (dari `perangkat-pelanggan.ts`) + aksi Cek Tagihan/Lapor Meter, chip sambungan lain, kartu status gangguan (`/api/broadcast/public`, DARURAT/PEMELIHARAAN, else "Layanan Normal"), grid 4 Layanan Utama + 4 pintasan, Tiket Pengaduan Saya, tombol Call Center.
- `apps/web/src/app/page.tsx`: `HeroSection` dan `TopEventsSection` dibungkus `max-md:hidden`; seksi lain (promo, dokumentasi, simulasi tarif, dst.) tetap di bawah Hub. `LandingShell` tidak diubah (footer + bottom dock tetap di `/`).
- Verifikasi: eslint & `tsc --noEmit` lulus.

---

## 3. Sisa / Ide Lanjutan
- Uji visual manual semua halaman di HP nyata (iOS Safari & Android Chrome), light & dark.
- Opsional: pertimbangkan menyembunyikan seksi landing panjang lain di mobile setelah melihat hasilnya.
- Setelah web final: baru lanjut ke `apps/mobile-pelanggan` (Expo).