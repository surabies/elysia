# TUGAS: Panel Detail Riwayat Pelanggan (split panel kiri) di halaman Verifikasi Petugas & Verifikasi Mandiri

## 1. Konteks proyek (baca dulu, jangan asumsikan)

Aplikasi "baca meter" adalah bagian dari sistem terintegrasi Perumda Tirtawening Kota Bandung (mytirta). Stack: Next.js App Router (src/app), monorepo Turborepo, Tailwind CSS v4, shadcn/ui + paket bersama @workspace/ui, Prisma + PostgreSQL, next-auth. Backend baca meter memakai Hono. Ikon WAJIB memakai hugeicons (jangan tambah lucide-react). Gaya visual: dashboard bergaya Vercel (Geist), sederhana, elegan, tajam, tidak ramai warna.

Halaman yang disentuh:

- Verifikasi Petugas (baca-petugas)
- Verifikasi Mandiri / Pelanggan

Kedua halaman sudah punya daftar tabel dan StatCard. Fungsi, data, filter, dan aksi yang sudah ada TIDAK BOLEH berubah. Kamu hanya menambahkan layout split dan panel detail.

## 2. Tujuan

Ubah area konten kedua halaman menjadi layout split horizontal:

- KIRI: panel detail riwayat pelanggan. Muncul saat sebuah baris di tabel diklik.
- KANAN: daftar tabel yang sudah ada.

Panel kiri menampilkan profil pelanggan dan riwayat pemakaian air dengan tampilan modern, rapi, dan terkesan premium. Referensi isi datanya adalah cetakan sistem lama (lihat bagian 4). Itu HANYA sampel data, bukan acuan tampilan. Jangan meniru gaya monospace atau teks mentahnya.

## 3. LANGKAH 0, eksplorasi dulu (jangan edit apa pun)

Sebelum menulis kode, telusuri repo lalu laporkan singkat temuanmu:

1. File page dan komponen kedua halaman (cari di features/dashboard/..., app/(dashboard)/...). Bagaimana tabel dirender (DataGrid AG Grid milik proyek atau komponen lain), dan bagaimana event klik baris ditangani?
2. Apakah sudah ada endpoint, server action, atau query Prisma untuk riwayat pemakaian per pelanggan (tagihan/rekening per bulan)? Cek skema Prisma, model pelanggan, dan data pembacaan meter. Pakai yang sudah ada. Kalau belum ada, buat endpoint/fungsi data baru yang mengikuti pola kode proyek.
3. Komponen shadcn yang sudah terpasang (ResizablePanelGroup, Sheet, Tabs, Badge, Skeleton, ScrollArea, Tooltip, Separator, Button) dan di mana letaknya (@workspace/ui atau components/ui). Jangan install ulang yang sudah ada.
4. Library chart yang sudah dipakai di proyek (mis. di Ringkasan dashboard). Pakai itu. Kalau tidak ada, pakai SVG/CSS murni. Jangan tambah dependency baru tanpa bertanya.
5. Token desain di globals.css (radius, warna, font Geist). JANGAN ubah token global.

Berikan ringkasan temuan lalu lanjut ke implementasi.

## 4. Data yang ditampilkan di panel (field dari sampel)

Header identitas:

- Nama pelanggan (mis. JOHN DARIUS R), No. Langganan (mis. 00403800825), Status (AKTIF), Golongan Tarif (2A4)

Lokasi & wilayah:

- Alamat, RT/RW, Kelurahan–Kecamatan, Wilayah Pelayanan, DMA, Kode Wilayah, Kode Rute, Durasi (jam gilir)

Data meter:

- Merk meter, No. Segel, Lock-Cable, Tgl. Langganan, Tgl. Ganti Meter, Tgl. Tutup, Tgl. Cabut, Tgl. Tera, Qn, Qt, Qmin, Stand Angkat

Riwayat pemakaian (tabel per bulan):

- Bulan-Tahun, Stand Awal, Stand Akhir, Pemakaian (m³), Keterangan Catat (mis. Z-STAND-KONSUMEN), Harga (Rp), Tgl. Bayar, KAS, LKT

Aturan data:

- Tgl. Bayar bernilai kosong atau 0000-00-00 berarti belum dibayar. Tampilkan badge "Belum bayar", bukan tanggal mentah.
- KAS dan LKT berisi kode (C, L, 7, A, B). JANGAN mengarang artinya. Cari definisinya di codebase atau skema. Kalau tidak ditemukan, tampilkan kode apa adanya dalam badge kecil netral.
- Harga kosong tampilkan "—". Format Rupiah dengan Intl.NumberFormat("id-ID").
- Format tanggal Indonesia (mis. 20 Jan 2026). Format bulan seperti "Des 2025".
- Field yang null atau kosong tampil "—", jangan sampai layout rusak.

