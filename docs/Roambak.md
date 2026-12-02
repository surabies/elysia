# TUGAS: ROMBAK TOTAL STYLING & LAYOUT 3 HALAMAN (TANPA MENGUBAH KONTEN/FUNGSI)

## 0. KONTEKS

Proyek ini adalah sistem manajemen PDAM "Tirtawening" (mytirta). Aku ingin merombak total TAMPILAN (styling + layout + shell navigasi) tiga halaman berikut:

1. Verifikasi Petugas -> route /verifikasi/baca-petugas (menu: Pencatatan Meter > Verifikasi Baca Petugas)
2. Monitoring Baca -> menu: Pencatatan Meter > Monitoring Baca
3. Verifikasi Mandiri -> menu: Langganan > Lapor Mandiri (halaman "Verifikasi Mandiri")

Referensi visual: 3 gambar sampel dari REUI (dashboard "Robot Fleet" dengan tab Live / Zones / Heatmap), dilampirkan sebagai "REF-1 (Live)", "REF-2 (Zones)", "REF-3 (Heatmap)". Tiga gambar halaman proyekku saat ini dilampirkan sebagai "CUR-1 (Verifikasi Petugas)", "CUR-2 (Monitoring Baca)", "CUR-3 (Verifikasi Mandiri)".

Sampel REUI HANYA dipakai sebagai acuan GAYA dan POLA TATA LETAK. Konten sampel (robot, peta Miami, zona, chatbot "Beacon", dll.) berfungsi berbeda dan TIDAK BOLEH disalin ke proyekku.

## 1. ATURAN MUTLAK (JANGAN DILANGGAR)

1. JANGAN mengubah konten dan fungsi: semua teks/label, angka, kolom tabel, data, filter, tombol, aksi, urutan menu, nama menu, route, permission/role, state, hook, store, query/API call, tipe data, validasi, logika bisnis. Tidak boleh ada yang dihapus, diganti nama, atau ditambah fitur baru.
2. JANGAN menyentuh backend, database, schema, API route, dan logic data. Perubahan hanya di lapisan presentasi: JSX/markup wrapper, className/style, CSS/token, komponen layout, dan komponen shell navigasi.
3. JANGAN menyalin fitur sampel: tidak ada peta/Mapbox/OpenStreetMap, tidak ada chatbot/AI chat, tidak ada konten robot/zona/heatmap. Yang diambil hanya bahasa visualnya.
4. Semua teks UI tetap Bahasa Indonesia seperti sekarang.
5. Jangan menambah dependency baru kecuali benar-benar perlu. Prioritaskan yang sudah ada di proyek (Tailwind, shadcn/ui, lucide-react, dll.). Kalau perlu menambah, sebutkan alasannya.
6. Semua fungsi yang ada sekarang harus tetap bekerja persis sama: pilih periode (November 2026), filter "Minus (< 0)", "Perlu Koreksi", "Add filter", toggle kolom, pilihan jumlah baris (100 baris), counter 100 / 22.539, pencarian pelanggan, tombol "Laporan masuk" / "Belum dibaca" / "Laporan Mandiri", pemilihan baris & checkbox, sorting/resize/pin kolom data grid, klik foto untuk perbesar/putar/zoom, tab Stand meter/Segel/Rumah, select periode/THBL/Segarkan, filter "Semua rute", dan seterusnya.
7. Kalau ada hal yang tidak bisa dicapai tanpa mengubah fungsi/konten, JANGAN dipaksakan. Pilih solusi visual terdekat, lalu catat di laporan akhir.
8. Setiap kali memberikan kode, berikan FILE LENGKAP utuh dari awal sampai akhir. Jangan dipotong per bagian, jangan pakai "// ...kode lainnya tetap", jangan hanya diff.

## 2. TAHAP 1: AUDIT DULU (JANGAN LANGSUNG MENULIS KODE)

Sebelum mengubah apa pun, baca proyek dan laporkan singkat:

- Stack yang dipakai (framework, Tailwind versi berapa, shadcn/ui atau tidak, data grid apa, library chart, font, ikon, dark mode ada/tidak).
- Lokasi file untuk: layout utama/app shell, sidebar & menu config, header/toolbar, ketiga halaman di atas beserta komponen anak-anaknya (KPI card, data grid, panel detail, empty state), file token/theme (globals.css / tailwind config).
- Komponen yang dipakai bersama oleh halaman lain di luar tiga halaman ini. Penting: perubahan pada shell/sidebar/komponen bersama TIDAK boleh merusak halaman lain. Kalau shell dipakai semua halaman, ubah dengan aman (lihat bagian 6) dan pastikan halaman lain tetap tampil benar.
- Rencana file yang akan dibuat/diubah. Tunggu persetujuanku sebelum lanjut ke Tahap 2 kalau perubahannya menyentuh shell global.

