# Roadmap Implementasi Multiwilayah Pelayanan PW1-PW6

**Status:** Rencana pengerjaan dinamis; nama/kode wilayah sepenuhnya berasal dari master/import. PW1-PW6 dan format lain hanya kompatibilitas/seed.
**Tujuan:** Menjadi instruksi kerja bertahap bagi AI Agent untuk menyiapkan database, backend, impor data, UI, dan hak akses multiwilayah.
**Prinsip utama:** Wilayah pelayanan adalah dimensi bisnis yang terstruktur dan konsisten, bukan teks label PW yang ditambahkan secara terpisah di tiap halaman.

## 1. Kondisi awal dan status implementasi

### Baseline audit

Audit awal menemukan master pelanggan tanpa FK wilayah pelayanan, atribut wilayah GIS berbentuk teks, ETL default PW5, dan endpoint cakupan yang mengagregasi data tanpa filter PW tetapi berlabel PW5. Temuan tersebut adalah baseline sebelum rangkaian perubahan multiwilayah di working tree; beberapa sudah memiliki implementasi baru. Titik awalnya tetap dapat ditinjau di `packages/db/src/schema/pelanggan.ts`, `packages/db/src/schema/geo.ts`, `packages/db/src/etl/import-progres-cater.ts`, dan `apps/web/src/app/api/public/wilayah-cakupan/route.ts`.

### Progress check - 2026-12-20

| Area | Status saat diperiksa | Bukti / pekerjaan berikutnya |
|---|---|---|
| Audit dan keputusan arsitektur | **Terdokumentasi** | `docs/ARSITEKTUR_MULTI_WILAYAH_PW1_PW6.md` mencatat model, scope, histori, dan periode per-PW. Pastikan mapping/sumber data yang disetujui tersedia untuk semua wilayah. |
| Skema database | **Fondasi diimplementasikan; validasi database belum tuntas** | Ada master PW, FK/snapshot, tabel mapping/scope/periode, dan migration `0031_multi_wilayah_pw1_pw6.sql`. Belum ada bukti migration/backfill berhasil dijalankan dan direkonsiliasi terhadap database target. |
| ETL dan backfill | **Dinamis; wilayah tanpa sumber tidak memblokir aplikasi** | Skrip mencari master wilayah aktif dan melewati berkas yang tidak tersedia. PW1/PW2/PW3 dan wilayah lain bersifat opsional; impor hanya memproses berkas yang dipilih. |
| Scope dan filter backend | **Perubahan luas tersedia; pilihan aktif kini divalidasi server-side** | Cookie pilihan `cater_pw` diproses bersama scope user dan tetap dibatasi `allowedWilayah`; default user scoped adalah primary PW, sedangkan cross-scope dapat memilih `ALL`. Fallback PW5 pada layanan capaian dihapus. Integrasi endpoint, ekspor, dan mutasi tetap perlu dites. |
| UI web/mobile | **Web parsial; belum siap diklaim multiwilayah penuh** | Navbar menjadi satu-satunya selector global; halaman Capaian membaca scope tersebut dan navbar menyembunyikan `Semua PW` di halaman itu karena capaian membutuhkan satu PW. Panel peta memakai preferensi bersama. Peta Wilayah Operasional kini meneruskan scope auth ke query utama; layer survei diberi label PW5-only. Data pipa/sumber air yang belum dipetakan per-PW disembunyikan pada scope PW terbatas dan tidak lagi diganti angka/lokasi contoh. Filter penggabungan/mutasi rute memakai opsi API sesuai scope, tanpa default WP5. Impor Master kini memiliki staging CSV per-PW dan preview/apply batch; rinciannya serta batas validasi tercatat di bagian 12. Manajemen pengguna memakai opsi API yang diizinkan dan mendukung multi-scope. Komponen siaran publik/admin hanya membaca backend; prefill, cache lokal, dan fallback data statis di jalur baca telah dihapus. Radar statis dilabeli simulasi. Reset manual siaran berbasis template lama sudah dinonaktifkan di UI dan API (`410 BROADCAST_RESET_REMOVED`). Pemetaan aset pipa/sumber air, audit error-vs-empty di layanan GIS lain, mobile, browser/e2e lintas-role, dan validasi database nonproduksi masih perlu dituntaskan. |
| Test dan quality gate | **Validasi terarah lulus; monorepo masih merah** | Test Impor Master: 12 lulus; test ETL/konfigurasi seed: 25 lulus; test helper wilayah/scope: 7 lulus. Typecheck `apps/web` lulus setelah perbaikan GIS; typecheck backend lulus pada validasi sebelumnya. ESLint terarah untuk manajemen pengguna dan tiga komponen GIS lulus. `bun run typecheck` sebelumnya masih melaporkan 160 diagnostic monorepo; migration/API/UI/e2e belum tervalidasi. |
| Rollout | **Belum dimulai** | Perlu validasi data nonproduksi, rekonsiliasi, persetujuan pemilik data, dan runbook sebelum produksi. |

**Kesimpulan saat ini:** Fondasi skema dan backend telah berkembang, tetapi dukungan UI/UX belum lengkap dan belum boleh disebut sempurna/siap rilis. Navbar kini menjadi satu-satunya filter wilayah pada halaman Capaian; pada halaman itu opsi `Semua PW` disembunyikan karena perhitungan membutuhkan satu wilayah. Panel peta, Peta Wilayah Operasional, dan dua alur rute memakai preferensi/opsi scope tanpa default diam-diam ke PW5. Impor Master kini mendukung staging CSV per-PW dan batch parsial (lihat bagian 12), tetapi belum tervalidasi melalui browser, endpoint integrasi, atau eksekusi pada database nonproduksi. Form manajemen pengguna memuat daftar PW dari API sesuai otorisasi dan mendukung beberapa scope saat membuat maupun memperbarui pengguna. Radar statis diberi label simulasi. Jalur siaran tidak lagi melakukan auto-seed atau fallback data statis/cache pada pembacaan; error API ditampilkan, sedangkan respons kosong tidak mempertahankan data lama. Pekerjaan tersisa mencakup relasi PW broadcast yang terstruktur, desain ulang reset template siaran lama, audit seluruh halaman, pemetaan aset GIS yang masih global dan pemisahan state error dari empty state di service lain, mobile, serta e2e/browser. Typecheck web dan backend untuk perubahan impor ini lulus; typecheck monorepo/DB tsconfig masih memiliki diagnostik lintas-package dan belum ada validasi browser/e2e.

### Lanjutan audit sumber ETL dan seed - 2026-12-20

- Discovery lokal hanya memeriksa nama dan ukuran berkas: `packages/db/data/raw/progres/` memiliki `ProgresCater-PW2.csv` sampai `ProgresCater-PW6.csv`; `ProgresCater-PW1.csv` tidak tersedia. Ketidakhadiran PW1 atau wilayah lain tidak memblokir startup, seed, UI, atau impor wilayah yang tersedia.
- Perubahan kode menghilangkan pemilihan sumber PW5 diam-diam: ETL kini mewajibkan `csvPath` atau `targetPw`; CSV yang tidak memiliki wilayah terdeteksi juga ditolak sebelum jalur preview/apply dapat menerima data tanpa scope.
- Orkestrasi apply multi-PW memeriksa semua berkas target terlebih dahulu dan membatalkan batch bila satu target tidak memiliki sumber. Jalur seed menjalankan preview seluruh target terlebih dahulu dan menerapkan batch dalam satu transaksi.
- `db:seed`, `db:seed:transaksi`, dan modul ETL pelanggan kini mewajibkan `SEED_PWS` sebagai daftar eksplisit, misalnya `SEED_PWS=PW2,PW3`. Tidak ada daftar default; gunakan hanya PW yang sumbernya memang tersedia. Jalur GIS/verifikasi dan template siaran khusus PW5 dilewati bila PW5 tidak termasuk target; rekonsiliasi kelurahan dibatasi ke PW yang dipilih.
- Modul ETL seed memeriksa data pelanggan per-PW agar keberadaan data pada satu wilayah tidak membuat wilayah target lain ikut terlewati.
- **Validasi kode:** 25 test terkait ETL, konfigurasi seed, dan Impor Master lulus; `git diff --check` bersih. `bunx tsc --noEmit -p packages/db/tsconfig.json` gagal pada empat diagnostik alias lama di `packages/backend` (`@/config/navigasi`, `@cater/backend/lib/env`, dan `@cater/backend/domain/cater/anomali-evaluator`); tidak ada diagnostik yang menunjuk file perubahan ini. Typecheck monorepo juga tetap gagal pada diagnostik lintas-package/mobile yang sudah ada, termasuk path alias dan error test. Tidak ada seed, backfill, impor, migrasi, atau operasi database tulis yang dijalankan.
- **Status historis saat catatan ini dibuat:** data sumber PW1 belum ada, tetapi bukan prasyarat. Batch Impor Master kini mendukung wilayah dinamis; assignment, GIS non-PW5, audit seluruh halaman/mobile, dan e2e tetap dapat dilanjutkan untuk wilayah yang tersedia.

### Progress UI assignment pengguna - 2026-12-20

- Form manajemen pengguna memuat opsi `PW` dari `/api/master/wilayah-pelayanan?onlyAllowed=true`; daftar statis PW1-PW6 dihapus. Loading, error, dan scope kosong terlihat terpisah.
- Form membuat akun mengirim `wilayahScopes` berisi semua PW terpilih dan mempertahankan `wilayahKerja` sebagai wilayah utama. Form edit role/status juga dapat menambah atau melepas scope tambahan; wilayah utama ditampilkan dan tidak bisa dilepas tanpa pemindahan.
- API update client menerima field `wilayahKerja` dan `wilayahScopes`; backend tetap melakukan validasi dan menolak scope di luar cakupan actor.
- Daftar pengguna menampilkan semua scope yang ditugaskan, bukan hanya wilayah kerja utama.
- Verifikasi: `bunx tsc --noEmit -p apps/web/tsconfig.json` lulus; ESLint terarah untuk `KelolaManajemenUser.tsx` dan `api.ts` lulus. Browser/e2e belum dijalankan, sehingga interaksi runtime dan otorisasi per-role belum dibuktikan end-to-end.
- Sisa terkait pengguna: uji browser dengan akun lintas-PW dan akun terbatas, pastikan pilihan kantor pusat sesuai role, dan pastikan endpoint `/api/master/wilayah-pelayanan` menangani empty/error sesuai pesan UI.

### Progress scope Peta Wilayah Operasional - 2026-12-20

- Audit call-chain menemukan `PetaWilayahView` memanggil service pelanggan, rute, pengaduan, dan ringkasan tanpa `WilayahScopeContext`. Pada pemanggilan tanpa scope, helper query memperlakukan permintaan sebagai tidak terfilter; akibatnya akun satu-PW dapat melihat data peta lintas-PW. Ini adalah temuan isolasi data yang harus dianggap serius.
- Perbaikan: RSC kini mengambil session dan cookie `cater_pw`, memvalidasi preferensi dengan `applyWilayahSelection`, lalu meneruskan scope efektif ke geometri kelurahan/kecamatan, rute, statistik dan titik pelanggan, potensi/eks-pelanggan, pengaduan, kebocoran, dan ringkasan. Backend tetap menentukan `allowedWilayah`; cookie bukan otorisasi. Tanpa session, halaman redirect ke login.
- Layer survei `Data_verifikasi.geojson` tetap khusus PW5. Panel peta kini memberi keterangan cakupan: PW5 saja, parsial untuk agregat/multi-PW, atau belum tersedia untuk PW yang dipilih. Tidak ada data survei PW5 yang disajikan sebagai angka PW lain.
- Layer pipa dan sumber air belum memiliki pemetaan wilayah tervalidasi. Untuk scope PW terbatas, data aset global sekarang tidak dimuat/ditampilkan dan layer dinonaktifkan; hanya scope Semua PW yang dapat melihatnya dengan pemberitahuan bahwa cakupannya global. Fallback angka contoh pada statistik pipa, fallback GeoJSON pipa yang dapat berbeda sumber dari statistik, dan lokasi placeholder sumber air di UI dihapus; kegagalan query pipa/sumber air/statistik kini diteruskan sebagai error, bukan ditampilkan sebagai sukses atau data kosong. Service GIS lain masih memiliki jalur yang meredam error menjadi daftar/nilai nol; state error terpisah tetap perlu ditangani.
- Verifikasi: typecheck `apps/web` dan `packages/backend` lulus; test `wilayah-pelayanan` (7) lulus; ESLint terarah untuk tiga komponen web GIS dan service backend lulus; `git diff --check` lulus. ESLint mencetak warning konfigurasi `no-html-link-for-pages` karena repo tidak memiliki direktori `pages`. Belum ada browser/e2e atau pengujian dengan akun scoped; tidak ada operasi database tulis.

### Audit UI/UX terbaru - 2026-12-20

Audit ini adalah pemeriksaan kode dan perbaikan UI yang terbatas, **bukan** bukti bahwa setiap halaman/runtime database sudah tervalidasi. Jangan menyimpulkan bahwa PW1-PW6 sudah berisi data hanya karena opsi wilayah tersedia.

