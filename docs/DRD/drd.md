# Audit & Rencana Arsitektur: Laporan DRD Enterprise (`/laporan/lap-drd`)

Dokumen ini memuat hasil audit menyeluruh terhadap implementasi `/laporan/lap-drd` saat ini beserta cetak biru penyempurnaannya agar **100% selaras dengan Konsol Tutup Bulan**, berstandar finansial enterprise PDAM, dan konsisten dalam satu sistem desain **Vercel Geist (`--ds-*`)**.

---

## 1. Hasil Audit Mendalam (Mengapa Halaman Saat Ini Terasa Seperti Template)

Berdasarkan pemeriksaan kode sumber halaman, komponen, _shell navbar_, dan _service_ database, ditemukan **6 akar masalah utama**:

### A. Terputus dari Siklus & Status Konsol Tutup Bulan

- Pada [drd.service.ts](file:///E:/Coding/elysia/packages/backend/src/services/core/dashboard/drd.service.ts#L232-L242), daftar periode hanya mengambil `SELECT DISTINCT thbl FROM rekening_drd` tanpa membaca tabel siklus [periode.ts](file:///E:/Coding/elysia/packages/db/src/schema/periode.ts#L5-L31) (`periode_penagihan`).
- Tidak ada sinkronisasi dengan periode aktif yang dipilih operator di Konsol Tutup Bulan (`sharedClosingPeriode`).
- Tidak ada pembeda status antara **DRD Resmi Terkunci (`LOCKED_BILLING`)** (lengkap dengan stempel waktu kunci, petugas pengunci, dan tanggal jatuh tempo) vs **Periode Berjalan (`BERJALAN` / Pra-Closing)** ketika operator ingin meninjau simulasi DRD sebelum mengunci buku, maupun tautan balik langsung ke `4. Perbandingan` / `5. Tutup Bulan`.

### B. Tata Letak "Split-Brain" di Navbar Global & Tanpa Header Konsol

- Pada [Navbar.tsx](file:///E:/Coding/elysia/apps/web/src/components/layout/navbar/Navbar.tsx#L31-L205) dan [DrdNavbarControls.tsx](file:///E:/Coding/elysia/apps/web/src/features/penagihan/drd/components/DrdNavbarControls.tsx#L106-L271), khusus rute `/laporan/lap-drd` merombak _global top navbar_ menggunakan `createPortal`, menyembunyikan tombol Dokumentasi, dan menjejalkan 9 tab datar di bawah _breadcrumb_.
- Halaman [page.tsx](<file:///E:/Coding/elysia/apps/web/src/app/(dashboard)/(penagihan)/laporan/lap-drd/page.tsx#L42-L173>) tidak memiliki `PageSectionHeader`, tidak memakai **Geist Hairline Telemetry Strip**, dan masih memakai kartu generik `MetricCard` + `IconTile` yang berbeda total dari gaya _Control Plane_ Konsol Tutup Bulan.
- Setiap perpindahan tab dan halaman memicu _full SSR navigation_ tanpa transisi halus (`ClosingSmoothPanel`) maupun _client cache_ instan.

### C. Data Emas di Tabel `rekening_drd` Banyak yang Tersembunyi / Tidak Ditampilkan

Tabel database [billing.ts](file:///E:/Coding/elysia/packages/db/src/schema/billing.ts#L14-L46) sebenarnya menyimpan struktur penagihan PDAM yang sangat kaya, namun belum dimanfaatkan:

1. **Rincian Blok Tarif Progresif (`blok_m3` & `rincian_blok` JSONB: Blok 1 s/d Blok 4)** — Sama sekali belum ditampilkan baik pada analitik pendapatan maupun rincian tagihan pelanggan.
2. **Stand Meter Lalu (`stml`) & Stand Akhir (`stma`)** — Sudah di-_query_ di SQL [drd.service.ts](file:///E:/Coding/elysia/packages/backend/src/services/core/dashboard/drd.service.ts#L784-L785), tetapi **dihilangkan dari definisi kolom `TABLE_COLUMNS.tagihan` dan `pelanggan`** ([drd.service.ts](file:///E:/Coding/elysia/packages/backend/src/services/core/dashboard/drd.service.ts#L176-L198))! Akibatnya buku besar DRD tidak menampilkan angka meter awal & akhir.
3. **Rekapitulasi per Rute Cater & Kecamatan** — Saat ini hanya ada grup Kelurahan & Tarif; belum ada rekap per **Rute Baca (`rute_kode`)** atau **Kecamatan** yang krusial bagi tim penagihan & pembacaan meter.
4. **Metrik Unit Finansial & Varians Antar-Periode (`MoM Delta`)** — Belum ada pembanding terhadap periode `N-1` (`Δ SL`, `Δ m³ %`, `Δ Rp %`), **Tarif Rata-Rata Efektif (`Rp / m³`)**, **ARPU (`Rp / SL`)**, maupun **Konsumsi Rata-Rata (`m³ / SL`)**.
5. **Tidak Ada _Rekening Bill Inspector_ (Rincian Lembar Rekening)** — Klik baris pelanggan pada tabel belum membuka panel rincian struk tagihan resmi (identitas, rute, meter, kalkulasi Blok 1–4, komponen biaya tetap, status lunas/tunggakan, dan foto bacaan meter).

### D. Fragmentasi 9 Tab yang Tumpang Tindih

- Saat ini terdapat 9 tab terpisah: `Ringkasan`, `Kelurahan`, `Domestik`, `Tarif`, `TAA`, `Detail TAA`, `Cakupan Layanan`, `Tagihan`, dan `Pelanggan`.
- Tab `Tagihan` dan `Pelanggan` menampilkan baris yang nyaris identik; `Domestik` hanyalah subset dari `Tarif`; `TAA` dan `Detail TAA` memaksa user berpindah tab hanya untuk melihat rekap wilayah vs daftar pelanggan TAA.

### E. Celah Bug Kritis pada Ekspor CSV Laporan DRD

> [!WARNING]
> Pada [DrdTable.tsx](file:///E:/Coding/elysia/apps/web/src/features/penagihan/drd/components/DrdTable.tsx#L370-L395), komponen `DrdCsvExportButton` hanya mengekspor prop `rows` yang sedang tampil di halaman aktif (mis. **100 baris pertama dari 22.000+ rekening**), tidak tersedia sama sekali di tab `Ringkasan`, dan tidak menggunakan progres ekspor enterprise (`EnterpriseTransferProgress`).

---

## 2. Arsitektur Baru: Konsol Laporan DRD Enterprise

### Alur Keterpaduan dengan Konsol Tutup Bulan

```mermaid
flowchart LR
  subgraph Closing["Konsol Tutup Bulan (/tools-tutup)"]
    G1["5 Gerbang Pra-Closing & V3"] --> LOCK["Kunci Buku & Terbit DRD"]
    LOCK --> AUDIT["periode_penagihan (TERKUNCI + Audit)"]
    LOCK --> LEDGER["rekening_drd (Blok 1-4 + Komponen Rp)"]
  end

  subgraph DRD["Laporan DRD Enterprise (/laporan/lap-drd)"]
    SYNC["Sinkron Periode & Banner Sertifikat Buku"]
    T1["1. Ikhtisar Eksekutif"]
    T2["2. Buku Besar Rekening"]
    T3["3. Matriks Tarif & Blok"]
    T4["4. Kewilayahan, Rute & Cakupan"]
    T5["5. Audit TAA & Nol Pakai"]
    DRAWER["Drawer Rincian Struk Rekening (Blok 1-4)"]
    EXPORT["Ekspor Penuh CSV/XLSX + EnterpriseTransferProgress"]
  end

  AUDIT --> SYNC
  LEDGER --> SYNC
  G1 -. "Mode Simulasi Pra-Closing (bila belum dikunci)" .-> SYNC
  SYNC --> T1 & T2 & T3 & T4 & T5
  T2 --> DRAWER
  T1 & T2 & T3 & T4 & T5 --> EXPORT
```

### Penyatuan Tata Letak & Komponen (Satu Tema dengan Konsol Tutup Bulan)

1. **Kembalikan `Navbar.tsx` Global menjadi Bersih & Seragam**:
   - Lepaskan pembajakan 9 tab & portal dari `Navbar.tsx` global agar tombol Dokumentasi dan tinggi navbar kembali konsisten di seluruh aplikasi.
2. **Gunakan Kerangka Standar Enterprise Konsol**:
   - **`PageSectionHeader`** dengan judul `Laporan DRD & Pendapatan Air`, badge status resmi (`DRD Resmi · Terkunci` hijau/abu Geist atau `Proyeksi Pra-Closing` biru Geist), tombol **Ekspor Laporan Lengkap**, dan **`PeriodFilterBar`** yang tersinkronisasi dengan memori periode Konsol Tutup Bulan.
   - **`DrdSubNavBar` Beranimasi Pegas (`motion` `layoutId`)** — Persis senada dengan `ClosingSubNavBar`, menyatukan 9 tab lama menjadi **5 Pilar Laporan yang Ringkas & Tajam**:
     1. **`1. Ikhtisar Eksekutif`**:
        - **Sertifikat & Jejak Audit Buku DRD** (Waktu kunci, dikunci oleh siapa, tanggal jatuh tempo, tombol lintas cepat ke `4. Perbandingan` / `5. Tutup Bulan`).
        - **Strip Telemetri 5-Pilar Geist Hairline** lengkap dengan badge varians `MoM (vs N-1)`:
          1. _Lembar Rekening Terbit_ (`SL` + `Δ SL`)
          2. _Total Volume Air Terjual_ (`m³` + `Δ m³ %` + rata-rata `m³/SL`)
          3. _Total Pendapatan DRD_ (`Rp` + `Δ Rp %`)
          4. _Yield & Tarif Efektif_ (`Rp/m³` & ARPU `Rp/SL`)
          5. _Anomali TAA / 0 m³_ (`SL` & `% terhadap DRD`)
        - **Visualisasi Finansial Presisi (`VercelChartCard`)**: Komposisi 5 Komponen Tagihan, **Distribusi Pendapatan per Blok Progresif (Blok 1–4)**, Pangsa Golongan Tarif, dan Top Wilayah/Kelurahan.
     2. **`2. Buku Besar Rekening`** _(Menggabungkan `Tagihan` & `Pelanggan`)_:
        - Tabel berkecepatan tinggi dengan kolom lengkap: `NOLG`, `Nama`, `Rute`, `Kelurahan`, `Tarif`, **`Stand Lalu`**, **`Stand Akhir`**, **`Pakai (m³)`**, `Blok`, `Harga Air`, `Bea Beban`, `Bea Admin`, `Air Kotor`, `Lain-lain`, **`Total Tagihan`**, dan `Kondisi`.
        - Filter cepat tersegmen (`Semua`, `Pemakaian > 0`, `Nol Pakai / TAA`, filter Golongan Tarif & Kelurahan) + pencarian instan.
        - **Fitur Mahal — _Rekening Bill Inspector Sheet/Dialog_**: Klik baris pelanggan mana pun membuka panel rincian lembar rekening resmi berisi rincian matematis **Blok 1 s/d Blok 4** dari `rincian_blok`, foto stand meter (bila tersedia), riwayat singkat, dan tombol salin/unduh rincian rekening.
     3. **`3. Rekap Tarif & Blok`** _(Menggabungkan `Tarif` & `Domestik`)_:
        - Toggle filter instan `Semua Golongan | Khusus Domestik` tanpa pindah halaman.
        - Menampilkan matriks lengkap per golongan tarif: `Jumlah SL`, `Pangsan SL %`, `Volume m³`, `Rata-rata m³/SL`, `Harga Air`, `Biaya Tetap (Beban+Admin+Limbah)`, `Total DRD (Rp)`, `Tarif Efektif (Rp/m³)`, `Pangsa Omzet %` (dengan bar proporsi mikro), serta `Δ Rp % vs Periode Lalu`.
     4. **`4. Kewilayahan & Cakupan`** _(Menggabungkan `Kelurahan`, `Rute Cater`, & `Cakupan Layanan`)_:
        - Sub-mode tersegmen: `Per Kelurahan` · `Per Rute Baca (Cater)` · `Matriks Cakupan Layanan Teknis (% Penduduk)`.
        - Mempertahankan fitur edit inline `Jumlah Penduduk` khusus `SUPERADMIN` pada matriks Cakupan Layanan dengan validasi aman.
     5. **`5. Audit TAA & Nol Pakai`** _(Menggabungkan `Rekap TAA` & `Detail TAA`)_:
        - Bagian atas menampilkan Strip Ringkasan & Sebaran TAA per Kelurahan/Rute/Tarif; bagian bawah langsung menyajikan tabel daftar pelanggan TAA sehingga tim teknik & verifikasi dapat mengaudit dan mengekspor target inspeksi lapangan dalam satu layar.

3. **Sistem Ekspor Penuh Berkelas Enterprise (`EnterpriseTransferProgress`)**:
   - Memperbaiki bug ekspor parsial dengan endpoint ekspor penuh `/api/v1/drd/export` (atau penarikan penuh terfilter) yang mengunduh **100% baris sesuai filter aktif** (bukan hanya 100 baris di layar), dilengkapi modal/inline **`EnterpriseTransferProgress`** (fase penarikan data → penyusunan CSV/Excel `.xlsx` multi-sheet atau `.csv` → ringkasan ukuran berkas).

> [!IMPORTANT]
> Seluruh pengujian yang sudah ada (seperti `tests/drd-vercel-charts.test.ts` pada `drdService.getPageData` dan komponen chart Vercel) tetap dijaga kompatibilitasnya agar tidak memutus kontrak lama.

---

## 3. Tahapan Implementasi yang Direncanakan

| Tahap                                                  | Cakupan Pekerjaan                                                                                                                                                                                                                                                                                                          | Target Berkas Utama                                  |
| :----------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------- |
| **Tahap 1: Backend & Data Engine DRD**                 | Perluas `drdService` & `drd.router.ts` untuk membaca metadata `periode_penagihan` (audit closing + komparasi `N-1`), agregasi `rincian_blok` (Blok 1–4), rekap `Rute Cater`, dukungan mode _Simulasi Pra-Closing_ bila periode `BERJALAN` belum memiliki `rekening_drd`, detail struk per NOLG, dan endpoint ekspor penuh. | `drd.service.ts`, `drd.router.ts`, `drd.schema.ts`   |
| **Tahap 2: Shell, Sub-Navigasi, & Header Terpadu**     | Rapikan `Navbar.tsx` agar bersih kembali, bangun `DrdConsoleView`, `DrdSubNavBar` (5 pilar beranimasi pegas), `DrdClosingCertificateBanner`, dan Strip Telemetri 5-Pilar Geist Hairline dengan transisi `ClosingSmoothPanel`.                                                                                              | `Navbar.tsx`, `lap-drd/page.tsx`, `DrdSubNavBar.tsx` |
| **Tahap 3: 5 Pilar Laporan & Visualisasi Blok**        | Sempurnakan `Ikhtisar Eksekutif` (termasuk chart Blok Progresif 1–4), `Buku Besar Rekening` (tampilkan `Stand Lalu` & `Stand Akhir`), `Matriks Tarif & Blok`, `Kewilayahan & Rute + Cakupan`, serta layar terpadu `Audit TAA`.                                                                                             | `features/penagihan/drd/components/*`                |
| **Tahap 4: Bill Inspector Drawer & Ekspor Enterprise** | Bangun `DrdBillInspectorSheet` (rincian struk resmi Blok 1–4 & foto meter saat baris diklik) dan integrasikan ekspor penuh CSV / Excel `.xlsx` dengan `EnterpriseTransferProgress`.                                                                                                                                        | `DrdBillInspectorSheet.tsx`, `DrdExportMenu.tsx`     |
| **Tahap 5: Verifikasi & Pengujian Otomatis**           | Jalankan `typecheck`, `eslint`, perbarui/tambah unit & integration test DRD (`tests/drd-vercel-charts.test.ts` + test rekonsiliasi angka closing vs DRD).                                                                                                                                                                  | `tests/drd-vercel-charts.test.ts`                    |

---

## 4. Keputusan Desain untuk Dikonfirmasi

> [!TIP]
> Rekomendasi default telah disiapkan pada poin pertama setiap pertanyaan agar eksekusi dapat langsung berjalan optimal bila Anda setuju.

1. **Perilaku saat memilih Periode `BERJALAN` (Belum Kunci Buku)**:
   - _(Direkomendasikan)_ Tampilkan **Mode Proyeksi Pra-Closing** secara otomatis (menghitung simulasi DRD dari bacaan meter periode berjalan, ditandai jelas dengan badge biru `Simulasi Pra-Closing — Belum Dikunci` dan tombol pintas ke `5. Tutup Bulan`), sehingga konsisten dengan `4. Perbandingan`.
   - _Alternatif_: Hanya tampilkan periode yang sudah `TERKUNCI` di Laporan DRD.
2. **Format Ekspor Laporan DRD**:
   - _(Direkomendasikan)_ Sediakan **dua pilihan ekspor enterprise** sekaligus dengan `EnterpriseTransferProgress`: **CSV (UTF-8 BOM `;`)** untuk olah cepat & **Excel Resmi Multi-Sheet (`.xlsx`)** (berisi sheet Ringkasan Audit, Rekap Tarif, Rekap Wilayah/Rute, dan Rincian Rekening).
3. **Penyimpanan Dokumentasi di Repositori**:
   - Apakah Anda ingin dokumen perencanaan ini juga disimpan permanen di dalam folder repositori `docs/alurbisnis/PERENCANAAN_LAPORAN_DRD.md` saat implementasi dimulai?