## 3. SPESIFIKASI GAYA (diambil dari REF-1/2/3)

### 3.1 Latar halaman

- Background mesh gradient pastel sangat lembut dan blur: lavender/ungu muda di kiri atas, pink/peach muda di kanan atas, mint/hijau muda di kanan bawah, dasar hampir putih. Hanya sebagai ambience (opacity rendah), jangan mengganggu keterbacaan.
- Semua elemen utama TERLIHAT MELAYANG di atas gradien ini (floating cards dengan margin ~12-16px dari tepi layar), bukan menempel ke tepi.

### 3.2 Shell navigasi kiri: Icon Rail melayang (menggantikan sidebar teks lebar)

Pola dari sampel: dua kapsul putih vertikal ramping (~48-56px) melayang di kiri:

- Kapsul atas: logo/brand di paling atas + tombol pencarian (ikon kaca pembesar) yang membuka fitur "Cari menu..." yang sudah ada.
- Kapsul tengah: deretan ikon navigasi saja (tanpa teks). Item aktif diberi tanda jelas (lingkaran/kotak lembut bergaris atau fill ringan + ikon lebih tegas).
- Bagian bawah: ikon logout/aksi dan avatar pengguna (nama pengguna "Wiska Prayoga Har..." tetap tersedia lewat tooltip/flyout).
  PENTING, semua menu proyekku harus tetap ada. Karena menu proyekku banyak dan berlabel, terapkan:
- Rail menampilkan ikon per GRUP menu yang ada sekarang (IKHTISAR, PENCATATAN METER, TAGIHAN, LANGGANAN, IMPORT DATA, dst.).
- Klik/hover satu ikon grup membuka FLYOUT PANEL melayang (putih, rounded, shadow lembut) berisi semua item menu grup itu LENGKAP dengan ikon + label + urutan + route yang sama persis. Item aktif disorot.
- Workspace switcher (misalnya "Verifikasi Pet... V-Petugas", "Catat Meter Lapa... Cater", "Verifikasi Man... V-Mandiri") dipertahankan fungsinya dan ditempatkan rapi di rail/flyout.
- Setiap ikon punya tooltip nama. Beri state hover/active/focus yang jelas dan dukung keyboard (shortcut "F" untuk cari menu tetap jalan).
- Kalau struktur menu proyek membuat pola grup tidak cocok, pilih pola terdekat tanpa menghilangkan menu apa pun, dan laporkan alasannya.

### 3.3 Kartu utama dengan "folder tabs" (kunci tampilan)

- Konten utama berada di SATU kartu putih besar: radius besar (~24-28px), shadow sangat lembut, border tipis sangat halus.
- Di tepi atas kartu ada TAB bergaya folder/browser: tab aktif berwarna putih menyatu dengan badan kartu (ada lekukan/kurva di kedua sisi bawah tab), tab tidak aktif lebih redup/abu-abu muda dengan tepi miring/melengkung dan teks abu-abu.
- JANGAN mengarang tab baru. Pemetaan tab:
  - Verifikasi Petugas -> pakai view yang SUDAH ADA sebagai tab ("Laporan masuk", "Belum dibaca") bila itu memang pengalih tampilan; kalau bukan pengalih tampilan sebenarnya, jadikan satu tab berjudul halaman.
  - Verifikasi Mandiri -> tab "Laporan Mandiri" (yang sudah ada).
  - Monitoring Baca -> satu tab bernama "Monitoring Baca".
    Logika klik/aktif tab tetap memakai state/handler yang sekarang.

### 3.4 Overlay kaca di dalam panel utama (pengganti toolbar & hero)

Di sampel, panel peta punya bilah kaca melayang di atas (judul "Live fleet" di kiri, legenda di kanan) dan bilah kaca di bawah (ringkasan + kontrol zoom). Terapkan polanya:

- BILAH ATAS (glass): background putih ~70% + backdrop-blur, radius besar, border putih halus. Isi: judul halaman/seksi di kiri; di kanan atau tengah: SEMUA kontrol toolbar yang sudah ada (pilih periode, chip filter "Minus (< 0)", "Perlu Koreksi", "Add filter", toggle kolom, pencarian, dll.) dibuat sebagai pill/chip kecil rounded-full yang konsisten (tinggi seragam, ikon kecil + label, hover lembut).
- BILAH BAWAH (glass): menampung counter/pagination/pemilih jumlah baris yang sudah ada ("100 / 22.539", "100 baris") dan ringkasan status, dengan gaya yang sama seperti bilah bawah sampel.
- Teks hero yang sudah ada ("PDAM TIRTAWENING · Pusat Kendali ...", judul besar, deskripsi, breadcrumb) TETAP ADA, tetapi diringkas jadi header kompak berdampingan dengan bilah atas (kecil, rapi, tidak memakan banyak tinggi). Teksnya tidak boleh diubah.