**Perbaikan yang sudah diterapkan dan diverifikasi**

- `apps/web/src/lib/wilayah-preference.ts` menjadi helper baca/tulis preferensi `cater_pw`; cookie tetap hanya preferensi UI dan bukan sumber otorisasi.
- Capaian sebelumnya menampilkan selector lokal kedua selain selector navbar. Selector lokal telah dihapus agar tidak ada dua filter yang berpotensi berbeda; navbar sekarang menjadi satu-satunya kontrol, menampilkan kode PW ringkas, dan menjadi sumber scope Capaian.
- Capaian memerlukan satu PW, bukan agregat. Saat route Capaian aktif, navbar menyembunyikan pilihan `Semua PW`; jika preferensi global sebelumnya `ALL`, control menampilkan `Pilih PW` sampai pengguna memilih satu wilayah.
- Panel peta pelanggan memakai preferensi bersama, mengirim PW terpilih ke API cakupan, serta menampilkan state loading/kosong/error tanpa statistik pelanggan contoh.
- Form Penggabungan Rute dan Mutasi Rute tidak lagi memulai/mengosongkan pilihan ke `WP 5`. Opsi dibaca dari API sesuai scope, label diringkas menjadi kode PW, dan pilihan awal hanya mengikuti cookie bila diizinkan (atau otomatis bila hanya ada satu opsi). Penggabungan Rute mengubah preferensi global; wilayah tujuan Mutasi Rute tetap dibedakan sebagai tujuan operasi.
- Filter urutan rute pada Pemetaan Petugas menampilkan kode PW saja.
- Pada audit tanggal ini, Impor Master meminta target PW eksplisit untuk satu CSV per operasi. Implementasi batch yang menggantikan kontrak ini dicatat pada bagian 12.
- Form manajemen pengguna tidak lagi memakai opsi PW statis: opsi berasal dari API `onlyAllowed=true`, pembuatan dan edit mendukung multi-scope, scope utama ditandai, dan tabel menampilkan semua scope. Backend tetap menjadi batas otorisasi. Validasi browser/e2e per-role masih pending.
- Form dokumentasi broadcast tidak lagi memprefill lokasi, isi kegiatan, atau kontak PW5 yang merupakan contoh; fallback lokasi ke PW5 di payload dihapus. Lokasi saat ini tetap input teks bebas dan belum merupakan relasi PW terstruktur.
- Service broadcast tidak lagi menanam data contoh otomatis saat tabel kosong atau mengembalikan template statis/cache saat query gagal. Komponen landing dan dashboard siaran membaca API sebagai sumber kebenaran; respons kosong menghasilkan daftar kosong, kegagalan API menghasilkan pesan error, dan pengiriman yang gagal tidak diklaim tersimpan di cache browser.
- Radar di landing page masih memakai dataset statis. Header dan banner sudah menandainya secara jelas sebagai simulasi/bukan data operasional atau pemetaan resmi; integrasi ke sumber data aktual belum dilakukan.
- Test impor master: 12 lulus. Typecheck backend/web lulus. Lint web berakhir sukses tanpa error dengan 38 warning lint pada file yang tidak disentuh. `git diff --check` untuk file tugas lulus. Belum dilakukan pengujian browser/e2e.

**Temuan tersisa yang wajib diselesaikan sebelum menyatakan UI/UX lengkap**

1. **Impor Master:** status pada audit saat itu adalah satu CSV per operasi. Batch CSV terpisah per-PW kini telah diimplementasikan; lihat bagian 12 untuk kontrak, validasi, dan pekerjaan yang masih pending.
2. **Jalur seed memilih target eksplisit; file wilayah yang hilang tidak menghambat wilayah lain.** `packages/db/src/seed.ts`, `seed-transaksi.ts`, dan modul ETL membaca `SEED_PWS`; ETL tanpa target tetap ditolak. Preview target yang tersedia mendahului apply, sedangkan file wilayah yang hilang dilewati. Jangan jalankan seed nyata tanpa persetujuan eksplisit.
3. **Konten statis dan komunikasi wilayah belum selesai.** `RadarWilayahSection.tsx` menyatakan bahwa data contoh bukan kondisi aktual, tetapi harus diganti sumber data resmi sebelum digunakan secara operasional. Form dokumentasi broadcast tidak lagi memiliki prefill/fallback PW5, tetapi lokasi masih bebas-teks dan belum menyimpan relasi PW kanonis; cek data broadcast yang sudah ada sebelum migrasi. Form manajemen user sudah memakai opsi scope API dan payload multi-PW; uji browser/backend per-role masih perlu dilakukan. `apps/web/src/data/broadcast.ts` masih dipakai oleh aksi Reset manual yang menghapus daftar siaran dan mengisinya kembali dengan template lama, termasuk contoh PW5. Jangan jalankan aksi tersebut; desain ulang atau hapus setelah persetujuan produk. Lanjutkan audit konten broadcast, `ProfilKontakView.tsx`, dan titik lain; bedakan data resmi, demo berlabel, dan arsip.
4. **GIS sudah menerapkan scope pada jalur utama Peta Wilayah, tetapi belum selesai.** `PetaWilayahView` sekarang meneruskan auth scope dan cookie preference ke query pelanggan, rute, pengaduan, dan laporan. Lapisan survei `Data_verifikasi.geojson` tetap hanya PW5 dan diberi keterangan cakupan. Verifikasi akses nyata per-role, state error vs kosong, serta pemetaan aset pipa/sumber air yang masih global belum selesai.
5. **Audit seluruh halaman belum selesai.** Lanjutkan inventaris daftar, detail pelanggan, validasi kontak/GPS, peta, laporan, billing/DRD, closing, KPI, dashboard, pengaturan, ekspor, pagination, dan komponen mobile. Untuk setiap halaman catat endpoint, sumber filter (cookie/URL/state), scope yang dikirim, perilaku saat kosong/error, dan apakah total/tabel/grafik/ekspor memakai filter yang sama.
6. **Keterbatasan verifikasi data runtime.** Belum ada rekonsiliasi read-only terhadap database target dalam pekerjaan ini. Jangan menjalankan reset, truncate, seed yang menulis, backfill, atau impor pada database yang sedang dipakai. Sebelum rollout, minta persetujuan eksplisit, buat backup, gunakan database nonproduksi, lalu laporkan jumlah/mismatch per PW.

**Acceptance UI/UX per halaman**

- PW yang terlihat aktif sama dengan PW pada request, hasil, total, peta, grafik, pagination, dan ekspor.
- PW yang tidak memiliki data menampilkan nol/empty state yang jujur; tidak mengambil data PW5, cache wilayah sebelumnya, data contoh, atau label wilayah lain.
- Loading, error API, scope kosong, dan akses ditolak memiliki state yang berbeda dan dapat dipahami; error tidak disamarkan menjadi daftar kosong.
- User satu-PW tidak bisa memilih PW lain; user multi-PW hanya melihat wilayah yang diberikan API. Validasi backend tetap wajib.
- Filter lokal yang mengubah scope global menyimpan preferensi dan menyinkronkan navbar. Pilihan tujuan transaksi (misalnya tujuan mutasi) diberi label tujuan dan tidak menyamar sebagai filter aktif.
- Impor menampilkan PW yang akan ditulis sebelum apply, menolak file/row campuran atau tak terpetakan sesuai kontrak, dan tidak memiliki fallback otomatis ke PW5.

## 2. Tujuan dan batas lingkup

### Tujuan

1. Memastikan setiap pelanggan aktif dapat ditentukan wilayah pelayanannya dengan aturan resmi yang dapat diaudit.
2. Memisahkan enam wilayah pelayanan tanpa mengubah identitas pelanggan atau mencampur data antarwilayah.
3. Menyediakan filter wilayah yang konsisten pada pencarian, daftar, peta, dashboard, laporan, impor, dan proses operasional.
4. Memberlakukan scope wilayah di backend, bukan hanya menyembunyikan atau memfilter data pada browser.
5. Mempertahankan histori dan keterlacakan ketika pelanggan, rute, atau batas pelayanan berpindah wilayah.
6. Mengimpor sumber wilayah yang tersedia secara terukur, idempoten, dapat dipreview, dan dapat direkonsiliasi.

### Bukan tujuan

- Mengubah aturan tarif, formula tagihan, atau proses closing selain menambahkan cakupan wilayah yang diperlukan.
- Mengasumsikan pembagian kecamatan/kelurahan PW1-PW6 dari nama wilayah atau contoh konfigurasi yang belum disahkan.
- Mengganti identitas pelanggan (`nolg`) atau memecah satu database menjadi enam database.
- Menambahkan kolom wilayah secara duplikatif ke semua tabel transaksi tanpa alasan historis atau kinerja yang terukur.
- Mengubah role/permission modul yang tidak terkait dengan isolasi data per wilayah.

## 3. Instruksi wajib untuk AI Agent

Sebelum mengubah kode:

1. Periksa `git status` dan diff lokal. Jangan menimpa atau membuang perubahan pengguna yang sudah ada.
2. Baca skema, service, router, UI, migration, test, dan dokumentasi aktual. File yang disebut di roadmap ini adalah titik masuk, bukan daftar lengkap.
3. Cari semua pemakaian `PW5`, `WILAYAH_5`, `Pelayanan Wilayah 5`, `wilayah`, `wilayahKerja`, dan `ruteKode`. Bedakan data contoh/arsip dari jalur runtime aktif.
4. Temukan sumber data resmi untuk pembagian wilayah, rute, kelurahan, kantor layanan, dan pengguna. Jika sumber/pemetaan PW tidak tersedia atau saling bertentangan, hentikan asumsi dan minta keputusan pemilik data.
5. Dokumentasikan keputusan model dan mapping sebelum membuat migration atau menjalankan backfill.
6. Kerjakan per fase, dengan perubahan kecil dan migration yang aman. Jangan melakukan reset database, menghapus data, atau menjalankan ETL produksi tanpa persetujuan eksplisit.
7. Pada akhir setiap fase, jalankan pemeriksaan yang relevan dan laporkan file, hasil, asumsi, serta pekerjaan yang masih blocked.

## 4. Model domain dan prinsip desain

### 4.1 Bedakan jenis wilayah

Sistem memiliki beberapa konsep yang tidak boleh dicampur:

- **Wilayah pelayanan:** unit bisnis dinamis dari master, dengan PW1-PW6 sebagai seed awal dan PW7/PW12 serta wilayah baru didukung.
- **Wilayah administrasi:** data administratif seperti kecamatan dan kelurahan, yang dapat menjadi dasar pemetaan geografis ke wilayah pelayanan.
- **Rute cater:** unit urutan kerja baca meter; rute biasanya dapat ditautkan ke satu wilayah pelayanan, tetapi hal ini harus dikonfirmasi terhadap aturan operasional.
- **Zona/DMA/distribusi:** batas teknis jaringan air yang tidak selalu identik dengan batas wilayah pelayanan.
- **Wilayah kerja pegawai:** penugasan pengguna/pegawai, yang dapat berbeda dari lokasi pelanggan yang sedang diproses.

Jangan menggunakan `wilayahAdministrasi`, `zonaDistribusi`, `wilseksi`, `wilayahKerja`, dan PW sebagai istilah yang saling menggantikan.

### 4.2 Tentukan sumber kebenaran sebelum memilih relasi

Lakukan discovery dan putuskan sumber kebenaran yang sesuai dengan operasi sebenarnya:

1. Jika satu rute selalu dimiliki satu PW, relasi rute ke PW dapat menjadi sumber cakupan operasional pelanggan melalui `pelanggan.ruteKode`.
2. Jika cakupan resmi ditetapkan berdasarkan kelurahan, buat pemetaan kelurahan/area layanan ke PW dan pastikan bagaimana rute yang melintasi batas ditangani.
3. Jika kedua pemetaan dibutuhkan, tetapkan aturan validasi yang mendeteksi konflik antara wilayah pelanggan, wilayah rute, dan wilayah geografis. Jangan biarkan dua pemetaan independen menghasilkan jawaban yang berbeda tanpa peringatan.
4. Jika pelanggan dapat pindah wilayah tanpa pindah rute, atau rute dapat pindah wilayah, tetapkan semantik dan tanggal efektif perubahan.
5. Catat sumber dan tanggal berlaku mapping; jangan menanamkan daftar kecamatan/kelurahan PW di frontend atau backend.

**Pilihan model akhir wajib ditulis dalam ringkasan implementasi.** Jangan menetapkan bahwa satu strategi pasti benar sebelum mapping resmi dan proses operasional diverifikasi.

### 4.3 Model target minimum

Model target sekurangnya harus mendukung:

- Master wilayah pelayanan dengan kode stabil `PW1` sampai `PW6`, nama, status aktif, dan metadata kantor bila tersedia.
- Relasi terstruktur dari entitas operasional/geografis yang ditetapkan sebagai sumber kebenaran menuju master wilayah.
- Relasi penugasan wilayah bagi pengguna yang mendukung satu atau beberapa PW serta akses lintaswilayah untuk role yang memang berwenang.
- Riwayat perubahan mapping atau assignment dengan actor, waktu, nilai sebelum/sesudah, alasan, dan tanggal efektif bila perubahan berdampak historis.
- Indeks yang sesuai untuk query daftar/filter berdasarkan wilayah.
- Validasi database/API yang mencegah kode PW tidak dikenal, mapping ambigu, dan data tanpa wilayah setelah backfill disahkan.