## 5. Desain & perilaku

### Layout split

- Pakai ResizablePanelGroup (shadcn) horizontal. Panel kiri berisi detail, panel kanan berisi tabel yang sudah ada.
- Panel kiri collapsible. Default tertutup, sehingga tabel tampil penuh seperti sekarang. Muncul saat baris diklik.
- Ukuran: default ~38%, min ~28%, max ~55%. Simpan ukuran pilihan pengguna (autoSaveId atau mekanisme setara).
- Handle resize tipis dan elegan (garis 1px, titik grip muncul saat hover).
- Tinggi mengikuti layout dashboard. Panel dan tabel scroll sendiri-sendiri, halaman tidak ikut scroll.
- Di bawah breakpoint lg, ganti panel kiri dengan Sheet (dari sisi kanan/bawah) supaya tetap nyaman di layar kecil.

### Interaksi

- Klik baris: baris terpilih (highlight halus, aria-selected) dan panel terbuka dengan data pelanggan itu.
- Klik baris lain: isi panel berganti tanpa kedipan kasar (tampilkan Skeleton saat loading).
- Tombol tutup (ikon X) di header panel, atau tekan Esc: panel menutup dan seleksi baris hilang.
- Sinkronkan pelanggan terpilih ke URL search param (mis. ?pelanggan=NO_LANGGANAN) agar refresh/bagikan link tetap membuka panel. Pakai useSearchParams bawaan Next.js, jangan tambah library.
- Fungsi klik baris yang sudah ada (kalau ada) tetap berjalan. Gabungkan, jangan ditimpa.
- State wajib ada: loading (skeleton), error (pesan singkat + tombol coba lagi), kosong (belum ada riwayat).

### Isi panel (dari atas ke bawah)

1. Header sticky: Nama (semibold), No. Langganan dalam font mono dengan tombol salin (feedback singkat "Tersalin"), badge Status (hijau lembut kalau AKTIF) dan badge Golongan Tarif, tombol tutup.
2. Strip ringkasan, 3 kartu mini: Pemakaian bulan terakhir, Stand akhir terakhir, Rata-rata pemakaian (hitung dari data riwayat yang tampil). Angka besar, label kecil muted.
3. Grafik mini pemakaian per bulan (bar atau area kecil, ±80–100px tinggi) dengan tooltip bersih. Satu warna aksen, jangan ramai.
4. Informasi pelanggan: grid label–nilai 2 kolom (label kecil muted di atas, nilai di bawah), dikelompokkan dalam seksi "Lokasi & Wilayah" dan "Data Meter" dengan judul seksi kecil uppercase tracking lebar dan Separator tipis. Boleh pakai Tabs ("Profil" | "Riwayat") kalau panel terasa terlalu panjang. Putuskan yang paling rapi.
5. Tabel riwayat pemakaian: kompak, header sticky, angka rata kanan dengan tabular-nums (font Geist Mono atau mono bawaan proyek), baris bulan terbaru di atas atau bawah sesuai urutan data aslinya (tentukan, lalu konsisten). Bulan berjalan diberi penanda halus. Pemakaian bernilai ekstrem (jauh di atas atau di bawah rata-rata) boleh diberi penanda visual halus HANYA kalau proyek sudah punya aturan anomali. Kalau belum, lewati.
6. Footer kecil muted: "Data per <tanggal-jam>" kalau tersedia dari sumber data.

### Gaya visual (Vercel / Geist)

- Radius 6px, sesuai token proyek (pakai class/token yang sudah ada, bukan nilai baru).
- Border 1px halus, minim shadow, latar bersih. Hindari gradient dan warna mencolok.
- Palet tetap: netral dominan, aksen biru merek, hijau/merah hanya untuk status.
- Tipografi: judul seksi 11–12px uppercase muted, label 12px muted, nilai 13–14px, angka tabular-nums.
- Transisi buka/tutup panel halus (150–200ms), hormati prefers-reduced-motion.
- Dukung dark mode lewat token yang sudah ada.

## 6. Struktur kode

- Buat komponen panel yang DIPAKAI BERSAMA kedua halaman (satu sumber, bukan copy-paste). Contoh struktur, sesuaikan dengan pola folder proyek (features/dashboard/components/...):
  - riwayat-pelanggan-panel.tsx (komponen utama)
  - riwayat-pelanggan-header.tsx
  - riwayat-pelanggan-info.tsx (grid info)
  - riwayat-pelanggan-tabel.tsx (tabel riwayat)
  - riwayat-pelanggan-skeleton.tsx
  - types.ts dan format.ts (helper format tanggal, Rupiah, bulan)
  - hook untuk fetch data (mis. use-riwayat-pelanggan.ts) sesuai pola data fetching proyek
  - komponen pembungkus layout split yang dipakai kedua halaman
