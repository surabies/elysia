Lanjutkan pekerjaan multiwilayah PW1–PW6 pada repository ini. Tujuan saat ini adalah menuntaskan audit dan perbaikan UI/UX multiwilayah, bukan mengosongkan database.

Mulai dengan membaca roadmap dan kontrak arsitektur:

- [ROADMAP_MULTI_WILAYAH_PW1_PW6.md](/E:/Coding/elysia/docs/ROADMAP_MULTI_WILAYAH_PW1_PW6.md)
- [ARSITEKTUR_MULTI_WILAYAH_PW1_PW6.md](/E:/Coding/elysia/docs/ARSITEKTUR_MULTI_WILAYAH_PW1_PW6.md)

WAJIB:

1. Periksa `git status` dan diff sebelum mengubah file. Worktree berisi perubahan lokal; jangan membuang, me-reset, atau menimpa perubahan yang bukan pekerjaanmu.
2. Jangan menjalankan reset, truncate, penghapusan data, seed/backfill yang menulis, atau impor ke database. Jangan mengosongkan database. Untuk operasi tulis atau tindakan berisiko, minta persetujuan terlebih dahulu.
3. Jangan membuat data PW5 terlihat sebagai data PW lain. Jangan mengarang pemetaan wilayah, angka, kantor, geometri, atau status. Jika data kosong, tampilkan empty state yang jujur.
4. Jangan menyatakan dukungan multiwilayah “selesai” hanya karena selector menampilkan PW1–PW6. Buktikan alur UI → request → backend scope → hasil, termasuk total, grafik, pagination, dan ekspor.
5. Jangan mengirim data pelanggan atau berkas sumber ke layanan eksternal. Batasi output data sensitif; bila perlu analisis berkas, utamakan metadata dan jalankan lokal.

Konteks pekerjaan terakhir:

- Navbar kini menjadi satu-satunya selector wilayah pada halaman Capaian. Filter lokal kedua di header Capaian sudah dihapus.
- Pada halaman Capaian, navbar tidak menawarkan `Semua PW`, karena perhitungan membutuhkan satu PW. Jika preferensi sebelumnya `ALL`, UI meminta pengguna memilih satu PW.
- Preferensi `cater_pw` dipakai untuk sinkronisasi; cookie adalah preferensi UI, bukan otorisasi.
- Penggabungan Rute dan Mutasi Rute tidak lagi memakai default atau daftar statis `WP 5`; opsi berasal dari API sesuai scope. Filter Penggabungan menyinkronkan preferensi global, sedangkan pilihan Mutasi diberi makna sebagai wilayah tujuan.
- Filter peta pelanggan mengirim PW terpilih ke API cakupan dan memiliki state kosong/error.
- Lint file UI terdampak dan typecheck `apps/web` serta `packages/backend` lulus pada pemeriksaan terakhir. Tes ETL terkait sebelumnya lulus 7 kasus. Typecheck monorepo pernah menunjukkan 160 diagnostic; jangan menganggap semuanya berasal dari pekerjaan ini.

Prioritas audit dan pengerjaan:

1. Telusuri seluruh halaman UI yang menampilkan atau mengolah data menurut wilayah: pelanggan, peta/GIS, rute, pencatatan meter, laporan, DRD/billing, closing, KPI/dashboard, pengaturan/pengguna, broadcast, ekspor, dan mobile.
2. Buat matriks di roadmap: halaman/komponen, sumber pilihan wilayah, state aktif (navbar/cookie/URL/lokal), endpoint yang dipanggil, scope yang divalidasi backend, serta hasil verifikasi untuk loading/kosong/error/unauthorized.
3. Cari default/fallback PW5, opsi PW statis, data contoh yang terlihat seperti data riil, pilihan lokal yang tidak sinkron dengan navbar, dan halaman yang filter-nya hanya mengubah label tetapi tidak query. Perbaiki temuan yang bisa dibuktikan dan batasi perubahan pada kebutuhan.
4. Audit khusus Impor Master awal. Saat ini UI menerima satu CSV per operasi, belum menyediakan/mengirim `targetPw`, file sementara kehilangan nama asli, dan ETL menolak satu CSV yang mencampur beberapa PW. Jangan mengasumsikan format sampel. Tentukan kontrak yang aman untuk enam berkas satu-PW atau satu berkas gabungan; jika pilihan bergantung pada format data, minta keputusan pengguna. Pratinjau harus menunjukkan PW efektif dan jumlah per PW sebelum apply.
5. Audit jalur seed yang masih bisa memilih sumber PW5 secara default. Buat target wilayah eksplisit di kode/dokumentasi, tetapi jangan jalankan seed.
6. Tandai konten khusus PW5 yang masih ada, termasuk dashboard/radar, broadcast/landing, kontak, manajemen pengguna, dan sumber verifikasi GIS. Bedakan dengan jelas antara konten demo, data resmi yang hanya tersedia untuk PW5, dan data yang belum tersedia.
7. Pastikan pilihan wilayah yang mengubah scope global memperbarui satu sumber preferensi. Bedakan selector filter dari pilihan tujuan transaksi agar keduanya tidak tampak memiliki makna yang sama.
8. Tambahkan atau perbarui tes fokus untuk bug yang diperbaiki. Jalankan lint/typecheck/test terkecil yang relevan, lalu catat hasil aktual di roadmap.

Kriteria penerimaan:

- Memilih PW tertentu menghasilkan data PW itu saja pada tabel, kartu, grafik, peta, pagination, dan ekspor.
- PW tanpa data selalu menghasilkan nol/empty state yang jujur; tidak menampilkan cache wilayah sebelumnya, data contoh, atau fallback PW5.
- User hanya bisa memilih wilayah yang diizinkan backend. UI bukan batas keamanan.
- Semua selector yang mewakili scope aktif konsisten dengan navbar; operasi seperti mutasi menjelaskan dengan jelas bahwa PW yang dipilih adalah tujuan.
- Impor menolak target yang ambigu/tidak cocok sebelum menulis apa pun dan tidak memiliki fallback otomatis ke PW5.
- Roadmap mencatat bukti, pekerjaan selesai, temuan pending/blocked, dan cara memverifikasinya. Jangan klaim UI/UX sempurna sampai semua kriteria terbukti.