Nama tabel dan bentuk relasi final mengikuti konvensi repository. Kandidat seperti `wilayah_pelayanan`, `rute_cater.wilayah_pelayanan_id`, tabel pemetaan kelurahan, dan tabel scope pengguna adalah usulan domain, bukan instruksi untuk menambahkan semuanya tanpa discovery.

### 4.4 Data transaksi dan histori

- Untuk transaksi yang dapat menentukan wilayah melalui pelanggan/rute, utamakan join ke sumber kebenaran yang telah dipilih daripada menduplikasi kolom wilayah.
- Simpan snapshot PW pada transaksi/periode hanya jika laporan historis wajib menunjukkan wilayah saat transaksi terjadi, atau jika perubahan assignment membuat join ke kondisi saat ini mengubah arti laporan lama.
- Tinjau dampak mutasi rute dan perubahan wilayah pada data cater, rekening DRD, tunggakan, pengaduan, meter, KPI, dan laporan.
- Jangan mengubah histori tagihan atau hasil verifikasi hanya karena mapping wilayah saat ini berubah.
- Gunakan audit/mutasi yang sudah ada bila memenuhi kebutuhan. Perluas secara terarah; jangan membuat audit trail paralel tanpa manfaat jelas.

## 5. Peta komponen yang harus diaudit

Gunakan pencarian simbol dan call-site untuk menemukan seluruh jalur aktif, termasuk minimal:

| Lapisan | Titik awal pemeriksaan | Pertanyaan yang harus dijawab |
|---|---|---|
| Skema dan migration | `packages/db/src/schema/wilayah.ts`, `pelanggan.ts`, `geo.ts`, `rbac.ts`, `cater.ts`, `billing.ts`, `mutasi-rute.ts`, `packages/db/src/migrations/` | Di mana PW menjadi sumber kebenaran? Apakah FK, indeks, nullability, dan histori cukup? |
| Seed/import | `packages/db/src/etl/import-progres-cater.ts`, `packages/db/src/seeds/modules/03-wilayah-gis.ts`, `packages/db/src/seeds/modules/05-etl-pelanggan.ts`, file impor master lainnya | Bisakah data enam PW dipreview, divalidasi, direkonsiliasi, dan diulang tanpa duplikasi atau overwrite lintas-PW? |
| Backend | `packages/backend/src/services/langganan/pelanggan/`, `packages/backend/src/modules/langganan/`, layanan cater, DRD, closing, pengaduan, GIS, KPI, dan dashboard | Apakah filter dan otorisasi diterapkan pada semua query, termasuk agregasi dan endpoint ekspor? |
| Web UI | `apps/web/src/features/langganan/pelanggan/`, `peta-pengaduan/`, `sub-zona/`, `penagihan/`, `pencatat-meter/`, `eksekutif/`, dan manajemen user | Apakah pemilih PW tersedia hanya di layar yang relevan dan parameternya dikirim ke backend? Apakah daftar opsi berasal dari API/master? |
| API publik | `apps/web/src/app/api/public/wilayah-cakupan/route.ts` dan endpoint publik lain | Apakah hasil selalu terfilter PW yang diminta, tidak menggabungkan enam PW, dan tidak menampilkan angka fallback sebagai data riil? |
| Konfigurasi dan komunikasi | Pengaturan, profil kantor, broadcast, navigasi, seed akun | Apakah nilai PW terstruktur, divalidasi, dan tidak memiliki default statis PW5 yang mengubah arti data? |
| Mobile | `apps/mobile-petugas/` dan `apps/mobile-pelanggan/` | Apakah penugasan rute, daftar kerja, pencarian pelanggan, dan sinkronisasi offline mempertahankan scope PW? |

Pencarian string PW5 berguna untuk menemukan kandidat, tetapi klasifikasikan setiap hasil: runtime, seed, dokumentasi, data contoh, atau arsip. Jangan mengubah arsip kecuali diminta.

## 6. Roadmap fase pengerjaan

### Fase 0 - Discovery, inventaris, dan keputusan mapping

**Pekerjaan**

- Petakan seluruh modul runtime yang mengakses pelanggan, rute, kelurahan, rekening, transaksi cater, peta, laporan, KPI, dan user scope.
- Identifikasi berkas dan format sumber data masing-masing PW, periode sumber, kode unik, kelengkapan nomor pelanggan, dan kode rute/kelurahan.
- Konfirmasi data wilayah aktif yang benar-benar digunakan, pemetaan kecamatan/kelurahan/rute, kantor layanan, aturan pelanggan tanpa rute, serta aturan wilayah yang melintasi batas.
- Audit apakah data ID pelanggan global unik antarberkas PW. Periksa duplicate `nolg`, `nprs`, kode kelurahan, rute, petugas, meter, dan data transaksi.
- Putuskan apakah laporan historis diklasifikasikan menurut PW saat ini atau PW pada saat transaksi.
- Buat matriks keputusan dan daftar data yang belum tersedia.

**Kriteria selesai**

- Ada sumber pemetaan yang disetujui dan dapat dilacak.
- Semua entitas yang menentukan PW dan aturan konflik diidentifikasi.
- Tidak ada backfill atau migration produksi sebelum mapping dan konflik data dipahami.

**Gate:** Jika mapping resmi belum tersedia, tandai item implementasi terkait sebagai `BLOCKED`; jangan mengarang pemetaan dari teks bebas atau koordinat.

### Fase 1 - Kontrak domain dan desain skema

**Pekerjaan**

- Tetapkan satu model kanonis untuk PW dan relasinya, mengikuti bagian 4.
- Tetapkan bentuk scope pengguna: satu wilayah, banyak wilayah, atau lintaswilayah; definisikan perilaku Kantor Pusat dan role eksekutif/admin.
- Putuskan apakah tabel assignment memerlukan `valid_from`/`valid_to` dan audit perubahan.
- Definisikan perlakuan data null/tanpa mapping, pelanggan tanpa rute, mutasi lintas PW, serta transaksi historis.
- Definisikan kontrak API untuk query dengan filter PW, daftar opsi, error validasi, dan pagination.
- Perbarui diagram ERD atau dokumentasi arsitektur terkait setelah keputusan disetujui.

**Kriteria selesai**

- Ada definisi source-of-truth PW, aturan konflik, strategi histori, dan scope akses.
- Nama kolom, FK, unique/index, serta constraint telah direview sebelum migration.
- Desain tidak memerlukan string PW5 sebagai fallback data.

### Fase 2 - Migration database yang aman

**Urutan yang disarankan**

1. Tambahkan master wilayah dan relasi baru secara backward-compatible; awalnya nullable jika diperlukan.
2. Seed enam kode PW dengan skrip idempoten. Metadata nama/kantor harus datang dari sumber resmi atau dibiarkan kosong, bukan dikarang.
3. Tambahkan tabel/kolom relasi dan indeks yang dibutuhkan. Pertimbangkan indeks gabungan setelah memeriksa query nyata.
4. Siapkan query preflight untuk baris tanpa mapping, mapping ganda, pelanggan/rute konflik, dan duplikasi key.
5. Lakukan backfill dalam mode preview/report dahulu; simpan ringkasan jumlah per PW dan alasan setiap pengecualian.
6. Jalankan backfill dalam batch/transaksi sesuai volume, dengan strategi resume dan log yang tidak memuat data sensitif berlebihan.
7. Verifikasi jumlah dan relasi. Baru setelah data bersih, pertimbangkan `NOT NULL`, FK, unique, atau constraint tambahan.
8. Tambahkan langkah rollback/forward-fix yang jelas. Jangan menghapus kolom lama sampai seluruh call-site pindah dan deploy stabil.

**Larangan**

- Jangan menetapkan semua pelanggan menjadi PW5 hanya karena database saat ini terutama berisi sumber PW5.
- Jangan memakai nilai default PW5 pada record baru untuk menghindari null.
- Jangan mengubah PK `nolg` atau menghapus/menggabungkan pelanggan otomatis.
- Jangan menjalankan reset database/seed destruktif untuk menguji migration.

**Kriteria selesai**

- Migration dapat diterapkan pada database kosong dan database yang sudah berisi data dengan urutan migration repository.
- Backfill preview menyajikan jumlah cocok, tanpa mapping, konflik, dan duplikasi; konflik tidak disembunyikan.
- Rekonsiliasi before/after membuktikan tidak ada pelanggan/transaksi yang hilang atau tergandakan.

### Fase 3 - Seed, impor, dan rekonsiliasi wilayah dinamis

**Pekerjaan**

- Jadikan wilayah pelayanan bagian eksplisit dari kontrak impor, baik melalui metadata berkas/manifes maupun pemetaan sumber yang tervalidasi.
- Pastikan parser menggunakan sumber data yang benar dan mengenali format setiap berkas; jangan mengasumsikan keenam file identik tanpa pemeriksaan.
- Sediakan `dry-run` yang menampilkan sumber, periode, PW target, jumlah baris, pelanggan baru/yang sudah ada, rute, kecamatan/kelurahan, meter, dan transaksi.
- Validasi setiap baris terhadap PW target dan mapping resmi. Tolak atau karantina record yang tidak cocok; jangan diam-diam mengubahnya ke wilayah default.
- Tetapkan strategi konflik lintas-berkas: identitas yang sama, pelanggan pindah wilayah, snapshot periode, atau koreksi data lama.
- Pastikan impor idempoten untuk dataset yang sama dan gagal aman bila berkas salah PW, periode campur, atau schema CSV berubah.
- Buat laporan pascaimpor: jumlah total dan per PW, pelanggan aktif/nonaktif, tanpa rute/kelurahan, meter, record yang dilewati, dan delta dari sumber.
- Amankan akses ke file sumber dan audit output agar nomor pelanggan, kontak, atau data sensitif tidak tercetak tanpa kebutuhan.

**Kriteria selesai**

- Tiap PW dapat dipreview dan diproses terpisah maupun melalui orkestrasi impor gabungan tanpa duplikasi.
- Dataset yang sama dapat diimpor ulang tanpa menambah record ganda atau mengubah PW record lain.
- Selisih dengan sumber dapat diterangkan dan setiap record bermasalah memiliki alasan yang dapat ditindaklanjuti.

### Fase 4 - Backend query, validasi, dan otorisasi

**Pekerjaan**

- Tambahkan validasi kode PW pada request dan response menggunakan pola schema/validator repository.
- Terapkan scope otorisasi di backend pada service/query sebelum pagination, agregasi, export, dan perhitungan KPI.
- Pengguna satu PW hanya menerima data PW tersebut, walaupun mengirim parameter PW lain atau menghilangkan parameter filter.
- Definisikan akses tanpa filter: untuk pengguna scoped, otomatis batasi ke wilayahnya; untuk pengguna lintaswilayah, ikuti izin/aksi eksplisit dan kebijakan audit.
- Terapkan cakupan konsisten pada endpoint pelanggan, pencarian cepat, kontak, geotag, mutasi, manual add, cater, DRD, tunggakan, closing, pengaduan, peta/GIS, export, dan dashboard.
- Gunakan helper scope bersama bila pola repository mendukung; hindari implementasi filter yang berbeda per-router.
- Pastikan mutasi pelanggan/rute lintas PW memerlukan izin dan mencatat asal, tujuan, alasan, waktu efektif, serta actor.
- Ganti endpoint PW5-only dengan kontrak yang menerima PW atau mengembalikan daftar per PW secara sengaja. Jangan mengembalikan agregat semua wilayah yang diberi label PW5.
- Hapus angka statis/fallback yang dapat menyamar sebagai statistik database riil. Jika belum ada data, tampilkan nol/empty state yang valid atau error yang eksplisit.

**Kriteria selesai**

- Tidak ada jalur API sensitif yang hanya mengandalkan filter client.
- Uji negatif membuktikan pengguna scoped tidak dapat membaca/mengubah data PW lain lewat query, ID record, endpoint detail, atau export.
- Total agregat sesuai filter dan jumlah dari tiap PW tidak berubah karena label UI.

### Fase 5 - UI web dan mobile

**Pekerjaan web**

- Sediakan selector PW yang sumber opsinya berasal dari master/API, bukan duplikasi konstanta berbeda di banyak halaman.
- Pertahankan nilai terpilih di URL/filter state bila sesuai pola halaman agar pencarian, pagination, refresh, ekspor, dan tautan bisa direproduksi.
- Untuk user scoped satu wilayah, tampilkan wilayah aktif secara jelas dan jangan menawarkan wilayah di luar scope.
- Untuk user multiwilayah/HQ, izinkan satu PW atau seluruh PW hanya jika backend memberi izin.
- Terapkan filter pada daftar pelanggan, validasi kontak/GPS, peta pengaduan/pelanggan, wilayah GIS, rute, laporan, billing/DRD, closing, KPI, dashboard, serta broadcast/pengaturan yang relevan.
- Gunakan label, kantor, statistik, dan batas peta dari data wilayah. Hindari nama/koordinat/nomor telepon contoh yang tampak seperti data resmi.
- Tampilkan state loading, kosong, error, dan unauthorized tanpa fallback yang seolah sukses.