### 3.5 Kartu ringkasan (KPI)

Pola dari kartu di bawah peta pada REF-2: kartu kecil rounded-2xl, border tipis, judul kecil di kiri, BADGE pill berwarna di kanan (hijau teal = sehat, amber = perlu perhatian, rose = masalah, abu = netral), baris deskripsi abu-abu, baris meta kecil di bawah.

- Terapkan ke KPI yang sudah ada: Total Laporan / Menunggu / Terverifikasi / Progres Selesai (halaman 1 dan 3) dan Cakupan Pelanggan / Realisasi Catat Meter / Volume Air Terbaca / Petugas & Rute Cater (halaman 2).
- Susun sebagai satu baris kartu seragam, jarak rata. Letakkan di ATAS panel utama (supaya tidak terdorong keluar layar oleh tabel panjang).
- Semua angka, label, sparkline/bar mini/progress bar yang ada tetap, hanya dibungkus gaya baru. Pertahankan font mono untuk angka bila sekarang dipakai.
- Warna status mengikuti kode warna semantik yang sekarang (jangan menukar arti warna), hanya nuansanya dibuat lebih lembut seperti sampel (teal, amber, rose, slate).

### 3.6 Panel kanan melayang (pola "Beacon")

Di sampel ada panel melayang di kanan: putih/translusen, radius besar, header dengan judul kiri + segmented pill toggle kanan, isi, dan area input di bawah.

- JANGAN menyalin chatbot-nya.
- Terapkan POLA/GAYA-nya ke panel "Detail laporan" di Verifikasi Petugas dan Verifikasi Mandiri: pindahkan dari kolom kiri ke panel melayang di KANAN dengan gaya itu. Semua isinya tetap: Informasi Pelanggan, tabel Periode/Stand Awal/Stand Akhir/Pakai, Foto Laporan Periode Ini (tab Stand meter/Segel/Rumah, viewer foto), bagian bawahnya, dan empty state "Tidak ada laporan yang cocok dengan filter ini".
- Bagian-bagian collapsible ("Informasi Pelanggan", "Foto Laporan Periode Ini") tetap collapsible, dengan header section bergaya baru.
- Lebar panel ~340-380px, bisa disembunyikan/ditampilkan (kalau sudah ada fitur toggle, pakai itu; kalau belum, boleh tambah tombol kecil visual untuk collapse, tanpa mengubah data).
- Monitoring Baca tidak punya panel detail, jadi kartu utamanya mengisi lebar penuh (tidak perlu panel kanan, jangan dibuat-buat).

### 3.7 Panel utama (data grid / tabel / chart)

- Data grid di Verifikasi Petugas: pertahankan SEMUA kolom (Ring, No. Pel, Nama, Alamat, Ket Catat, ST Awal, ST Akhir, ST Revisi, ST Resmi, dst.), grup header (PELANGGAN / VERIFIKASI / STAND METER), checkbox, sticky/pinned column, indikator ring, strip status berwarna di sisi kiri baris, dan baris terpilih. Restyle: header kolom lebih lembut dan kecil (uppercase halus atau medium), row tinggi nyaman, zebra/hover sangat tipis, garis pemisah horizontal tipis tanpa garis vertikal berat, sudut panel membulat dengan overflow tersembunyi rapi, scrollbar tipis.
- Tabel "Riwayat Pembacaan Petugas" di Monitoring Baca: pertahankan kolom Petugas & Rute Binaan, Status Terkini (badge), Siklus Harian (29 Hari) dengan bar mini, Capaian SL; juga 4 sub-statistik di atasnya (Total SL Tercatat, Rata-rata Laju Harian, Hari Kerja Siklus, Hari Puncak Lapangan). Restyle saja.
- Panel utama dibungkus rounded container dengan border halus (seperti panel peta di sampel) dan berada di dalam kartu tab putih.
- Empty state: ikon dalam lingkaran lembut + judul + deskripsi, rapi dan di tengah, gaya sama dengan sampel. Teks tetap.

### 3.8 Token visual (patokan, sesuaikan dengan sistem tema proyek)