- Semua TypeScript strict, tanpa `any`. Props dan tipe data yang jelas.
- Format kode ikuti Prettier proyek: tanpa titik koma, tanda kutip ganda, tabWidth 2, printWidth 80, trailingComma es5, urutan class Tailwind rapi (cn dan cva).
- Semua teks antarmuka berbahasa Indonesia.
- Aksesibilitas: panel punya aria-label, fokus pindah ke panel saat dibuka dan kembali ke baris saat ditutup, tombol punya label, navigasi keyboard berfungsi.

## 7. Batasan keras (JANGAN)

- Jangan mengubah fungsi, data, kolom, filter, atau aksi yang sudah ada di kedua halaman.
- Jangan mengubah token global di globals.css atau tampilan halaman lain.
- Jangan menambah dependency baru tanpa bertanya dulu.
- Jangan memakai lucide-react. Pakai hugeicons.
- Jangan mengarang arti kode KAS/LKT, rumus tarif, atau data yang tidak ada di sumber.
- Jangan membuat data dummy permanen. Mock hanya boleh sementara kalau endpoint belum ada, dan harus ditandai jelas dengan komentar TODO serta kamu laporkan di akhir.
- Jangan menambah fitur di luar permintaan (tidak ada tombol cetak, ekspor, atau edit kecuali sudah ada).

## 8. Format hasil

- Berikan SETIAP file dalam bentuk LENGKAP dan utuh (dari baris pertama sampai terakhir). Jangan dipotong, jangan pakai "...sisa kode tetap" atau "// existing code". Ini wajib untuk file baru maupun file yang diubah.
- Awali dengan daftar file yang dibuat/diubah beserta path-nya, lalu isi tiap file.
- Setelah selesai jalankan: tsc (typecheck), lint, dan build. Laporkan hasilnya. Perbaiki sampai bersih.
- Tutup dengan ringkasan singkat: apa yang dibuat, asumsi yang kamu ambil, dan hal yang butuh keputusan saya (mis. sumber data riwayat, arti kode KAS/LKT).

PEMAKAIAN DARI :
202512
(TAHUN BULAN REKENING)
NO LANGGANAN :
00009001803

KODE WILAYAH : KC205020021 KODE RUTE : KC211
N A M A : MESS A.D. UNIT
A L A M A T : LENGKONG TENGAH DLM.15 RT.02/05
RT/RW : 02/05 WIL. PELAYANAN 5 DMA
KEL - KEC : CIKAWAO - LENGKONG DURASI : <12 JAM GILIR : 7-17
GOL TARIF : 2A4 AKTIF  
MERK METER : ITR A18S-203392 1/2"
No. SEGEL : 29655 LOCK-CABLE :
TGL.LANGGANAN : 20-03-1981 TGL.GANTI METER : 15-03-2019
TGL. TUTUP : TGL.CABUT :
TGL. TERA : 22-03-2019 Qn : 5 Qt : 6 Qmin : 6 Stand Angkat : 2.763
ST. LALU : 410 ST.AKHIR: 410  
Printed By : Wiska Prayoga - - 2026-12-07 22:26:16
=======================================================================================
DAFTAR PEMAKAIAN DARI TAGIHAN REKENING BULAN 12 TAHUN 2025 S/D BULAN 11 TAHUN 2026
=======================================================================================
BLN-THN ST-AWL ST-AKH PEMKAI KET CATAT HARGA-RP TGL BAYAR KAS LKT
=======================================================================================
12-2025 410 410 5 Z-STAND-KONSUMEN 2026-01-12 C A
01-2026 410 410 5 Z-STAND-KONSUMEN 2026-02-10 C B
02-2026 410 410 5 Z-STAND-KONSUMEN 2026-03-11 C B
03-2026 410 410 5 Z-STAND-KONSUMEN 2026-04-09 C B
04-2026 410 410 5 Z-STAND-KONSUMEN 2026-05-12 C B
05-2026 410 410 5 Z-STAND-KONSUMEN 2026-06-10 C B
06-2026 410 410 5 Z-STAND-KONSUMEN 2026-07-09 C B
07-2026 410 410 5 Z-STAND-KONSUMEN 2026-08-10 C B
08-2026 410 410 5 Z-STAND-KONSUMEN 2026-09-10 C A
09-2026 410 410 5 Z-STAND-KONSUMEN 2026-10-09 C B
10-2026 410 410 5 Z-STAND-KONSUMEN 2026-11-09 7
11-2026 410 410 5 Z-STAND-KONSUMEN 0000-00-00