**Pekerjaan mobile**

- Pastikan penugasan petugas mengirim daftar rute yang termasuk scope PW dan periode yang berlaku.
- Pastikan pencarian pelanggan, detail, pengiriman hasil offline, retry, dan sinkronisasi tidak menghilangkan atau mengganti scope wilayah.
- Tangani penugasan yang berubah ketika perangkat offline: server memvalidasi ulang saat sinkronisasi dan mengembalikan konflik yang dapat dipahami, bukan menerima data lintas-scope secara diam-diam.

**Progress implementasi UI (parsial)**

- `Navbar` dashboard menyediakan selector global yang mengambil daftar wilayah dan metadata scope dari endpoint master. Opsi user scoped dibatasi ke wilayah yang diizinkan; opsi `Semua PW` hanya tersedia untuk user lintas-wilayah atau scope multi-PW.
- Pemeriksaan screenshot menemukan endpoint opsi sempat memakai prefix `/api/v1/master` yang tidak terdaftar dan membuat selector 404. Navbar serta capaian kini memakai prefix aktif `/api/master`; dropdown wilayah yang diaudit menampilkan kode PW saja tanpa nama panjang atau arah wilayah yang tidak bersumber dari master.
- Pilihan global disimpan pada cookie `cater_pw`; backend memvalidasi cookie terhadap scope aktual saat scope auth route dihitung, sehingga cookie hanya menjadi filter/preferensi dan bukan sumber otorisasi. Logout dashboard menghapus cookie. Perubahan pilihan memuat ulang halaman agar data fetch-based dimuat ulang dengan scope baru.
- `apps/web/src/lib/wilayah-preference.ts` menyatukan pembacaan/penyimpanan preferensi wilayah. Perubahan selector lokal capaian menyimpan preferensi lalu memuat ulang halaman agar pilihan navbar dan query tidak berbeda.
- Halaman capaian cater mengambil opsi dari master wilayah aktif secara dinamis dan tidak mengirim default numerik atau default PW5. Capaian wajib memilih satu wilayah yang benar-benar tersedia; jika scope aktif `ALL`, halaman meminta operator memilih satu wilayah.
- Panel peta pelanggan mengambil ringkasan dari API cakupan dengan filter `PW1`-`PW6` atau `ALL`; fallback angka, kantor, koordinat, dan daftar kelurahan contoh PW5 telah dihapus. Metadata posko/koordinat yang belum tersedia ditampilkan sebagai belum tersedia dan tidak dipakai untuk memfokuskan peta.
- Penggabungan Rute dan Mutasi Rute kini memuat opsi wilayah dari API sesuai scope, tidak lagi memiliki pilihan statis/default `WP 5`, dan menampilkan kode PW. Penggabungan menyinkronkan filter global; Mutasi memberi label wilayah sebagai tujuan operasi. Pemetaan Petugas menampilkan label kode saja.
- Pekerjaan belum selesai: audit halaman server-rendered/direct-DB, impor master enam PW, halaman manajemen pengguna/broadcast/landing, konten dashboard statis, sumber data GIS PW5-only, mobile, dan test UI/API end-to-end.

**Kriteria selesai**

- Filter PW bekerja end-to-end dari UI sampai query dan konsisten di jumlah, daftar, peta, ekspor, serta pagination.
- User tidak bisa mengubah parameter browser untuk memperoleh data wilayah yang tidak diotorisasi.
- Semua enam wilayah tampil dari master yang sama; UI tidak mengandung daftar statis PW yang bertentangan.

### Fase 6 - Pengujian, observabilitas, dan dokumentasi

**Pengujian minimum**

- Unit test mapping kode PW, validasi impor, aturan konflik, dan pembentukan filter.
- Integration test migration/seed dan backfill menggunakan fixture multiwilayah termasuk data invalid dan key bertabrakan.
- API test untuk request valid/tidak valid, aggregate per PW, akses satu PW, akses lintaswilayah, dan larangan akses ID lintas-PW.
- UI/component atau e2e test untuk selector PW, filter URL, pagination, empty/error state, dan akses user scoped.
- Regression test memastikan PW5 lama masih menampilkan angka yang sama bila sumber/mapping lama cocok dengan data resmi.
- Uji query utama dengan volume representatif; tambahkan/perbaiki indeks hanya berdasarkan rencana query dan hasil ukur.

**Dokumentasi/operasional**

- Dokumentasikan format file impor, cara dry-run, cara menjalankan per-PW, validasi hasil, dan prosedur memperbaiki mapping.
- Dokumentasikan migration, backfill, rollback/forward-fix, dan checklist sebelum produksi.
- Catat audit log yang dibutuhkan untuk perubahan scope dan mutasi lintaswilayah.
- Tambahkan metrik/log untuk jumlah data tanpa PW, konflik mapping, penolakan akses lintaswilayah, dan hasil impor.
- Jangan memasukkan nomor pelanggan, token, kontak, kredensial, atau dump data produksi ke log/dokumentasi.

**Kriteria selesai**

- Test suite yang relevan lulus, typecheck/lint terdampak lulus, dan migration diuji tanpa merusak data existing.
- Runbook menjelaskan operasi enam wilayah dan cara mendeteksi kondisi data yang belum terpetakan.
- Tidak ada default diam-diam atau angka fallback yang dapat menyesatkan operator.

### Fase 7 - Peluncuran bertahap

1. Deploy migration kompatibel ke belakang tanpa mengubah perilaku UI lama.
2. Jalankan preflight dan backfill di lingkungan nonproduksi dengan snapshot yang representatif.
3. Rekonsiliasi hasil bersama pemilik data setiap PW; dapatkan persetujuan eksplisit sebelum produksi.
4. Deploy backend dengan filter/otorisasi dan observabilitas.
5. Aktifkan UI melalui konfigurasi/feature flag bila pola repository mendukung.
6. Jalankan impor awal per wilayah, verifikasi rekonsiliasi, lalu buka akses bertahap untuk pengguna PW yang bersangkutan.
7. Pantau error, record tanpa mapping, cross-scope denial, performa, dan selisih agregat.
8. Siapkan prosedur rollback aplikasi dan forward-fix data. Jangan menghapus assignment/import yang sah sebagai rollback cepat.

**Kriteria selesai:** wilayah yang diimpor/disetujui dapat dicari dan dipilah sesuai scope, wilayah yang tidak tersedia menghasilkan empty state normal, dan tidak ada konflik kritis yang belum ditangani.

## 7. Skenario uji penerimaan end-to-end

| Skenario | Hasil yang diwajibkan |
|---|---|
| Pengguna PW1 membuka daftar pelanggan tanpa parameter PW | Backend membatasi hasil ke PW1 sesuai scope akun. |
| Pengguna PW1 mengirim `?pw=PW2` atau mengganti ID pelanggan PW2 | Request ditolak atau tidak mengungkap data PW2; tidak cukup hanya menyembunyikan tombol/UI. |
| Pengguna multi-PW memilih PW3 | Daftar, total, peta, KPI, export, dan pagination semuanya hanya merujuk PW3. |
| Pengguna HQ melihat semua PW | Akses seluruh wilayah hanya berlaku untuk role/scope yang disetujui dan dicatat sesuai kebijakan. |
| Data pelanggan tidak memiliki rute atau mapping PW | Muncul dalam laporan pengecualian; tidak otomatis ditempatkan ke PW5 atau wilayah lain. |
| Rute/kelurahan terpetakan ke PW yang berbeda | Preflight/API mendeteksi konflik dan meminta resolusi, tidak memilih salah satu secara diam-diam. |
| Impor ulang file yang sama | Tidak menggandakan pelanggan, meter, transaksi, atau relasi. |
| Impor file PW2 dengan metadata target PW3 | Dry-run/validasi menolak ketidakcocokan sebelum menulis data. |
| Pelanggan pindah PW pada tanggal efektif tertentu | Perilaku data saat ini dan laporan histori sesuai keputusan bisnis; histori tagihan tidak berubah tanpa workflow koreksi resmi. |
| Endpoint peta tidak memiliki data untuk satu PW | Mengembalikan daftar/total kosong yang benar, bukan statistik fallback PW5. |
| PW5 existing dibandingkan dengan baseline terverifikasi | Selisih dijelaskan; hasil tidak berubah tanpa alasan data/mapping yang terdokumentasi. |

## 8. Risiko dan mitigasi

| Risiko | Mitigasi |
|---|---|
| Mapping PW salah atau tidak resmi | Jadikan data sumber dan persetujuan mapping sebagai gate Fase 0. |
| Cross-region data leak melalui API, export, atau ID detail | Terapkan scope backend secara default dan test negatif lintas-PW di semua endpoint sensitif. |
| Statistik tercampur tetapi diberi label satu PW | Semua agregat wajib membawa filter scope; buang fallback angka yang menyerupai data riil. |
| Perubahan rute mengubah interpretasi histori | Tetapkan semantik waktu efektif dan gunakan snapshot/riwayat sesuai kebutuhan laporan. |
| File sumber memiliki ID/format berbeda | Dry-run, schema validation, conflict report, dan impor satu PW/periode per batch. |
| Backfill mengklasifikasikan semua data sebagai PW5 | Tidak ada default massal; mapping dilakukan dari bukti sumber dan dievaluasi per record. |
| UI konsisten tetapi API tidak | Jadikan otorisasi backend sebagai acceptance gate; UI bukan boundary keamanan. |
| Query multi-PW menjadi lambat | Ukur query representatif, cek `EXPLAIN`, tambahkan indeks yang sesuai, dan uji pagination/aggregate. |
| Perubahan bersamaan merusak pekerjaan lokal | Baca `git status`/diff, jangan revert perubahan pengguna, dan batasi perubahan pada fase yang sedang dikerjakan. |

## 9. Definition of Done keseluruhan

Roadmap ini dinyatakan selesai hanya jika:

- Enam kode PW memiliki master terstruktur dan relasi sumber kebenaran yang disetujui.
- Seluruh pelanggan/data awal dapat dipetakan atau masuk daftar pengecualian yang telah disetujui; tidak ada auto-fallback.
- Migration dan backfill aman, dapat direkonsiliasi, dan tidak kehilangan data.
- Jalur impor mendukung wilayah dinamis melalui target dari master dengan validasi, preview, idempotensi, laporan hasil, dan skip file wilayah yang tidak tersedia.
- Query API, detail, export, agregat, UI, dan proses operasional menerapkan wilayah dengan aturan konsisten.
- Scope akses server-side telah diuji untuk user satu PW, multi-PW, dan lintaswilayah.
- Laporan historis dan mutasi wilayah memiliki semantik yang jelas serta mempertahankan audit trail.
- Endpoint peta dan dashboard tidak menggabungkan data lintaswilayah secara tidak sengaja atau menampilkan fallback seolah-olah data riil.
- Test relevan, typecheck/lint, migration checks, dan rekonsiliasi PW5 baseline lulus.
- Runbook impor, backfill, troubleshooting, rollout, dan rollback/forward-fix tersedia.

## 10. Checklist implementasi agent

- [x] Fase 0: audit awal dan keputusan mapping/source-of-truth telah didokumentasikan; kelengkapan berkas PW1 masih perlu dikonfirmasi.
- [x] Fase 1: kontrak domain, histori, dan scope akses telah didokumentasikan di `docs/ARSITEKTUR_MULTI_WILAYAH_PW1_PW6.md`.
- [ ] Fase 2: migration, master PW, relasi, indeks, dan backfill tersedia di kode; validasi pada database target dan rekonsiliasi belum dibuktikan.
- [ ] Fase 3: seed/import dan laporan evidence tersedia; validasi dataset yang benar-benar diimpor, termasuk PW1 bila berkasnya tersedia, masih bergantung pada sumber resmi.
- [ ] Fase 4: scope/filter backend telah diimplementasikan dan 24 error TypeScript backend yang terdeteksi sudah diperbaiki; test integrasi/security untuk semua endpoint masih pending.
- [ ] Fase 5: selector global, capaian, panel peta, dan alur rute utama sudah memakai kode PW/preferensi bersama; audit seluruh halaman, impor master, UI manajemen/broadcast, konten dashboard, dan mobile belum selesai.
- [ ] Fase 6: 7 unit test domain dan 7 tes ETL lulus; backend/web typecheck dan lint UI terdampak lulus; typecheck monorepo sebelumnya masih memiliki 160 diagnostic dan test migration/API/UI/e2e belum dibuktikan.
- [ ] Fase 7: validasi nonproduksi, persetujuan rekonsiliasi data, dan rollout bertahap belum dimulai.
- [ ] Definition of Done: seluruh kriteria Bagian 9 terbukti dengan hasil uji dan laporan rekonsiliasi.

## 11. Referensi kode awal