- Radius: kartu utama ~24-28px, panel/sub-kartu ~16-20px, chip/badge/tombol pill = full.
- Shadow: lembut & lebar (misal 0 8px 30px rgba(15,23,42,0.06)), tanpa shadow keras.
- Border: 1px rgba(15,23,42,0.06-0.08).
- Glass: bg-white/70, backdrop-blur-xl, border-white/60.
- Tombol primer gelap (charcoal/slate-800, teks putih, pill) untuk aksi utama; tombol sekunder putih bergaris halus.
- Segmented control pill (seperti toggle Chat/Feed) untuk pengalih tampilan kecil seperti tab "Stand meter / Segel / Rumah".
- Tipografi: pertahankan font proyek sekarang. Skala kecil dan rapi (judul seksi 14-16px semi-bold, label 11-12px abu-abu, angka KPI besar). Jangan ganti font family.
- Spasi: grid 4/8px, jarak antar kartu 12-16px, padding kartu 16-24px.
- Warna semantik: teal = sehat/selesai, amber = menunggu/perlu review, rose = anomali/minus/masalah, slate = netral. Jangan mengubah makna warna yang sudah dipakai.
- Semua warna lewat token/CSS variable (bukan hardcode), supaya dark mode (kalau ada) tetap berfungsi. Kalau dark mode belum ada, tidak perlu ditambah.

## 4. RESPONSIVE & AKSESIBILITAS

- Desktop >= 1280px: rail kiri + kartu tab + panel kanan (kalau ada).
- Tablet/mobile: rail jadi bottom bar atau drawer; panel kanan jadi drawer/sheet dari kanan atau tampil di bawah panel utama; baris KPI wrap 2 kolom lalu 1 kolom; tabel tetap scroll horizontal di dalam containernya, body halaman tidak boleh scroll ke samping.
- Pertahankan fokus keyboard, aria-label untuk tombol ikon, tooltip untuk ikon rail, kontras teks cukup.

## 5. URUTAN KERJA

Tahap 1: Audit + rencana file (lihat bagian 2). Berhenti dan tunggu konfirmasiku bila menyentuh shell global.
Tahap 2: Bangun komponen presentasi bersama yang bisa dipakai ulang: AppShell (latar gradien), IconRail + Flyout, TabCard (folder tabs), GlassBar (atas/bawah), FloatingPanel, StatCard (kartu KPI), EmptyState. Komponen ini murni presentasi (menerima children/props), tidak berisi logika data.
Tahap 3: Terapkan ke halaman Verifikasi Petugas, lalu cek hasilnya.
Tahap 4: Terapkan ke Verifikasi Mandiri, lalu Monitoring Baca.
Tahap 5: Verifikasi akhir (bagian 6).

## 6. KEAMANAN PERUBAHAN SHELL GLOBAL

- Kalau sidebar/layout dipakai banyak halaman, pastikan SEMUA halaman lain tetap tampil benar dengan shell baru (menu, scroll, tinggi layar, sticky header, modal/dialog, dropdown, z-index).
- Kalau risikonya besar, buat shell baru di komponen terpisah dan aktifkan lewat layout khusus untuk grup route tiga halaman ini dulu, jangan langsung menimpa shell lama. Lalu sampaikan ke aku cara memperluasnya ke halaman lain.
- Pastikan tidak ada perubahan pada route/URL, urutan menu, dan hak akses menu.

## 7. CHECKLIST VERIFIKASI AKHIR (WAJIB DILAPORKAN)

- [ ] Typecheck dan lint lolos, build berhasil, tidak ada error/warning baru di console.
- [ ] Tidak ada perubahan di file backend/API/schema/query/hook/store/tipe data (tampilkan daftar file yang berubah dan bandingkan).
- [ ] Semua teks, label, kolom, angka, dan aksi di tiga halaman sama persis dengan sebelumnya (tidak ada yang hilang/berubah nama).
- [ ] Semua menu sidebar lama masih ada, route sama, item aktif tersorot dengan benar, pencarian menu dan shortcut "F" berfungsi.
- [ ] Filter, pencarian, pemilih periode, toggle kolom, pagination/jumlah baris, sorting, pemilihan baris, viewer foto, tab Stand meter/Segel/Rumah berfungsi seperti semula.
- [ ] Empty state, loading state, dan error state masih ada dan bergaya baru.
- [ ] Tampilan benar di lebar desktop besar, laptop kecil, tablet, dan mobile. Tidak ada overflow horizontal di halaman.
- [ ] Halaman lain di luar tiga halaman ini tidak rusak.

## 8. FORMAT LAPORAN AKHIR

1. Daftar file yang dibuat/diubah (path lengkap) dan satu baris alasan untuk tiap file.
2. Ringkasan pola desain yang diterapkan dan pemetaan elemen sampel -> elemen proyekku.
3. Hal yang tidak bisa dicapai persis seperti sampel beserta alasannya.
4. Hal yang perlu keputusanku (jika ada).
   Semua kode ditulis sebagai file lengkap utuh.
