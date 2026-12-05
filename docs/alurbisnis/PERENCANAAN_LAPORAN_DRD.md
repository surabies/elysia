# Arsitektur & Perencanaan: Laporan DRD Enterprise (`/laporan/lap-drd`)

Dokumen ini menjadi acuan resmi penyempurnaan modul **Laporan Daftar Rekening Ditagih (DRD)** agar terintegrasi penuh dengan **Konsol Tutup Bulan (`/tools-tutup`)**, mengusung standar visual **Vercel Geist Design System (`--ds-*`)**, dan menyajikan pelaporan pendapatan air berstandar finansial PDAM.

---

## 1. Latar Belakang & Temuan Audit Awal

Sebelum penyempurnaan, `/laporan/lap-drd` memiliki sejumlah kesenjangan arsitektural:
1. **Terputus dari Siklus Closing (`periode_penagihan`)**: Hanya membaca `DISTINCT thbl` dari `rekening_drd` tanpa status buku (`TERKUNCI` vs `BERJALAN`), tanpa jejak audit penguncian (`ditutup_at`, `ditutup_by_id`, `tanggal_jatuh_tempo`), dan tanpa mode *Simulasi Pra-Closing* untuk periode berjalan.
2. **Pembajakan Navbar Global (`Navbar.tsx`)**: Menyuntikkan 9 tab datar dan kontrol portal ke *top navbar* global sehingga tata letak keluar dari standar konsol aplikasi.
3. **Data Finansial Kunci Tidak Ditampilkan**:
   - Rincian **Blok Tarif Progresif 1–4 (`blok_m3` & `rincian_blok`)** di tabel `rekening_drd` belum divisualisasikan maupun ditampilkan pada struk pelanggan.
   - Angka **Stand Lalu (`stml`)** dan **Stand Akhir (`stma`)** hilang dari kolom tabel Buku Besar DRD.
   - Rekapitulasi per **Rute Baca (Cater)**, metrik unit (**`Rp/m³`**, **ARPU `Rp/SL`**, **`m³/SL`**), serta varians antar-periode (**`MoM Δ%`**) belum tersedia.
4. **Bug Ekspor Parsial**: Tombol ekspor lama hanya mengunduh potongan baris di halaman aktif (mis. 100 baris dari puluhan ribu rekening) dan tidak memiliki indikator progres.

---

## 2. Arsitektur 5 Pilar Laporan DRD Enterprise

Laporan DRD disatukan ke dalam **5 Pilar Terstruktur** menggunakan pola komponen yang identik dengan Konsol Tutup Bulan (`PageSectionHeader`, `PeriodFilterBar`, `SubNavBar` beranimasi pegas, `Geist Hairline Telemetry Strip`, `ClosingSmoothPanel`, dan `EnterpriseTransferProgress`):

1. **`1. Ikhtisar Eksekutif`**
   - Banner Sertifikat Kunci Buku (`DRD Resmi · LOCKED_BILLING`) atau Banner Simulasi (`Proyeksi Pra-Closing · BERJALAN`) beserta tautan langsung ke Konsol Tutup Bulan.
   - Strip Telemetri 5-Pilar dengan varians terhadap `N-1`: *Lembar Rekening (SL)*, *Volume Terjual (m³)*, *Total Pendapatan DRD (Rp)*, *Tarif Efektif & ARPU (Rp/m³ · Rp/SL)*, serta *Anomali TAA / 0 m³*.
   - Visualisasi `VercelChartCard`: **Distribusi Blok Progresif (Blok 1–4)**, **Komposisi 5 Komponen Tagihan**, **Pangsa Golongan Tarif**, dan **Distribusi Kewilayahan & Cakupan**.
2. **`2. Buku Besar Rekening`**
   - Tabel rincian lembar rekening lengkap (`NOLG`, `Nama`, `Rute`, `Kelurahan`, `Tarif`, `Stand Lalu`, `Stand Akhir`, `Pakai m³`, `Blok`, `Harga Air`, `Bea Beban`, `Bea Admin`, `Air Kotor`, `Lain-lain`, `Total Tagihan`, `Kondisi`).
   - Penyaring cepat berdasarkan Golongan Tarif, Rute, dan Kondisi, ditambah pencarian instan.
   - **Rekening Bill Inspector Sheet**: Klik baris pelanggan membuka struk resmi berisi rincian matematis Blok 1–4, metadata meter, histori pemakaian singkat, dan foto bacaan lapangan.
3. **`3. Rekap Tarif & Blok`**
   - Matriks analitik per golongan tarif dengan sakelar instan `Semua Golongan | Khusus Domestik`, lengkap dengan rata-rata `m³/SL`, `Harga Air`, `Biaya Tetap`, `Total DRD`, `Tarif Efektif (Rp/m³)`, bar pangsa omzet `%`, dan varians `Δ Rp %` terhadap bulan lalu.
4. **`4. Kewilayahan, Rute & Cakupan`**
   - Tiga sub-mode terpadu dalam satu pilar: **Per Kelurahan**, **Per Rute Baca (Cater)**, dan **Matriks Cakupan Layanan Teknis (% Penduduk)** (tetap mendukung edit inline *Jumlah Penduduk* bagi `SUPERADMIN`).
5. **`5. Audit TAA & Nol Pakai`**
   - Menggabungkan kartu ringkasan risiko TAA, distribusi TAA per kelurahan & tarif, serta tabel daftar rekening TAA/0 m³ dalam satu layar audit lapangan.

---

## 3. Mesin Simulasi Pra-Closing & Ekspor Multi-Format

- **Paritas Matematis dengan Closing**: Apabila operator memilih periode berstatus `BERJALAN` yang belum memiliki baris di `rekening_drd`, `drdService` secara otomatis menghitung proyeksi rekening menggunakan mesin domain murni `hitungRincianHargaAir` dan `hitungTotalTagihan` sehingga angkanya 100% identik dengan pratinjau Konsol Tutup Bulan.
- **Ekspor Enterprise Tanpa Terpotong**: Mendukung unduhan **CSV Penuh (UTF-8 BOM `;`)** untuk tab aktif maupun **Buku Kerja Resmi Excel Multi-Sheet (`.xlsx`)** (berisi lembar *Ikhtisar & Audit*, *Rekap Tarif*, *Rekap Wilayah & Rute*, serta *Rincian Buku Besar DRD*) yang dikawal oleh komponen `EnterpriseTransferProgress`.