- Skema pelanggan: `packages/db/src/schema/pelanggan.ts`
- Skema wilayah, kecamatan, kelurahan, rute, dan zona: `packages/db/src/schema/wilayah.ts`
- Skema area layanan/GIS: `packages/db/src/schema/geo.ts`
- Skema pegawai dan scope wilayah administrasi: `packages/db/src/schema/rbac.ts`
- Skema transaksi cater dan tagihan: `packages/db/src/schema/cater.ts`, `packages/db/src/schema/billing.ts`
- Riwayat mutasi rute: `packages/db/src/schema/mutasi-rute.ts`
- Seed GIS: `packages/db/src/seeds/modules/03-wilayah-gis.ts`
- ETL ProgresCater: `packages/db/src/etl/import-progres-cater.ts`
- Endpoint cakupan publik: `apps/web/src/app/api/public/wilayah-cakupan/route.ts`
- Form manajemen pegawai: `apps/web/src/features/langganan/master/components/KelolaManajemenUser.tsx`
- Definisi opsi wilayah pada pengaturan: `apps/web/src/features/pengaturan/pengaturan/types.ts`

Referensi di atas adalah titik awal audit. AI Agent wajib mengikuti call-site aktif dan skema aktual di branch saat pengerjaan, serta tidak menganggap keberadaan file sebagai bukti implementasi multiwilayah sudah terpenuhi.

## 12. Progress lanjutan - Impor Master batch per-PW (2026-12-20)

### Keputusan dan kontrak batch

- Setiap CSV ProgresCater tetap mewakili **satu wilayah saja**. Operator menambahkan satu berkas per wilayah dan memilih target secara eksplisit; satu CSV untuk setiap kode wilayah aktif, tanpa batas jumlah seed.
- Batch parsial diperbolehkan. UI dan preview menyebutkan PW yang dipilih serta PW yang belum disertakan. PW yang tidak ada di batch **tidak diubah** dan tidak dianggap kosong.
- CSV berulang dikirim bersama manifest `customerTargets`; urutan target harus sama dengan urutan berkas. Nama file tidak digunakan untuk menentukan wilayah.
- GeoJSON area tetap domain opsional. GeoJSON verifikasi hanya boleh digunakan bersama batch CSV yang memiliki target PW eksplisit dan hanya boleh mengubah pelanggan yang tercatat pada gabungan target PW tersebut.
- Batas upload saat ini: hingga 100 CSV (maksimal 50 MB per CSV), GeoJSON hingga 20 MB.

### Perilaku yang sudah diimplementasikan

- UI `/import/master-awal` menyediakan staging daftar CSV per-PW, menolak PW duplikat, menampilkan nama/ukuran baris, serta menampilkan daftar PW yang belum disertakan sebelum preview.
- Preview menggabungkan statistik seluruh CSV, menampilkan rincian per-PW, konflik yang memblokir, dan sidik preview. Tiap PW kini menampilkan jumlah wilayah administrasi, kecamatan, kelurahan, zona, rute, petugas, golongan tarif, pelanggan aktif/nonaktif, data tanpa rute/kelurahan, kandidat meter, serta pelanggan baru/sudah ada. Daftar nama kecamatan/kelurahan dan kode rute definitif dapat dibuka pada rincian cakupan. Ketidakcocokan kode PW dalam CSV terhadap target tetap ditolak.
- Preview diringkas agar mudah dipindai: metrik batch utama dipisahkan dari tabel per-PW, baris rincian wilayah dibuka/tutup per PW, dan fingerprint teknis tetap berada di bagian tertutup. Ringkasan tabel memusatkan periode, pelanggan, cakupan, master, dan item yang perlu diperiksa; daftar nama kecamatan/kelurahan/rute baru terlihat ketika baris dibuka. Tata letak memakai tiga kartu metrik pada lebar desktop yang lebih kecil dan tabel dengan lebar minimum terkontrol agar dapat digulir pada layar sempit.
- Preflight mengumpulkan konflik pelanggan lintas-CSV, konflik kode rute/master, pelanggan yang sudah tercatat pada PW lain, dan rute yang dimiliki PW lain. Konflik memblokir tombol apply dan divalidasi ulang pada server saat execute.
- Fingerprint mencakup berkas dan target PW. Execute mewajibkan fingerprint preview yang sama; perubahan berkas/target mengharuskan preview ulang.
- Semua CSV dan domain GeoJSON yang dipilih dijalankan dalam satu transaksi. GeoJSON verifikasi dibatasi lagi pada kondisi update SQL menggunakan target PW, serta hasil/preview melaporkan titik di luar scope dan pelanggan yang tidak ditemukan.
- Respons UI divalidasi terhadap kontrak sebelum dianggap sukses. Hasil menampilkan pelanggan yang diproses per-PW.
- Penyebab pesan generik `Validation failed` pada upload CSV ditemukan: `t.Files({ type: 'text/csv' })` meminta Elysia memeriksa tipe berkas berbasis magic bytes. CSV adalah teks biasa dan tidak memiliki signature MIME yang dapat dideteksi `file-type`, sehingga request ditolak oleh schema sebelum service; error handler global menyembunyikan detail schema di balik pesan generik. Pembatas MIME tersebut dihapus; service tetap menolak ekstensi yang salah dan memvalidasi isi CSV/struktur 85 kolom. Uji sintetis terhadap schema Elysia mengonfirmasi mode lama menghasilkan HTTP 422 `Invalid file type`, sedangkan schema tanpa pemeriksaan MIME menerima file CSV.
- Setelah perubahan MIME diuji lewat UI, validasi generik tetap muncul. Reproduksi multipart dengan schema aktual mengungkap penyebab kedua: Elysia otomatis mengurai field string yang isinya JSON array (manifest target yang dikirim UI) menjadi array JS, sementara router mendeklarasikannya sebagai `t.String()`. Sekarang `customerTargets` menggunakan `t.Array()` dengan validasi kode PW, sehingga cocok dengan perilaku parser multipart. Reproduksi schema menunjukkan kontrak satu maupun dua CSV sekarang mendapat HTTP 200. Pesan validasi dari server juga menampilkan ringkasan field yang gagal alih-alih hanya teks generik, agar kegagalan serupa dapat didiagnosis.
- Tidak ada CSV pengguna yang diterapkan dan tidak ada operasi tulis database yang dijalankan selama implementasi/validasi ini.

### Validasi yang dijalankan

- Test terarah service Impor Master: **16 lulus**.
- `bun --filter @cater/backend typecheck`: lulus.
- `bun --filter @cater/web typecheck`: lulus.
- ESLint terarah untuk file impor: lulus; tool menampilkan warning konfigurasi repo karena folder `pages` tidak tersedia.
- Preview diperiksa pada halaman lokal memakai respons sintetis (bukan CSV pengguna); tabel per-PW dan rincian yang dibuka terlihat. Tidak ada data yang diterapkan atau ditulis ke database. Interaksi browser lengkap tambah/hapus CSV, duplikasi PW, konflik pemblokir, dan tampilan layar sempit masih perlu diuji.
- `bun x tsc --noEmit -p packages/db/tsconfig.json`: masih gagal pada empat diagnostik alias lintas-package yang sudah ada (`@/config/navigasi`, `@cater/backend/lib/env`, dan `@cater/backend/domain/cater/anomali-evaluator`), bukan pada file verifikasi yang diubah. Test DB terarah tetap lulus.
- Belum ada browser/e2e, test multipart endpoint, simulasi rollback transaksi pada database nonproduksi, atau validasi konflik dengan database target. Preview/execute produksi belum dijalankan.

### Lanjutan wajib sebelum impor data sebenarnya

1. Jalankan uji UI di browser untuk tambah/hapus CSV, batch parsial, PW duplikat, konflik yang memblokir apply, dan hasil per-PW.
2. Tambahkan/ jalankan integration test endpoint multipart untuk manifest urutan target, fingerprint stale, preflight konflik database, dan rollback bila salah satu CSV gagal.
3. Di database nonproduksi, lakukan preview read-only terhadap dataset resmi; cocokkan jumlah dan daftar konflik hanya untuk wilayah yang benar-benar tersedia atau dipilih. Ketiadaan PW1 atau wilayah lain bukan blocker.
4. Verifikasi pemetaan area layanan ketika master kelurahan yang sama dipakai lintas-PW; tentukan kepemilikan/semantik geometri sebelum menerapkan data area lintas batch.
5. Hanya setelah persetujuan eksplisit dan backup, jalankan execute pada database nonproduksi, rekonsiliasi hasil, lalu minta persetujuan terpisah sebelum produksi.

Jangan mengosongkan database, menjalankan seed/backfill, atau menekan tombol Terapkan pada database aktif hanya berdasarkan kelulusan unit test/typecheck. Status saat ini adalah **batch import siap untuk validasi UI/integrasi**, bukan bukti bahwa semua wilayah telah memiliki data.

## 13. Lanjutan audit modul operasional (mutasi, rute, PBPK, pemutusan)

Audit ini menelusuri UI, API, dan service untuk area yang diminta. Status "diterapkan" di bawah berarti perubahan kode tersedia; belum berarti semua alur sudah lulus pengujian browser, e2e, atau database nonproduksi.

### Perubahan yang diterapkan

- **Pemetaan petugas-rute:** opsi filter memakai master PW (bukan kode seksi); kode PW terlihat pada daftar; penugasan tunggal dan batch menolak rute-PW yang tidak cocok dengan PW petugas. Rute sementara tanpa PW tetap dapat dikecualikan dari aturan kesamaan wilayah. Batch menolak rute yang tidak ditemukan/diarsipkan.
- **Daftar dan pembuatan rute:** pembuatan rute meminta PW eksplisit dan memuat opsi petugas sesuai PW. Daftar/search menampilkan serta mencari berdasarkan PW.
- **Mutasi rute:** tujuan dipilih melalui opsi rute yang tersedia, bukan diketik bebas, dan daftar rute tujuan difilter menurut wilayah yang diizinkan.
- **Penggabungan rute:** UI sekarang menampilkan PW pada pelanggan asal serta asal/tujuan pada ringkasan konfirmasi. Backend mengizinkan perpindahan lintas-PW hanya bila scope aktor mencakup sumber dan tujuan; pelanggan, snapshot DPM yang belum terkunci, dan audit mutasi diperbarui dalam transaksi.
- **Mutasi pelanggan:** hasil pelanggan/rute dan konfirmasi mutasi menampilkan PW. Daftar rute aktif dimuat dengan pagination dan kegagalan API diteruskan ke UI, bukan dianggap sebagai daftar kosong. PW tujuan diteruskan ke sinkronisasi DPM periode terbuka.
- **PBPK:** opsi rute pada form serta baris pelanggan menampilkan PW agar target tidak ambigu pada akun multiwilayah. Service sudah memakai scope wilayah dan status periode per-PW; hal ini belum divalidasi end-to-end.
- **Pemutusan:** nilai default petugas dan nama file bukti contoh dihapus. Data order dan eksekusi direset ketika pelanggan berganti; KTP/surat, stand angkat, petugas, dan referensi bukti foto divalidasi sebelum submit UI. Input bukti foto masih berupa referensi teks, bukan upload file; validasi mandatory server-side dan alur lampiran nyata tetap backlog.

### Verifikasi yang dijalankan pada perubahan ini

- `bun --filter @cater/web typecheck`: lulus.
- `bun --filter @cater/backend typecheck`: lulus.
- `bun test packages/backend/src/services/langganan/master/master-petugas.service.test.ts`: 3 test lulus (PW cocok, lintas-PW ditolak, rute sementara tanpa PW).
- ESLint terarah untuk komponen rute/PBPK: tanpa error; ada tiga warning `react-hooks/set-state-in-effect` pada `MutasiPbpkLanggananView.tsx` yang sudah ada di efek pemuatan data/initialisasi/edit URL, serta warning konfigurasi repo karena folder `pages` tidak tersedia.
- `git diff --check` pada file terkait: lulus (Git hanya memberi peringatan konversi LF/CRLF).
- Smoke browser lokal: `/tools-tutup/pbpk` berhasil merender data saat navbar `Semua PW`; rute dan baris yang tampil menandai `PW5`. Ini hanya memverifikasi label untuk data yang tersedia (tidak membuktikan data PW1-PW4/PW6 atau perilaku akun multi-scope). `/rute/penggabungan` merender filter wilayah; tidak ada mutasi yang dijalankan. Saat pemuatan awal PBPK browser mencatat dua resource 404 yang belum diidentifikasi, sehingga perlu ditinjau pada sesi integrasi.
- Tidak ada migration, seed, impor, backfill, atau operasi tulis database yang dijalankan.

### Audit lanjutan sebelum dukungan dapat dinyatakan lengkap

