# Kontrak Domain & Arsitektur Multiwilayah Pelayanan (PW1–PW6)

**Status:** Disetujui (Fase 1 Selesai — Acuan Implementasi Fase 2 s.d. Fase 7)  
**Referensi Utama:** [ROADMAP_MULTI_WILAYAH_PW1_PW6.md](file:///E:/Coding/elysia/docs/ROADMAP_MULTI_WILAYAH_PW1_PW6.md)

---

## 1. Keputusan Arsitektur yang Disahkan

Berdasarkan audit 126.940 baris data riil STI (`ProgresCater-PW2.csv` s.d. `ProgresCater-PW6.csv`) dan persetujuan pemilik proyek, ditetapkan empat keputusan arsitektur kanonis berikut:

1. **Source of Truth Wilayah Pelayanan (Dual FK Tervalidasi + Jembatan Geografis M:N)**
   - Kode kanonis wilayah pelayanan di seluruh database, API, dan UI adalah **`PW1`**, **`PW2`**, **`PW3`**, **`PW4`**, **`PW5`**, dan **`PW6`** pada tabel master `wilayah_pelayanan` (berkorespondensi 1:1 dengan `wp_nomor` = `'1'`..`'6'` dari kolom `wpkode` CSV STI).
   - Baik `rute_cater.wilayah_pelayanan_kode` maupun `pelanggan.wilayah_pelayanan_kode` menyimpan FK langsung ke `wilayah_pelayanan.kode`.
   - Untuk rute baca definitif (selain rute penampungan sementara seperti `99999` pada PBPK atau `NULL`), `pelanggan.wilayah_pelayanan_kode` wajib konsisten dengan `rute_cater.wilayah_pelayanan_kode`. Ketidakcocokan ditolak/dikarantina oleh preflight & API.
   - Karena 20 kelurahan dan 13 kecamatan di data STI terbagi lintas 2–3 PW, pemetaan geografis kelurahan ke PW disimpan dalam tabel jembatan Many-to-Many `wilayah_pelayanan_kelurahan` (`(wilayah_pelayanan_kode, kelurahan_kode)`), bukan FK tunggal pada `kelurahan`.

2. **Histori Transaksi & Mutasi Lintas-PW (Snapshot Transaksi + Audit Trail)**
   - Tabel transaksi periodik `daftar_catat`, `cater_baca_meter`, dan `rekening_drd` menyimpan kolom snapshot `wilayah_pelayanan_kode` (FK -> `wilayah_pelayanan.kode`).
   - Laporan DRD, baca meter, tunggakan, dan KPI historis diklasifikasikan menurut **`wilayah_pelayanan_kode` pada saat transaksi terjadi**, sehingga perpindahan pelanggan/rute antar-PW di masa depan tidak mengubah laporan periode yang sudah berjalan/terkunci.
   - Setiap perpindahan pelanggan atau rute lintas-PW serta perubahan scope wilayah pengguna dicatat dalam `riwayat_mutasi_wilayah` (memuat nilai sebelum/sesudah, rute sebelum/sesudah, tanggal efektif, alasan, dan aktor).

3. **Siklus Periode, Impor, dan Closing Mandiri per-PW (`periode_penagihan_wilayah`)**
   - Status siklus bulanan (`BERJALAN` / `TERKUNCI`, target master PEL, waktu tutup/buka buku, serta snapshot `jumlah_sl`, `total_m3`, `total_tagihan`) dikelola per `(periode, wilayah_pelayanan_kode)` pada tabel `periode_penagihan_wilayah`, sementara `periode_penagihan` dipertahankan sebagai ringkasan agregat lintas-PW / kompatibilitas Kantor Pusat.
   - Trigger immutability PostgreSQL (`0030` -> diperbarui pada `0031`) memeriksa status `TERKUNCI` spesifik pada `(periode, wilayah_pelayanan_kode)` baris yang bersangkutan (serta fallback kunci global hanya bila seluruh PW dikunci), sehingga penutupan buku atau impor satu PW tidak memblokir PW lain pada periode `thbl` yang sama.

4. **Satu Aplikasi & Database Terpadu (Single-PW, Multi-PW, dan Cross-Wilayah/Kantor Pusat)**
   - Otorisasi cakupan wilayah pengguna disimpan secara terstruktur di `user_wilayah_pelayanan_scope` (`user_id`, `wilayah_pelayanan_kode`, `is_primary`, `valid_from`, `valid_to`).
   - Mendukung akun 1-PW (otomatis terkunci ke PW tersebut), akun multi-PW (hanya dapat memilih dari daftar PW yang ditugaskan), dan akun lintas-wilayah / Kantor Pusat (`SUPERADMIN`, `DIREKSI`, `EXECUTIVE`, atau pegawai `KANTOR_PUSAT` yang berwenang melihat satu PW maupun agregat `ALL`).
   - Penegakan scope dilakukan di layer service/query melalui `WilayahScopeContext` yang dipakai bersama oleh Elysia HTTP router dan Next.js Server Components (RSC). **Tidak ada fallback diam-diam ke `PW5`.**

---

## 2. Diagram Relasi Entitas (ERD Multiwilayah)

```mermaid
erDiagram
    wilayah_pelayanan {
        varchar kode PK "PW1..PW6"
        varchar wp_nomor UK "1..6"
        varchar nama
        varchar nama_kantor
        text alamat_kantor
        varchar telepon_kantor
        double latitude
        double longitude
        boolean aktif
        int urutan
    }
    rute_cater {
        varchar kode PK
        varchar wilayah_pelayanan_kode FK "nullable hanya untuk rute sementara 99999"
        varchar seksi_kode
        varchar pencatat_default FK
    }
    petugas_cater {
        varchar id PK
        varchar wilayah_pelayanan_kode FK
        varchar nama
    }
    pelanggan {
        varchar nolg PK "11 char alfanumerik"
        varchar wilayah_pelayanan_kode FK
        varchar rute_kode FK
        varchar kelurahan_kode FK
        varchar no_meter FK
    }
    wilayah_pelayanan_kelurahan {
        varchar wilayah_pelayanan_kode PK,FK
        varchar kelurahan_kode PK,FK
        varchar sumber_mapping
        int jumlah_pelanggan_aktif
    }
    user_wilayah_pelayanan_scope {
        text user_id PK,FK
        varchar wilayah_pelayanan_kode PK,FK
        boolean is_primary
        timestamp valid_from
        timestamp valid_to
    }
    periode_penagihan_wilayah {
        varchar periode PK
        varchar wilayah_pelayanan_kode PK,FK
        varchar status "BERJALAN | TERKUNCI"
        int jumlah_sl
        numeric total_m3
        numeric total_tagihan
    }
    daftar_catat {
        text id PK
        varchar periode
        varchar nolg FK
        varchar wilayah_pelayanan_kode FK
    }
    cater_baca_meter {
        text id PK
        varchar thbl
        varchar nolg FK
        varchar wilayah_pelayanan_kode FK
    }
    rekening_drd {
        text id PK
        varchar thbl
        varchar nolg FK
        varchar wilayah_pelayanan_kode FK
    }
    pengaduan {
        text id PK
        varchar nomor_tiket UK
        varchar pelanggan_id FK
        varchar wilayah_pelayanan_kode FK
    }
    riwayat_mutasi_wilayah {
        text id PK
        varchar entity_type "PELANGGAN | RUTE | USER_SCOPE"
        text entity_id
        varchar wilayah_lama FK
        varchar wilayah_baru FK
        timestamp effective_at
        text alasan
        text actor_user_id FK
    }

    wilayah_pelayanan ||--o{ rute_cater : "cakupan rute"
    wilayah_pelayanan ||--o{ petugas_cater : "penempatan petugas"
    wilayah_pelayanan ||--o{ pelanggan : "cakupan pelanggan"
    wilayah_pelayanan ||--o{ wilayah_pelayanan_kelurahan : "cakupan kelurahan"
    wilayah_pelayanan ||--o{ user_wilayah_pelayanan_scope : "otorisasi akun"
    wilayah_pelayanan ||--o{ periode_penagihan_wilayah : "siklus bulanan"
    wilayah_pelayanan ||--o{ daftar_catat : "snapshot DPM"
    wilayah_pelayanan ||--o{ cater_baca_meter : "snapshot bacaan"
    wilayah_pelayanan ||--o{ rekening_drd : "snapshot tagihan"
    wilayah_pelayanan ||--o{ pengaduan : "scope pengaduan"
    wilayah_pelayanan ||--o{ riwayat_mutasi_wilayah : "audit mutasi"
```

---

## 3. Aturan Khusus Data & Validasi Lintas-PW

1. **Format `nolg` Alfanumerik**: `nolg` memiliki panjang hingga 20 karakter di DB (11 karakter alfanumerik di STI, termasuk awalan seperti `00A00101132` pada PW2 dan PW3). Seluruh input pencarian/validasi web & mobile wajib mengizinkan karakter alfanumerik (`[A-Za-z0-9]`), bukan hanya digit numerik.
2. **Isolasi `water_meter` Lintas-PW**: Nomor seri meter tercetak (`nometer`) memiliki >2.950 duplikasi lintas berkas PW2–PW6. Saat impor, apabila `no_meter` mentah duplikat di dalam berkas *atau* sudah tertaut ke `nolg` lain di database, ETL membuat entri aset meter tersintesis unik per pelanggan (`DUP_${nolg}` / `INVALID_${nolg}`) dan menyimpan nomor seri asli di `pelanggan.no_meter_asli`.
3. **Pelanggan Tanpa Rute / Rute Sementara `99999`**: Diizinkan memiliki `rute_kode = NULL` atau `rute_kode = '99999'` selama `pelanggan.wilayah_pelayanan_kode` terisi valid (`PW1`–`PW6`). Rute sementara `99999` ditandai `status_sementara = true` dengan `wilayah_pelayanan_kode = NULL` agar tidak memicu konflik kepemilikan rute tunggal.
4. **Kontrak Parameter API**:
   - Query filter wilayah memakai parameter `pw` (alias kompatibilitas: `wilayahPelayanan`) dengan nilai `'PW1'`..`'PW6'` atau `'ALL'` (khusus user lintas-wilayah/multi-PW).
   - Kode wilayah tidak dikenal (mis. `PW9`, `XYZ`) menghasilkan `400 Bad Request`.
   - Permintaan ke PW di luar `allowedWilayah` pengguna menghasilkan `403 Forbidden` (dan dicatat pada log observabilitas).
   - Akses record detail by ID (`nolg`, `caterId`, `pengaduanId`, `ruteKode`) di luar `allowedWilayah` pengguna ditolak (`403 Forbidden` / tidak diungkap).

---

## 4. Batasan Data Eksternal Saat Ini (Tidak Dikarang)

- **Berkas `ProgresCater-PW1.csv`**: belum tersedia di repositori. Ini bersifat opsional dan tidak menghambat startup, daftar wilayah, filter, atau impor wilayah lain.
- **Poligon `area_layanan` selain PW5**: repositori saat ini baru memiliki poligon kelurahan untuk cakupan PW5 (+ sebagian kelurahan perbatasan). Endpoint GIS/cakupan wilayah mengembalikan data riil sesuai database (atau daftar kosong `0` secara jujur untuk PW yang belum diimpor/belum memiliki poligon, **tanpa angka fallback PW5**).
- **Metadata Kantor Cabang PW1–PW6**: alamat, nomor telepon, dan koordinat kantor pada tabel `wilayah_pelayanan` dibiarkan `NULL` pada seed awal hingga diisi oleh administrator/pemilik data resmi.

## 5. Kontrak Operasional Multi-PW

Bagian ini melengkapi model data dengan aturan UI/API untuk mutasi pelanggan, rute, penugasan petugas, PBPK, dan pemutusan. Keterangan "sudah diterapkan" di sini berarti ada implementasi kode; bukan bukti bahwa seluruh alur sudah diuji pada browser atau database target.

1. **Rute dan petugas**
   - Rute baru harus menerima `wilayah_pelayanan_kode` secara eksplisit; daftar petugas untuk rute baru difilter berdasarkan PW yang dipilih.
   - Rute dengan PW hanya boleh ditugaskan kepada petugas pada PW yang sama, baik melalui penugasan tunggal maupun batch. Pengecualian hanya untuk rute sementara yang memang tidak memiliki PW.
   - Daftar rute, filter, dan pilihan rute tujuan menampilkan kode PW. Error pemuatan opsi tidak boleh disamarkan menjadi pilihan kosong.
2. **Penggabungan/pemindahan pelanggan antar-rute**
   - Cakupan asal mengikuti scope pengguna dan daftar pelanggan hanya boleh dibaca dalam scope tersebut.
   - Akun yang berwenang pada kedua wilayah dapat memindahkan pelanggan lintas-PW. Backend harus memeriksa akses ke PW asal dan tujuan, memperbarui PW pelanggan serta snapshot DPM yang masih terbuka, dan menulis audit mutasi wilayah. UI harus memperlihatkan PW asal dan tujuan sebelum konfirmasi; operasi lintas-PW tidak boleh tersirat hanya dari kode rute.
3. **Mutasi pelanggan dan target rute**
   - Target wilayah ditentukan oleh rute tujuan, bukan teks bebas atau tebakan dari alamat. Kedua PW (asal dan tujuan) harus diotorisasi server-side.
   - Setelah mutasi, snapshot pada periode yang belum terkunci disinkronkan dengan rute dan PW tujuan. Periode yang sudah terkunci tidak ditulis ulang.
4. **PBPK dan pemutusan**
   - Opsi rute PBPK beserta daftar pelanggan harus menampilkan kode PW, terutama ketika akun dapat mengakses lebih dari satu wilayah.
   - Pembacaan/penulisan PBPK tetap mengikuti scope dan status periode per-PW. Lulus typecheck atau unit test tidak menggantikan validasi flow browser dan hak akses.
   - Form pemutusan tidak boleh mengirim nama petugas, nomor dokumen, stand meter, atau bukti foto contoh sebagai data aktual. Field yang diwajibkan harus jelas dan divalidasi; referensi foto berupa teks bukan bukti bahwa file benar-benar diunggah.
5. **Kontrak empty/error**
   - PW tanpa data menampilkan empty state untuk PW tersebut, tanpa mengganti ke PW5 atau mempertahankan hasil wilayah sebelumnya.
   - Kegagalan endpoint opsi atau data harus terlihat sebagai error, bukan state sukses dengan daftar kosong.
6. **Dashboard dan analytics**
   - Next.js Server Components yang memanggil service dengan agregasi lintas-PW wajib menggabungkan scope sesi dengan preferensi cookie `cater_pw` melalui `applyWilayahSelection`, lalu meneruskan scope efektif ke service.
   - Total, grafik, tren, dan daftar periode pada halaman harus memakai scope yang sama; cookie tetap preferensi UI, bukan otorisasi.
7. **GET read-only dan mutasi eksplisit**
   - Endpoint GET yang dipanggil saat render, refresh, prefetch, atau hover tidak boleh membuat atau memperbarui baris operasional.
   - Rekonsiliasi bacaan ke DPM pada PBPK dan pratinjau closing adalah POST terpisah yang memerlukan otorisasi eksekutor, konfirmasi eksplisit (`konfirmasi: true`), scope PW efektif, serta pemeriksaan status periode/kunci PW dan konsistensi snapshot sebelum menulis.
   - Lock diterapkan all-or-nothing terhadap seluruh PW dalam scope efektif (termasuk `ALL`): jika satu PW target terkunci, seluruh operasi ditolak sebelum perubahan dan respons menyebut PW yang terkunci. Tidak boleh ada sukses parsial yang tidak dilaporkan.
   - Rekonsiliasi harus idempoten. Ketidakcocokan PW pada master, bacaan, atau DPM harus menghentikan mutasi dan dilaporkan sebagai konflik; scope kosong atau periode yang tidak tersedia tidak boleh membuat baris DPM.
   - Pratinjau tanpa baris DPM tetap menampilkan target DPM yang kosong dan memblokir closing ketika bacaan tersedia. Pratinjau tidak boleh menyamarkan kondisi ini sebagai DPM lengkap.
   - Saat ini aksi eksplisit tersedia dari PBPK dan Monitoring Tutup Bulan. DPM belum memiliki penyimpanan audit aktor yang sesuai; jangan mengklaim audit aktor persisten sampai mekanismenya disetujui dan tersedia.
8. **KPI per-PW dan data tanpa formula**
   - Tabel `kpi_realisasi` saat ini tidak memiliki dimensi PW. Sinkronisasi scoped hanya menghasilkan nilai untuk respons scope tersebut dan dilarang menulis ke baris realisasi korporat.
   - Untuk indikator yang tidak memiliki sumber/definisi/denominator terukur, kembalikan `null`/belum diukur; jangan memakai nilai korporat, angka sintetis, atau proxy indikator lain.
   - Nilai regional yang dihitung tetap berstatus provisional sampai pemilik KPI menyetujui formula, sumber, dan denominator. Nilai `null` bukan skor nol.
9. **Data lintas-PW yang memang global**
   - Broadcast tanpa kode PW boleh dibaca dalam scope terbatas sebagai pengumuman global, tetapi tidak boleh diedit/dihapus oleh akun terbatas; list dan detail harus konsisten.
   - Data cakupan DRD per kelurahan dan aset GIS yang belum memiliki pemetaan PW tidak boleh diberi label sebagai data khusus PW. Layer survei yang saat ini hanya mencakup PW5 harus tetap diberi label cakupan yang jelas.

Audit kode terbaru mengonfirmasi sebagian aturan di atas telah diterapkan, termasuk GET read-only dan POST rekonsiliasi eksplisit pada PBPK/closing. Ini belum membuktikan seluruh halaman atau role aman melalui browser/database; status per modul, validasi, serta blocker tercatat pada roadmap.

## 10. Update audit UI/Pembaruan operasional (20 Desember 2026)

1. Peta monitoring spasial kini membedakan loading, empty, dan error. Respons API/malformed tidak lagi diperlakukan sebagai data nol; fallback koordinat contoh dihapus dari GeoJSON pelanggan.
2. Audit penagihan menemukan bahwa detail dan write path perlu menerapkan PW aktif selain authorization account. DRD detail dan scope write terkait telah diperketat; 23 test terarah lulus pada batch audit.
3. Audit langganan/pencatatan meter/rute mengklasifikasikan 44 entrypoint dan menemukan perbaikan pada impor foto, kunci periode LapDataMeter, dan filter petugas-rute legacy. Tujuh test terarah lulus.
4. Data broadcast global dapat dibaca lintas scope, sedangkan mutasi tetap dibatasi. Reset template lama dinonaktifkan di UI dan API (`410 BROADCAST_RESET_REMOVED`) agar tidak menanamkan demo sebagai data aktual.
5. Modal detail dan komunikasi landing tidak boleh membuat fallback PW5. Field lokasi kosong harus dinyatakan tidak tersedia atau “wilayah tidak dinyatakan”, bukan diberi label PW5.
6. Dashboard, analytics, KPI, GIS, rute, penagihan, dan closing masih membutuhkan browser/e2e lintas-role dan database nonproduksi. Tidak ada migration, seed, backfill, import, atau mutasi database yang dijalankan dalam batch audit ini.

## 11. Gate produksi 20 Desember 2026

- Inventaris 138 route aktif telah dibuat. Route statis/auth/docs dipisahkan dari route operasional.
- Smoke browser terautentikasi berhasil untuk batch representatif dashboard, analytics, KPI, GIS, impor, pelanggan, pengaduan, rute, laporan, closing, pengaturan, broadcast, dan landing CMS.
- Route placeholder kini hanya menampilkan status “Modul belum tersedia”; angka ringkasan dan data area palsu dihapus.
- Build produksi berhasil memakai `next build --webpack`; build Turbopack bawaan workspace tetap perlu diuji terpisah pada lingkungan CI yang bersih.
- Typecheck web/backend dan 20 tes terarah lintas scope lulus. Hasil ini bukan bukti bahwa semua 138 route telah diuji browser/database.
- Status siap produksi tetap diblokir oleh validasi akun lintas-role, database nonproduksi, formula KPI, audit aktor, ekspor volume besar, dan mapping GIS/DRD. Tidak ada wilayah yang wajib ada agar aplikasi berjalan; data absennya adalah empty state normal.

## 12. Persentase dan backlog produksi

Status siap produksi saat ini: **84%**. Fase route placeholder ditutup, wilayah dinamis termasuk `KA/TB/CA/PW7/PW12` dan nama/kode arbitrer lain, serta 19 redirect bekerja. Roadmap utama [ROADMAP_MULTI_WILAYAH_PW1_PW6.md](./ROADMAP_MULTI_WILAYAH_PW1_PW6.md) berisi formula gate, bukti, dan instruksi bertahap.

Urutan pengerjaan berikutnya:

1. Fase A: tutup 19 route `MenuPage` dan seluruh 404, lalu uji browser.
2. Fase B: uji Playwright/e2e satu-PW, multi-PW, HQ, dan tanpa penugasan.
3. Fase C: migration/import/rollback/reconciliation pada database nonproduksi setelah persetujuan.
4. Fase D: finalisasi source-of-truth KPI, GIS, DRD, histori, audit aktor, ekspor, dan runbook.

Tidak ada persentase yang boleh dinaikkan hanya berdasarkan typecheck/build. Kenaikan wajib disertai bukti tes, browser, atau rekonsiliasi data yang dapat diaudit.