1. Tambahkan integration/API tests untuk scope sumber/tujuan mutasi pelanggan dan penggabungan rute, penolakan akses lintas-PW, update snapshot hanya untuk periode terbuka, dan audit trail lintas-PW.
2. Uji browser dengan akun satu-PW, multi-PW, dan Kantor Pusat: dropdown, label asal/tujuan, empty/error, pemilihan rute, serta perubahan scope/navbar.
3. Uji PBPK pada satu PW dan `ALL`; pastikan filter tabel, opsi rute, simpan, rekap, dan status closing memakai PW yang sama. Audit impor PBPK dan alur pemasangan kembali (PK) secara terpisah.
4. Validasi server-side mandatory field pemutusan, status lampiran dan bukti foto; jangan mencatat data sebagai terverifikasi hanya karena input referensi teks.
5. Verifikasi cache closing terhadap pergantian scope tanpa full reload; kunci cache per periode dan PW bila ada jalur yang memungkinkan scope berubah tanpa reload.
6. Lanjutkan inventaris seluruh modul (GIS, daftar/detail pelanggan, pengaduan, laporan, ekspor, billing, KPI, dashboard, dan mobile) menggunakan acceptance criteria bagian 1 dan 7. Untuk tiap alur catat PW yang dipilih, scope request, error/empty, total, pagination, dan ekspor.
7. Browser/e2e dan rekonsiliasi database nonproduksi tetap wajib untuk wilayah yang tersedia dan jalur yang diterapkan. Ketidakhadiran PW1 atau wilayah lain tidak boleh menghambat rilis wilayah lain.

## 14. Audit menyeluruh halaman aplikasi (audit kode per kelompok; end-to-end pending)

### Inventaris route aktif

Discovery `apps/web/src/app` menemukan **138 file `page.tsx`**:

| Kelompok route | Jumlah halaman | Status audit kode | Sisa validasi |
|---|---:|---|---|
| Dashboard / ikhtisar | 7 | **Selesai pada page entrypoint dan call-chain aktif** | Browser/e2e lintas-role dan semantik histori GIS/KPI. |
| Import data | 7 | **Diperiksa dalam batch 44 entrypoint operasional** | Browser/e2e, multipart integration, rollback nonproduksi, dan konflik database. |
| Langganan | 21 | **Diperiksa dalam batch 44 entrypoint operasional** | Browser/e2e lintas-role, pagination histori, dan database nonproduksi. |
| Penagihan | 32 | **Diperiksa dan diklasifikasikan: 19 data, 6 redirect, 7 placeholder** | Browser/e2e, ekspor lengkap, pagination, dan database nonproduksi. |
| Pencatatan meter | 16 | **Diperiksa dalam batch 44 entrypoint operasional** | Browser/e2e lintas-role dan database nonproduksi. |
| Pengaturan | 29 | **Audit langsung/parsial pada pengaturan, user/scope, broadcast, profil, dan landing CMS** | Batch agen penuh gagal kuota; audit browser dan seluruh mutasi per-role tetap pending. |
| Auth, publik, docs, landing | 26 | **Inventaris dan klasifikasi parsial; statis versus data-bearing dipisahkan** | Audit browser penuh, lookup per-role, dan integrasi jalur publik tetap pending. |

Angka tersebut adalah inventaris route, **bukan** bukti bahwa seluruh 138 halaman sudah lolos uji. Halaman statis publik/auth/docs tidak membutuhkan filter PW bila tidak membaca atau mengubah data operasional; halaman lookup/tagihan publik tetap harus menjaga keterkaitan pelanggan dan tidak boleh memperluas data berdasarkan input PW dari klien.

Discovery juga menemukan 7 Next.js `route.ts` API aktif. Catch-all `apps/web/src/app/api/[[...slugs]]/route.ts` meneruskan method HTTP ke `app.fetch` backend, jadi otorisasi/scope endpoint operasional harus diverifikasi pada plugin/router/service backend. Route publik `wilayah-cakupan` menerima filter PW dan mengembalikan agregat cakupan; jalur ini tidak mengembalikan identitas pelanggan.

### Temuan awal yang sudah diperbaiki

- Wrapper RSC `/dashboard` dan `/analytics` sebelumnya memanggil `dashboardService` / `analyticsService` tanpa `WilayahScopeContext`. Service menerima `options` untuk membatasi query, tetapi tanpa scope dapat menghitung data agregat. Kedua page kini mengambil cookie `cater_pw`, memvalidasinya terhadap scope sesi melalui `applyWilayahSelection`, lalu meneruskan scope ke service.
- Verifikasi setelah perbaikan: `bun --filter @cater/web typecheck` lulus; test `dashboard.service.test.ts` (2) lulus; ESLint terarah tanpa error (warning konfigurasi repo `pages` tetap muncul). Browser lokal mengonfirmasi dashboard bisa dirender pada pilihan `Semua PW`; pemfilteran akun PW terbatas belum diuji melalui akun terpisah.

### Hasil audit kode per kelompok

| Kelompok | Perbaikan/temuan yang sudah ditangani | Status dan batas verifikasi |
|---|---|---|
| Dashboard dan analytics | RSC menerapkan `WilayahScopeContext` dari session + preferensi `cater_pw`; service menerima scope yang sama untuk agregat/periode. | Typecheck dan test service terarah lulus. Browser pernah memeriksa tampilan `Semua PW`; akun terbatas belum diuji melalui browser. |
| KPI dan scorecard | SSR, API, dan faktor medan menerapkan scope; sinkronisasi scoped tidak menulis `kpi_realisasi` global dan nilai tanpa sumber terukur menjadi `null`, bukan nilai korporat/sintetis. | Nilai scoped berstatus **provisional**. Pemilik KPI masih harus menyetujui definisi/denominator rasio approval, lock, dan GWM sebelum digunakan sebagai skor resmi. |
| GIS dan peta | Peta wilayah meneruskan scope; layer survei diberi label PW5-only; aset global yang belum dipetakan tidak disajikan seolah milik PW terbatas. Peta pengaduan publik tidak lagi mengirim titik pelanggan. | Belum ada browser/API test dengan akun terbatas. Cakupan survei PW selain PW5 dan pemetaan aset resmi masih belum tersedia. |
| Pengaturan, user, dan broadcast | Profil membaca scope/role dari server; daftar siaran global dapat dibaca konsisten dari daftar hingga detail, sedangkan mutasi tetap dibatasi scope. Error mutasi DB tidak dibentuk menjadi respons sukses. | Test scope terarah lulus. Broadcast global tidak memiliki dimensi PW sendiri; perilaku baca-global/tulis-terbatas adalah kontrak saat ini. |
| Langganan, pelanggan, pengaduan, dan publik | SSR pengaduan/peta operator meneruskan scope; assignment petugas divalidasi terhadap PW; lookup publik tagihan/status meter memerlukan verifikasi 4 digit kontak terdaftar dan rate limit; pengiriman laporan meter memvalidasi kontak server-side. | Web/backend typecheck dan test terarah dilaporkan lulus. Belum ada integrasi dengan database atau browser lintas-role. |
| Pencatatan meter, impor, dan rute | Impor menolak row di luar PW target termasuk PW tak diketahui pada scope terbatas, melaporkan kegagalan parsial, dan meneruskan scope pada halaman cater/lookup rute. | Test impor/rute terarah lulus; endpoint/database dan browser per-role belum diuji. |
| Penagihan dan closing/PBPK | GET rekap PBPK dan pratinjau closing kini read-only. Rekonsiliasi bacaan ke DPM dilakukan lewat POST terpisah setelah konfirmasi; operasi memeriksa scope, periode/kunci PW dengan kebijakan all-or-nothing, ketidakcocokan snapshot, dan memakai aturan idempoten. Jika satu PW target terkunci, seluruh operasi ditolak dan PW yang terkunci disebutkan; tidak ada partial success. DPM kosong dengan bacaan dilaporkan sebagai blocker, bukan dianggap selesai. | Typecheck serta test terarah lulus. Belum ada test integrasi database. Rekonsiliasi tersedia dari PBPK dan Monitoring Tutup Bulan; belum tersedia dari tab Stand Angkat/Perbandingan. Tidak ada penyimpanan audit aktor yang cocok untuk aksi DPM; jejak aktor persisten masih diperlukan. |

Penyesuaian rekonsiliasi DPM dibuat setelah keputusan pemilik proyek memilih **POST eksplisit + konfirmasi**. Eligibility PBPK tetap mengikuti perilaku sebelumnya (`status != 'DICABUT'`); teks konfirmasi diselaraskan dengan aturan tersebut. GET yang dapat berjalan saat prefetch/hover tidak lagi mengubah DPM.

### Verifikasi gabungan

- `bun --filter @cater/web typecheck`: lulus.
- `bun --filter @cater/backend typecheck`: lulus.
- 68 test terarah lulus pada gabungan 13 path test untuk scope, KPI, broadcast, profil, impor master, impor meter/rute, serta closing/PBPK.
- `git diff --check`: lulus. Git tetap menampilkan peringatan konversi akhir baris LF/CRLF pada sejumlah file Windows.
- ESLint terarah yang dijalankan agen berakhir tanpa error; warning konfigurasi `pages` dan warning lama pada file lain tetap ada.
- Tidak ada migration, seed, backfill, impor, atau operasi tulis database yang dijalankan. Test memakai data/mocks sintetis dan tidak membuktikan hasil pada database target.

### Pekerjaan yang masih wajib sebelum menyatakan dukungan lengkap

1. **Belum ada bukti end-to-end per role.** Uji akun satu-PW, multi-PW, tanpa penugasan, dan Kantor Pusat pada alur baca, detail, create/update/delete, mutasi, ekspor, pagination, empty/error, serta pilihan navbar. Uji jalur tulis DPM hanya pada database nonproduksi dengan persetujuan.
2. **Data dan rollout belum tervalidasi.** `ProgresCater-PW1.csv` tidak tersedia, tetapi ini tidak memblokir aplikasi. Migration/backfill dan rekonsiliasi jumlah per wilayah yang tersedia belum dilakukan.
3. **KPI regional belum resmi.** `kpi_realisasi` tidak memiliki dimensi PW. Nilai untuk indikator tanpa sumber/formula yang disetujui dikembalikan `null`; nilai scoped yang dihitung masih provisional sampai pemilik KPI menyetujui formula dan denominator.
4. **Audit aksi DPM belum lengkap.** POST rekonsiliasi memakai waktu aksi dan aturan scope/kunci, tetapi belum ada penyimpanan audit aktor persisten. Tentukan kebutuhan audit dan penyimpanan sebelum penggunaan operasional.
5. **Semantik model lintas wilayah perlu dikonfirmasi.** Data cakupan DRD saat ini global per kelurahan; dataset survei GIS hanya PW5; data pipa/sumber air tertentu masih global/belum dipetakan. Jangan tampilkan sebagai data PW tertentu sebelum sumber resmi tersedia.
6. **Status halaman.** 138 file `page.tsx` adalah inventaris route, bukan bukti 138 halaman telah diuji satu per satu. Halaman statis tanpa data operasional tidak memerlukan filter PW; semua jalur CRUD operasional dan jalur publik yang membaca data tetap memerlukan pengujian sesuai acceptance criteria bagian 1 dan 7.

**Kesimpulan:** audit kode per kelompok dan perbaikan high-confidence sudah dilakukan, tetapi dukungan multiwilayah belum boleh disebut sempurna/siap produksi. Browser/e2e per-role, integrasi database nonproduksi, keputusan formula KPI, dan audit aktor DPM masih menjadi gate. Sumber atau data wilayah yang tidak tersedia tidak menjadi blocker aplikasi.

## 15. Penyelesaian audit lanjutan - Dashboard, KPI, dan GIS

### Cakupan yang diperiksa

Tujuh route ikhtisar diperiksa pada page entrypoint dan jalur data aktif:

- `/dashboard` dan `/analytics`
- `/kpi`, `/kpi/scorecard`, dan `/kpi/faktor-medan`
- `/peta-spasial` dan `/peta-wilayah`

### Hasil dan perbaikan

- **Dashboard/analytics:** Server Component memerlukan sesi, menggabungkan scope sesi dengan preferensi `cater_pw` melalui `applyWilayahSelection`, dan mengirim scope efektif ke service. Service dashboard/analytics memvalidasi scope sebelum query serta meneruskan opsi yang sama ke agregat, tabel, produktivitas, dan tren.
- **KPI:** halaman operasional meminta API backend; router membatasi role dan meneruskan `wilayahScope` ke pembacaan, sinkronisasi, faktor medan, dan alokasi. Scorecard dan faktor medan yang mengambil data SSR juga menyusun scope dari sesi + preferensi. Nilai regional tetap provisional sesuai keputusan sebelumnya; formula/denominator resmi masih belum disetujui pemilik KPI.
- **Peta monitoring spasial:** endpoint GIS menerima scope server, dan service membatasi query pelanggan menurut PW efektif. Respons gagal/malformed sebelumnya dapat dibiarkan tanpa pesan sehingga tabel ringkasan tampak seperti nol atau mempertahankan hasil lama. UI kini memvalidasi kontrak respons, mengosongkan hasil lama saat gagal, menampilkan pesan error + aksi coba lagi, dan mengabaikan respons fetch yang lebih lama dari filter terbaru.
- **GeoJSON pelanggan:** fallback koordinat contoh Bandung dihapus; item tanpa koordinat tidak lagi dipetakan ke titik palsu.
- Endpoint generik `/peta-spasial/nearby` dan CRUD `places` menggunakan tabel lokasi generik yang tidak memiliki relasi wilayah pelayanan; jalur tersebut diklasifikasikan **tidak berlaku untuk scope pelanggan PW** dan tidak digunakan oleh halaman monitoring pelanggan yang diaudit.

### Verifikasi perubahan GIS

- `bun test apps/web/src/features/sub-zona/gis/lib/gis-monitoring-response.test.ts`: **4 lulus** (respons kosong valid, error API, item/koordinat valid, payload malformed).
- ESLint terarah untuk komponen/validator GIS dan service map berakhir tanpa error; ada warning konfigurasi repo lama karena direktori `pages` tidak tersedia.
- Pemeriksaan ulang sempat menangkap kesalahan tipe pada fixture test (sudah diperbaiki) dan diagnostik sementara di `import-data.service.ts` saat audit operasional masih berjalan. Setelah fixture diperbaiki dan batch operasional selesai, agent melaporkan typecheck web/backend lulus; validasi gabungan final tetap dijalankan pada penutupan audit.
- Belum ada browser/e2e dengan akun satu-PW/multi-PW dan tidak ada operasi tulis database.

### Sisa yang harus diputuskan/diuji

- Halaman monitoring menampilkan pelanggan berdasarkan penugasan PW **saat ini** sambil meminta bacaan periode tertentu. Semantik bila pelanggan berpindah PW di antara periode tersebut belum dibuktikan terhadap snapshot PW pada transaksi. Jangan menyebut laporan historis peta tervalidasi sebelum uji fixture mutasi lintas-PW dan keputusan apakah peta historis mengacu pada PW snapshot atau penugasan terkini.
- Uji akun satu-PW, multi-PW, dan Kantor Pusat pada KPI/GIS; pastikan navbar, API, response error, ringkasan, filter rute/periode dan hasil peta tetap selaras.
- Audit halaman ikhtisar selesai pada level jalur kode dan perubahan yang ditemukan; browser/e2e serta validasi GIS historis tetap bagian gate integrasi keseluruhan.

## 16. Penyelesaian audit lanjutan - Langganan, pencatatan meter, rute, dan impor

### Cakupan yang diperiksa

Sebanyak **44 entrypoint** pada kelompok operasional diperiksa:

- Langganan: 21 (termasuk lima route redirect)
- Pencatatan meter: 16 (termasuk route verifikasi yang mengarahkan ke halaman lain)
- Import data: 7 (termasuk halaman landing/redirect)

Audit menelusuri jalur aktif pelanggan, pengaduan, meter, daftar dan mutasi rute, penugasan petugas, impor meter/foto/LapDataMeter/R-Nomor, serta Impor Master yang telah didokumentasikan pada Bagian 12.

### Temuan dan perbaikan

- Jalur aktif CRUD/data menggunakan scope autentikasi `cater_pw`; mutasi pelanggan/rute memvalidasi cakupan sumber dan tujuan. Cookie tetap preferensi UI, bukan boundary otorisasi.
- Impor foto kini memvalidasi PW pelanggan dan kunci periode wilayah sebelum file disimpan. Pengecekan periode pada impor LapDataMeter mengikuti himpunan PW efektif, bukan status periode global saja.
- Filter penugasan petugas-rute mendukung kode PW legacy; pengujian memastikan kecocokan scope.
- Audit Impor Master memastikan target PW eksplisit per-CSV dan konflik/preflight tetap divalidasi pada backend. Tidak ada eksekusi data impor dalam audit ini.

### Verifikasi dan batas

- Test terarah batch: **7 lulus**.
- Agent melaporkan typecheck web dan backend lulus serta lint terarah tanpa error; warning lint lama tetap ada.
- Tidak ada migration, seed, backfill, import, atau operasi database tulis.
- Riwayat mutasi rute dan riwayat manual-add memiliki batas jumlah data yang dikembalikan tanpa pagination UI yang terlihat. Halaman tetap berada dalam scope PW, tetapi kelengkapan navigasi histori untuk volume besar belum dibuktikan; pertimbangkan pagination yang terlihat sebelum operasi produksi.
- Browser/e2e lintas-role untuk satu-PW, multi-PW, dan Kantor Pusat serta integrasi database nonproduksi masih pending.

## 17. Penyelesaian audit lanjutan - Penagihan dan closing

### Cakupan yang diperiksa

Seluruh **32 entrypoint Penagihan** diperiksa dan diklasifikasikan:

- 19 workflow membaca atau mengubah data
- 6 route redirect
- 7 route placeholder `MenuPage` yang belum menjalankan workflow operasional

Pemeriksaan mencakup detail pelanggan/DRD, laporan, periode, closing/PBPK, koreksi, ekspor, dan mutasi terkait.

### Temuan dan perbaikan

- Ditemukan jalur detail dan tulis yang memvalidasi izin akun tetapi tidak selalu menerapkan pilihan PW aktif. Jalur kini meneruskan scope efektif agar pilihan aktif membatasi operasi, dan SQL detail DRD juga menerapkan filter PW.
- GET tetap read-only; ekspor DRD memakai API export yang menerapkan scope server.
- Perubahan menyentuh validasi tipe kode PW, layanan DRD/dashboard, closing/PBPK, manual-add massal, dan router verifikasi. Tidak ada migration atau operasi database aktif.

### Verifikasi dan batas

- Test terarah: **23 lulus**.
- Agent melaporkan backend/web typecheck lulus dan `git diff --check` bersih. ESLint tanpa error; satu warning lama `no-useless-assignment` di service closing.
- Laporan Stand Awal-Akhir saat ini membatasi jumlah baris yang diambil; ekspor CSV di browser menggunakan hasil terbatas yang sama. **Ekspor lengkap untuk dataset yang lebih besar belum dibuktikan dan perlu dituntaskan** sebelum menjamin kelengkapan ekspor lintas-PW.
- Browser/e2e per-role, pagination untuk volume besar, dan integrasi database nonproduksi tetap pending.

## 18. Penyelesaian parsial audit publik dan pengaturan

### Cakupan yang dapat diselesaikan tanpa agen

Audit langsung diperluas pada route publik/auth/docs, landing, broadcast, profil kontak, dan konfigurasi pengaturan. Batch agen publik/pengaturan tidak dapat dijalankan karena kuota 402, sehingga status bagian ini tidak boleh disamakan dengan audit batch yang berhasil menyelesaikan seluruh 138 route.

### Temuan dan perbaikan yang diterapkan

- Modal detail broadcast tidak lagi memakai fallback “Pelayanan Wilayah 5” ketika lokasi wilayah kosong; UI menampilkan “Wilayah layanan tidak dinyatakan” dan label tim beralih ke teks kegiatan umum.
- Tombol dan dialog reset siaran lama dihapus dari dashboard pengaturan.
- Endpoint `POST /api/broadcast/reset` dinonaktifkan dengan HTTP 410 dan kode `BROADCAST_RESET_REMOVED`; aksi lama tidak lagi dapat menanamkan data template/demo kembali melalui API.
- Landing page membaca siaran dari backend dan memisahkan error dari daftar kosong. Radar wilayah publik masih berisi dataset simulasi berlabel dan tidak boleh dipakai sebagai data operasional.
- Type konfigurasi pengaturan lama masih berisi nama kecamatan/deskripsi statis untuk WILAYAH_1–WILAYAH_6. Gunakan master/API wilayah sebagai sumber runtime; mapping statis ini belum menjadi bukti pembagian resmi yang dapat diimpor.

### Status route

- 18 halaman publik dashboard/landing, 29 halaman pengaturan, 5 auth, dan 2 docs telah masuk klasifikasi inventaris.
- Route statis (berita, tarif, privasi, syarat, FAQ, docs, auth) tidak memerlukan filter PW jika tidak membaca atau mengubah data operasional.
- Lookup publik tagihan/status meter dan laporan meter sudah mengikuti mekanisme verifikasi kontak/rate-limit yang didokumentasikan pada audit sebelumnya.
- Peta pengaduan publik tidak mengirim titik pelanggan.

### Verifikasi

- `bun --filter @cater/web typecheck`: lulus.
- `bun --filter @cater/backend typecheck`: lulus.
- ESLint terarah untuk UI broadcast dan endpoint router berakhir tanpa error; konfigurasi repo tetap mengeluarkan warning `no-html-link-for-pages` karena folder `pages` tidak tersedia.
- `git diff --check`: lulus.
- Tidak ada migration, seed, import, reset, atau operasi tulis database.

### Sisa publik/pengaturan

- Jalankan audit UI dengan browser untuk seluruh halaman settings/public dan akun lintas-role.
- Konfirmasi bahwa semua `DAFTAR_BROADCAST_AWAL` hanya tetap sebagai arsip/template yang tidak dipanggil oleh jalur runtime.
- Ganti/labeli `RadarWilayahSection` sebagai simulasi pada seluruh render; belum ada sumber resmi untuk memperbarui angka.
- Seluruh 138 route belum lulus uji end-to-end; angka route adalah inventaris, bukan bukti validasi browser satu per satu.

## 19. Gate produksi dan hasil audit terverifikasi (20 Desember 2026)

### Matriks kelengkapan 138 route

| Kelompok | Route | Status audit saat ini |
|---|---:|---|
| Dashboard / ikhtisar | 7 | Page entrypoint, service scope, dan call-chain utama diperiksa; smoke browser terautentikasi berhasil untuk dashboard, analytics, KPI, scorecard, dan peta; role terbatas/histori belum lulus browser lengkap. |
| Import data | 7 | Master awal dan batch import diperiksa; smoke browser Master Awal berhasil; multipart integration, apply database nonproduksi, rollback, dan e2e harus tetap menjadi gate. Route placeholder lain dicatat sebagai modul belum tersedia. |
| Langganan | 21 | 21 route telah masuk kelompok 44 entrypoint operasional; jalur pelanggan, mutasi, pengaduan, dan master diperiksa pada code level; browser lintas-role masih pending. |
| Penagihan | 32 | 32 route diklasifikasikan: 19 data aktif, 6 redirect, 7 placeholder. Scope, detail DRD, closing/PBPK, dan ekspor diperiksa; browser/e2e dan database nonproduksi tetap pending. |
| Pencatatan meter | 16 | 16 route masuk kelompok 44 entrypoint operasional; route cater, verifikasi, progres, rute, dan foto diperiksa pada code level; browser lintas-role dan integrasi target masih pending. |
| Pengaturan | 29 | Audit konfigurasi, profil, scope, broadcast, landing CMS, dan placeholder dilakukan; UI/endpoint reset lama dinonaktifkan; batch browser seluruh role belum selesai. |
| Publik/auth/docs/landing | 26 | Route publik utama smoke HTTP/browser berhasil; auth/docs bersifat statis atau lookup; profil publik dan lookup tagihan tetap memerlukan validasi per-role dan dataset resmi. |

### Hasil browser dan build

- Smoke browser terautentikasi berhasil membuka dashboard, analytics, KPI, scorecard, peta wilayah, Master Awal, pelanggan, mutasi pelanggan, pengaduan, daftar/mutasi/penggabungan rute, Capaian, DRD, PBPK, Konsol Tutup Bulan, profil, broadcast, dan landing CMS.
- `/cater`, `/cater/ganti-meter`, `/cater/simulasi`, detail pengaduan, detail/edit broadcast, verifikasi, tools tutup bulan, dan tools/proses/running-text juga dirender pada smoke browser dengan status HTTP 200.
- Smoke HTTP tanpa autentikasi menghasilkan redirect login untuk route dashboard/internal dan 200 untuk route publik yang diharapkan.
- Route import/tools yang masih memakai template placeholder kini menampilkan status “Modul belum tersedia” dan tidak menampilkan kartu Total/Hari ini/Menunggu tindakan atau data area sampel.
- Profil akun tidak lagi menampilkan nama, NPP, email, atau jabatan contoh sebagai data pengguna.
- Deskripsi wilayah pada profil pengaturan tidak lagi memakai mapping kecamatan statis sebagai sumber kebenaran.

### Quality gate

- `bunx next build --webpack` pada direktori `apps/web`: **lulus**. Build mencatat route aplikasi sebagai static/dynamic, dengan TypeScript selesai dan 17 halaman statis diprerender.
- `bun --filter @cater/web typecheck`: **lulus**.
- `bun --filter @cater/backend typecheck`: **lulus**.
- 20 tes terarah lintas scope, rute, closing, CMS, dan GIS: **lulus**.
- ESLint terarah untuk layout, halaman publik, profil, MenuPage, broadcast, dan GIS: **lulus tanpa error**; warning konfigurasi Next `pages` tetap ada.
- `git diff --check`: **lulus**.
- Suite penuh `bun test`: **457 lulus, 107 gagal**. Sebagian besar kegagalan berasal dari PostgreSQL aktif yang menolak autentikasi `neondb_owner`; hasil ini belum valid sebagai gate integrasi. Jalankan ulang hanya setelah database nonproduksi dan kredensial uji disediakan.

### Keputusan siap produksi

Aplikasi **belum boleh dinyatakan siap produksi** walaupun build/typecheck dan audit kode utama telah berkembang. Gate produksi yang tersisa bersifat data dan end-to-end:

1. Jalankan browser/e2e dengan akun satu-PW, multi-PW, HQ, dan tanpa penugasan pada seluruh workflow data, CRUD, ekspor, dan halaman placeholder.
2. Jalankan migration/read-only/rollback/import pada database nonproduksi yang disetujui; rekonsiliasi jumlah dan konflik hanya untuk wilayah yang benar-benar tersedia/dipilih. Sumber PW1 tidak wajib.
3. Pastikan data GIS, KPI, DRD, broadcast, dan aset global memiliki source-of-truth yang disetujui, bukan label simulasi atau data lama. Ketidakhadiran satu atau beberapa wilayah bukan blocker; tiap wilayah yang ada diverifikasi secara mandiri.
4. Lengkapi audit aktor mutasi/closing, pagination/ekspor volume besar, dan semantik histori lintas-PW.
5. Implementasi atau arsipkan 19 route placeholder agar tidak tampil sebagai modul operasional yang belum tersedia.

## 20. Persentase siap produksi, backlog bertahap, dan instruksi AI Agent

**Progress siap produksi saat ini: 80%**

Persentase ini adalah estimasi gate terukur, bukan persentase jumlah baris atau jumlah commit. Perhitungan memakai bobot berikut:

| Gate | Bobot | Progres saat ini | Nilai | Bukti/catatan |
|---|---:|---:|---:|---|
| Fondasi domain/skema/migration | 10% | 95% | 9.5% | Master wilayah dinamis tersedia; migrasi 0032 menghapus batas PW1-PW6; rekonsiliasi database target belum dijalankan. |
| Scope dan otorisasi backend | 15% | 85% | 12.8% | Scope diterapkan pada banyak query/mutasi/ekspor; uji negatif lintas-role seluruh endpoint belum lengkap. |
| Impor Master multiwilayah dinamis | 10% | 90% | 9.0% | Dry-run PW2-PW6 lulus; wilayah tidak tersedia dilewati; target custom PW7/PW12 didukung; apply database nonproduksi belum dilakukan. |
| Implementasi UI multiwilayah | 15% | 92% | 13.8% | 19 placeholder dialihkan; selector, impor, capaian, peta, rute, pengguna, dan broadcast memakai opsi dinamis. |
| Audit 138 route | 10% | 75% | 7.5% | Semua route terinventaris; audit code utama dan smoke route/redirect lulus; browser satu-per-satu lintas-role belum selesai. |
| Unit/integration/API test | 10% | 75% | 7.5% | 20 tes terarah terbaru dan test batch sebelumnya lulus; suite integrasi/security/e2e masih terbatas. |
| Browser/e2e lintas-role | 10% | 35% | 3.5% | Smoke representatif dan redirect 19 route lulus; akun/peran lintas-PW formal belum otomatis. |
| Validasi data/migration nonproduksi | 10% | 15% | 1.5% | Dry-run ETL lulus untuk PW2-PW6; tidak ada migration/backfill/import database target. |
| Build/quality/security release gate | 7% | 90% | 6.3% | Build webpack, typecheck web/backend, lint terarah, dan diff check lulus. |
| Dokumentasi/runbook/persetujuan | 3% | 90% | 2.7% | Roadmap/arsitektur diperbarui; runbook dan persetujuan pemilik data masih perlu diselesaikan. |
| **Total** | **100%** | — | **79.7%** | Dibulatkan ke **80%** pada status saat dokumen ini diperbarui. |

Nilai 80% berarti data wilayah kini dinamis dan tidak terikat pada PW1-PW6, urutan numerik, atau sumber lengkap. Sistem **belum siap produksi** sampai validasi lintas-role, database nonproduksi, dan source-of-truth selesai.

### Backlog wajib, urutkan per fase

#### Fase A - Tutup route placeholder dan 404 (target: 75%)

Fase A telah ditutup pada implementasi: seluruh 19 route lama yang sebelumnya menggunakan `MenuPage` dialihkan ke workflow aktif, dan route lain yang berpotensi 404 ditutup dengan redirect:

- 9 tool import/operasional pengaturan: backup, data, PBPK, foto, SPT, stand, tutup, anomali, dan running text.
- 3 master langganan: gabung, pindah, dan monitoring.
- 7 laporan penagihan: history, lap-data-meter, lap-periode, lap-mutasi-pel, pelanggan, perubahan-pelanggan, dan selisih-hari.

Instruksi AI Agent:

1. Untuk setiap route, tentukan implementasikan workflow operasional atau arsipkan/redirect route dari navigasi.
2. Jangan menyimpan `MenuPage` sebagai fitur produksi.
3. Pastikan route tidak mereturn HTTP 200 dengan isi 404 atau halaman loading tak selesai.
4. Jika data belum tersedia, tampilkan status blokir/empty/error yang jelas dan tidak menampilkan angka nol sebagai data riil.
5. Verifikasi browser route, role, filter PW, empty/error, dan ekspor bila modul data.

Temuan sebelumnya `/tools/running-text` yang mereturn **404** telah dipetakan ke `/broadcast`. Tidak ada `MenuPage` tersisa pada 138 `page.tsx`; route lama kini redirect, bukan modul produksi palsu.

#### Fase B - Browser/e2e lintas-role (target: 82%)

Tambahkan akun fixture dan role untuk:

- satu PW,
- multi-PW,
- Kantor Pusat,
- tanpa penugasan,
- role executive/admin/service account bila ada.

Untuk setiap workflow, uji:

- daftar, detail, create, update, delete,
- mutasi asal/tujuan,
- impor dan ekspor,
- pagination,
- refresh/back/forward,
- empty/error/denied,
- pilihan navbar dan cookie `cater_pw`,
- apakah tabel, grafik, peta, total, dan ekspor memakai scope yang sama.

Tulis test Playwright/bun yang dapat dijalankan ulang dan sertakan screenshot/trace hanya untuk alur reproduksi.

#### Fase C - Data dan database nonproduksi (target: 91%)

Tidak ada migration, seed, backfill, reset, truncate, atau impor produksi tanpa persetujuan eksplisit.

**Hasil dry-run terbaru:**

- PW1: tidak diproses karena berkas `ProgresCater-PW1.csv` tidak tersedia; ini adalah kondisi normal dan tidak menghapus/mengubah wilayah lain.
- PW2: preview 30.086 pelanggan, 243 rute.
- PW3: preview 30.824 pelanggan, 239 rute.
- PW4: preview 19.244 pelanggan, 105 rute.
- PW5: preview 22.530 pelanggan, 126 rute.
- PW6: preview 24.256 pelanggan, 135 rute.
- Total preview tersedia untuk berkas yang ada: 126.940 pelanggan dari PW2-PW6.

AI Agent harus:

1. Siapkan database nonproduksi dengan backup/snapshot yang telah disetujui.
2. Jika PW1 memiliki sumber resmi, imporkan sebagai batch opsional. Jika tidak, lanjutkan dengan wilayah yang tersedia.
3. Jalankan migration dan backfill pada urutan repository.
4. Jalankan preview sebelum apply hanya untuk wilayah yang dipilih.
5. Rekonsiliasi jumlah pelanggan, rute, kelurahan, meter, DPM, DRD, dan periode per PW.
6. Laporkan record cocok, konflik, tanpa mapping, duplikat, dan record hilang.
7. Uji rollback/forward-fix pada database nonproduksi.

Jangan menyatakan database lengkap hanya karena master PW dan filter UI tersedia.

#### Fase D - Source-of-truth dan release (target: 100%)

Selesaikan keputusan/validasi berikut:

- pemilik dan mapping resmi PW1-PW6;
- formula dan denominator KPI;
- audit aktor mutasi, closing, dan rekonsiliasi DPM;
- semantik histori pelanggan/rute lintas-PW;
- semantik DRD dan snapshot transaksi;
- pemetaan survei GIS selain PW5;
- pemetaan aset pipa/sumber air;
- pagination/ekspor volume besar;
- role dan scope pada seluruh endpoint mutasi/detail/ekspor;
- checklist backup, rollback, monitoring, dan runbook operasional.

Hanya setelah semua gate Fase A-D lulus beserta bukti rekonsiliasi data, status dapat diubah menjadi `Siap produksi`.

## 21. Kontrak wilayah dinamis dan ekspansi masa depan

### Keputusan

- PW1-PW6 adalah seed awal dan data referensi awal, bukan batas arsitektur.
- Master `wilayah_pelayanan` adalah sumber kode, status aktif, urutan, nama, dan metadata wilayah.
- Sistem menerima kode wilayah arbitrer yang ada di master, misalnya `KA`, `TB`, `CA`, `PW7`, atau `PW12`. Format tidak ditentukan oleh aplikasi.
- Wilayah yang tidak memiliki CSV, pelanggan, rute, atau periode adalah empty state yang jujur. Tidak ada fallback ke wilayah lain.
- Filter `ALL` hanya merujuk wilayah aktif yang diizinkan oleh scope pengguna/master.
- Impor master dapat membuat region baru saat target domain dikonfirmasi; preview tidak boleh menulis master atau data.
- Scope HQ/lintas-wilayah dihitung dari master aktif, bukan daftar seed PW1-PW6.

### Kontrak filter dinamis pada seluruh halaman

- Navbar dan filter lokal membaca daftar aktif dari `/api/master/wilayah-pelayanan?onlyAllowed=true`.
- Opsi tidak boleh ditulis sebagai `PW1..PW6`, `WILAYAH_1..WILAYAH_6`, atau array nama statis.
- Kode `KA`, `TB`, `CA`, `PW12`, atau kode lainnya diterima jika ada di master dan diizinkan scope akun.
- Filter tidak boleh mempertahankan kode lama yang sudah dihapus/nonaktif; jika nilai cookie/URL tidak ada di opsi aktif, kosongkan pilihan dan tampilkan empty/error yang jujur.
- Tidak ada fallback data ke wilayah lain. Satu wilayah yang dipilih hanya mengirim request scoped untuk kode tersebut.
- Backend tetap melakukan validasi master dan scope; respons UI bukan otorisasi.

### Hasil audit filter dinamis

- Navbar `/api/master/wilayah-pelayanan?onlyAllowed=true` membaca daftar aktif dari database.
- Capaian, Pemetaan Petugas, Daftar/Mutasi/Penggabungan Rute, Peta, Import Master, dan Manajemen User memakai opsi dari API master atau memperlakukan pilihan sebagai scope master.
- Kode `KA`, `TB`, `CA`, `PW12`, dan kode arbitrer lain tidak dikonversi menjadi PW numerik pada filter.
- Konversi numerik `WILAYAH_1`/`WP 1` dipertahankan hanya untuk kompatibilitas data lama; data baru boleh memakai `WILAYAH_KA`/kode master.
- Peta survei yang tidak memiliki pemetaan wilayah tervalidasi tidak lagi diberi label/guard khusus PW5.
- Profil kantor yang belum dikonfigurasi tidak lagi membuat daftar kantor cabang PW1-PW6 statis; data cabang berasal dari master atau daftar kosong.
- Filter tidak boleh mempertahankan cookie/URL yang sudah bukan opsi aktif; state harus menjadi pilih wilayah/empty/error.

### Verifikasi yang lulus

- 34 tes terarah untuk scope, import, dan ETL lulus.
- Test khusus membuktikan `PW7`, `PW12`, dan ekspansi dinamis diterima.
- Build web produksi `next build --webpack` lulus setelah perubahan.
- Typecheck web dan backend lulus.
- Migrasi `0032_dynamic_wilayah_pelayanan` menghapus constraint rentang PW1-PW6 dan menggantinya dengan pola kode master arbitrer.

### Batas yang tetap

- File PW1 belum tersedia; ini tidak mengharuskan sistem menolak instalasi atau menjalankan fallback.
- Database target belum memiliki kredensial valid untuk integrasi nonproduksi.
- Migration 0032 belum dijalankan pada database target.
- Formula KPI dan source-of-truth GIS/DRD tetap memerlukan persetujuan pemilik data, terpisah dari perilaku dinamis wilayah.

### Status sempurna untuk perilaku dinamis

- Tidak ada region yang wajib ada pada runtime.
- Tidak ada fallback data antar-wilayah.
- PW1-PW6 dapat ada atau tidak ada tanpa mengubah aplikasi.
- PW7-PW12 dan wilayah berangka lebih tinggi dapat ditambahkan melalui master/import.
- Master yang kosong menghasilkan daftar kosong dan empty state, bukan angka palsu.
- Scope akun hanya boleh menerima wilayah yang memang tersedia dan ditugaskan.
- Migration 0032 adalah satu-satunya perubahan database yang menghilangkan batas rentang lama.

### Status untuk AI Agent pada sesi berikutnya

- Mulai dari Fase A.
- Jangan mengganti, mengosongkan, atau mengimpor database sebelum persetujuan eksplisit.
- Jangan menganggap browser 200 sebagai bukti modul lengkap; verifikasi title, route 404, body, endpoint, scope, dan state empty/error.
- Perbarui bagian ini setelah setiap pekerjaan: persentase, route selesai, tes, browser, data, blocker, dan tanggal.
