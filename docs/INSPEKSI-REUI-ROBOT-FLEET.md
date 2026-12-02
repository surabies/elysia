# Dokumentasi Hasil Inspeksi Live `robot-fleet.reui.io` (`/robots`, `/map`, `/dashboard`)

Dokumen ini mencatat hasil inspeksi langsung terhadap DOM, stylesheet Tailwind v4, variabel CSS, geometri SVG, serta pola tata letak dari referensi resmi **REUI Robot Fleet** (`https://robot-fleet.reui.io/robots`, `https://robot-fleet.reui.io/map`, dan `https://robot-fleet.reui.io/dashboard`) sebagai acuan akurat perombakan antarmuka 3 halaman operasional PDAM Tirtawening (**Verifikasi Petugas**, **Verifikasi Mandiri**, dan **Monitoring Baca**).

---

## 1. Token Visual & Variabel CSS Utama (`--shell-*`)

Pada elemen pembungkus akar (`<div class="relative flex h-svh min-h-0 w-full overflow-clip bg-background ...">`), REUI mendefinisikan token khusus berbasis *warm-mauve neutral* yang sangat lembut di mode terang dan adaptif di mode gelap:

| Token CSS | Nilai Light Mode | Nilai Dark Mode | Kegunaan |
| :--- | :--- | :--- | :--- |
| `--shell-sheet` | `#ffffff` | `var(--card)` | Permukaan utama lembar kerja (badan kartu folder tab, sub-widget, dan baris kartu) |
| `--shell-panel` | `#fcfcfc` | `var(--card)` | Permukaan panel kanan melayang (*Beacon*) |
| `--shell-ink` | `#594c5b` | `var(--foreground)` | Warna teks primer hangat (bukan hitam pekat `#000`, sehingga kontras lembut di mata) |
| `--shell-ink-icon` | `#79697b` | `var(--muted-foreground)` | Warna ikon default pada *IconRail* & tombol aksi sekunder |
| `--shell-ink-soft` | `rgba(121, 105, 123, 0.8)` | `var(--muted-foreground)` | Warna teks sekunder, label meta, dan tab tidak aktif |
| `--shell-line` | `#e7e4e7` | `var(--border)` | Garis batas tipis kartu (`1px`), garis putus-putus pembagi metrik (`border-dashed`) |
| `--shell-tint` | `rgba(243, 241, 243, 0.5)` | `var(--muted)` | Latar *header*/*footer* dalam kartu berbingkai ganda (*double-bezel* `p-1`) |
| `--shell-pill` | `#f3f1f3` (`mauve-100`) | `rgba(255, 255, 255, 0.06)` | Latar trek *segmented pill control* dan tombol pill sekunder |
| `--shell-pill-muted` | `#e7e4e7` (`mauve-200`) | `rgba(255, 255, 255, 0.10)` | Latar *counter badge* kecil di dalam pill tidak aktif |
| `--shell-rim` | `inset 1px 1px 0 0 rgb(255 255 255 / 0.95), inset -1px -1px 0 0 rgb(255 255 255 / 0.55)` | `inset 1px 1px 0 0 rgb(255 255 255 / 0.12), inset -1px -1px 0 0 rgb(255 255 255 / 0.04)` | Kilau tepi kaca (*specular glass rim*) pada kapsul *IconRail*, indikator menu aktif, dan header mobile |

---

## 2. Latar Belakang Ambient Mesh Gradient (6 Radial Blobs)

Alih-alih gradien tajam, REUI menempatkan lapisan dekoratif di bagian atas layar:
- **Container:** `pointer-events-none absolute inset-x-0 top-0 h-[900px] opacity-[0.23] dark:opacity-15 overflow-hidden`
- **6 Titik Blob Berukuran `2400px × 2400px`** (`-translate-x-1/2 -translate-y-1/2`) dengan *smooth 21-stop radial falloff* (`circle 1200px at center`, alpha meluruh halus dari `0.4362` pada `0%` hingga `0.0003` pada `100%`):
  1. **Kiri Atas (`left: 180px; top: 300px`):** Lavender/Ungu (`rgba(208, 18, 255, ...)`)
  2. **Tengah Atas (`left: 720px; top: 300px`):** Mint/Hijau Muda (`rgba(18, 255, 46, ...)`)
  3. **Kanan Atas (`left: 1250px; top: 300px`):** Kuning Hangat/Peach (`rgba(252, 227, 0, ...)`)
  4. **Kiri Bawah (`left: 190px; top: 700px`):** Lime Lembut (`rgba(94, 255, 0, ...)`)
  5. **Tengah Bawah (`left: 720px; top: 700px`):** Cyan/Biru Langit (`rgba(0, 204, 255, ...)`)
  6. **Kanan Bawah (`left: 1240px; top: 700px`):** Coral/Rose (`rgba(254, 0, 4, ...)`)
- Karena *container* memiliki `opacity-[0.23]`, keenam *blob* raksasa ini berbaur menjadi aura pastel kaca yang sangat halus di balik kapsul *sidebar* dan *folder tabs*.

---

## 3. Anatomi Sidebar Kiri (`IconRail`) — Tiga Kapsul Terpisah & Posisi Tengah

Hasil inspeksi `<nav aria-label="...">` pada `/robots` menunjukkan struktur **3 kapsul kaca independen** yang dipisahkan oleh `justify-between` (bukan 2 kapsul yang menyatukan menu dengan *footer*):

```html
<div class="hidden shrink-0 lg:flex">
  <nav class="flex h-full w-17 shrink-0 flex-col items-center justify-between gap-4 px-3 py-6 sm:w-23 sm:px-6">
    <!-- 1. KAPSUL KEPALA (ATAS) -->
    <div class="relative shrink-0 shadow-[0_0_6px_0_rgba(0,0,0,0.05)] flex flex-col items-center gap-1 rounded-full p-1.5">
      <span aria-hidden="true" class="pointer-events-none absolute inset-0 rounded-full shadow-(--shell-rim) bg-linear-to-r from-black/[0.02] to-white/40 dark:from-white/[0.02] dark:to-white/[0.05]"></span>
      <!-- Tombol Brand / Workspace (size-8 rounded-full dengan inner bg-white/20 shadow-(--shell-rim)) -->
      <!-- Tombol Search (size-8, Ctrl+K / F) -->
    </div>

    <!-- 2. KAPSUL MENU NAVIGASI (TENGAH VERTIKAL OTOMATIS OLEH justify-between) -->
    <div class="relative shrink-0 shadow-[0_0_6px_0_rgba(0,0,0,0.05)] flex flex-col items-center gap-1 rounded-full p-1.5 z-50">
      <span aria-hidden="true" class="pointer-events-none absolute inset-0 rounded-full shadow-(--shell-rim) bg-linear-to-r from-black/[0.02] to-white/40 dark:from-white/[0.02] dark:to-white/[0.05]"></span>
      <!-- Indikator Aktif: rounded-full bg-white/50 shadow-(--shell-rim) dark:bg-white/12 -->
      <!-- Deretan tombol ikon size-8 (32x32px) dengan gap-1 -->
    </div>

    <!-- 3. KAPSUL FOOTER (BAWAH — TERPISAH SENDIRI!) -->
    <div class="relative shrink-0 shadow-[0_0_6px_0_rgba(0,0,0,0.05)] flex flex-col items-center gap-1 rounded-full p-1.5 bg-white/10 dark:bg-white/[0.04] z-50">
      <span aria-hidden="true" class="pointer-events-none absolute inset-0 rounded-full shadow-(--shell-rim) bg-linear-to-r from-black/[0.02] to-white/40 dark:from-white/[0.02] dark:to-white/[0.05]"></span>
      <!-- Tombol Sign Out / Keluar (size-8) -->
      <!-- Wrapper mt-1.5 + Avatar Dropdown Trigger (size-8 rounded-full dengan cincin tipis after:border) -->
    </div>
  </nav>
</div>
```

### Temuan Kunci Sidebar yang Diterapkan:
1. **Lebar & Padding Rail:** `<nav>` memiliki lebar total `w-17` (`68px`) hingga `sm:w-23` (`92px`) dengan `px-3 py-6 sm:px-6`. Karena setiap kapsul memiliki `p-1.5` (`6px`) dan ikon di dalamnya berukuran `size-8` (`32px`), lebar kapsul adalah **`44px`** yang tampak sangat ramping dan elegan.
2. **Tiga Kapsul Terpisah (`shrink-0` + `justify-between`):**
   - **Kapsul 1 (Atas):** Logo/Workspace Switcher (`size-8` dengan efek kaca `bg-white/20 shadow-(--shell-rim)`) + Tombol Cari Menu (`size-8`, pintasan `F` dan `Ctrl+K`).
   - **Kapsul 2 (Tengah):** Hanya berisi deretan ikon grup navigasi (`size-8`, `gap-1`). Karena tidak memakai `flex-1`, `justify-between` pada `<nav>` secara presisi menempatkan kapsul menu tepat **di tengah-tengah vertikal** antara kapsul kepala dan kapsul *footer*!
   - **Kapsul 3 (Footer Bawah):** Kapsul tersendiri (`bg-white/10 shadow-[0_0_6px_0_rgba(0,0,0,0.05)]` + `--shell-rim`) berisi tombol **Keluar** (`size-8`) di atas dan **Avatar Pengguna** (`mt-1.5`, `size-8`) di bawah.
3. **Efek Kaca Berkilau (`--shell-rim`):** Kapsul *tidak* memakai warna putih solid tebal maupun *border* abu-abu gelap, melainkan `bg-linear-to-r from-black/[0.02] to-white/40` ditambah `shadow-(--shell-rim)` dan `shadow-[0_0_6px_0_rgba(0,0,0,0.05)]`, sehingga gradien pastel di belakangnya menembus lembut seperti kapsul kaca asli.
4. **Indikator Aktif & Flyout Grup Menu:**
   - Ikon grup aktif dibingkai lingkaran/kapsul `rounded-full bg-white/50 shadow-(--shell-rim) dark:bg-white/12` dengan warna ikon `--shell-ink` penuh (`opacity-100`), sedangkan ikon tidak aktif memakai `--shell-ink-icon` (`opacity-80`).
   - Karena aplikasi PDAM Tirtawening memiliki banyak modul di dalam setiap grup menu, saat pengguna mengarahkan kursor (*hover*) atau mengklik salah satu ikon grup, muncul **Flyout Panel** melayang di sebelah kanan kapsul (`left-[calc(100%+10px)]`) berbingkai *double-bezel* REUI (`rounded-[22px] border border-(--shell-line) bg-(--shell-sheet)/95 p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.08)] backdrop-blur-xl`) dengan *header* `rounded-[16px] bg-(--shell-tint)` dan seluruh daftar menu `NavNodeRow` yang utuh.
5. **Header Kapsul Mobile (`< lg`):** Pada layar `< 1024px`, muncul `<header class="lg:hidden relative rounded-full bg-white/20 p-1.5 shadow-[0_0_6px_0_rgba(0,0,0,0.05)]">` berlapis `--shell-rim` di bagian atas layar, berdampingan dengan `MobileNav` yang sudah ada.

---

## 4. Geometri Kartu Utama & SVG Folder Tabs (`TabCard`)

Inspeksi pada elemen `data-slot="tabs"` di `/robots`, `/map`, dan `/dashboard` mengungkap bahwa REUI menggambar bentuk *folder tab* menggunakan **kurva Bezier SVG asli**, bukan sekadar `border-radius` CSS:

1. **Tinggi Baris Tab:** `h-9` (`36px`) di layar kecil dan `lg:h-11` (`44px`) di desktop.
2. **Kurva Samping Miring-Melengkung (Trapezoid S-Curve):**
   - Puncak kiri tab pertama memiliki sudut membulat `22px` (`M22 0 ... C0 9.8497 9.8497 0 22 0Z`).
   - Sisi miring tab memakai kurva Bezier kubik/kuadratik halus sepanjang `~50.8px` horizontal untuk tinggi `45px`:
     `C +7.862 0, +15.126 4.195, +19.055 11.0042 L +31.746 32.9958 C +35.675 39.805, +42.939 45, +50.801 45`
   - **Tab Aktif:** Digambar menyatu di dalam *layer* yang memiliki `text-(--shell-sheet) drop-shadow-[0_0_12px_rgba(0,0,0,0.04)]` bersama badan kartu `<div class="absolute inset-x-0 top-9 lg:top-11 bottom-0 bg-(--shell-sheet) rounded-[22px] rounded-tl-none">`. Jika tab aktif bukan tab pertama, sudut kiri atas badan kartu tetap membulat `rounded-[22px]`, dan baik sisi kiri maupun sisi kanan tab aktif memiliki kurva *S-slope* yang mulus menyatu ke atap kartu!
   - **Tab Tidak Aktif:** Digambar di belakang tab aktif menggunakan `fill-white/45 dark:fill-white/[0.06]` (tab ke-2) atau `fill-black/[0.045] dark:fill-white/[0.04]` sehingga tampak berlapis seperti map arsip fisik di atas latar *mesh gradient*.
3. **Padding & Scrollbar Lembar Utama:**
   - Badan lembar memiliki `rounded-[22px]` (`calc(var(--radius) + 12px)`), bayangan luar super lembut `drop-shadow-[0_0_12px_rgba(0,0,0,0.04)]`, dan konten di dalamnya memiliki ruang napas lega (`p-4 sm:p-5`) dengan *thin 1px-to-3px scrollbar* di sisi kanan.

---

## 5. Penyelarasan Horizontal Presisi dengan Panel Kanan Melayang (`FloatingPanel` / Pola Beacon)

Temuan sangat penting dari `/robots` dan `/map`:
- Kontainer ruang kerja di sebelah kanan `<nav>` memakai:
  `relative flex min-w-0 flex-1 flex-col gap-4 px-3 py-6 sm:px-6 lg:flex-row lg:gap-6 lg:pl-0`
- Di dalamnya, `<main>` (berisi `TabCard`) dan `<aside>` (panel kanan melayang) duduk berdampingan dengan `gap-6` (`24px`).
- Pada `<aside>` (panel kanan):
  - Memiliki kelas **`xl:pt-11`** (`44px`, tepat setinggi baris *folder tab* `lg:h-11`!). Hasilnya, **tepi atas kartu panel kanan sejajar lurus sempurna 100% dengan tepi atas badan putih kartu utama di bawah tab**!
  - Kartu panel kanan menggunakan pola **Double-Bezel (`p-1`)**:
    - Pembungkus luar: `rounded-[22px] bg-(--shell-panel) p-1 shadow-[0_0_12px_0_rgba(0,0,0,0.04)] border border-(--shell-line)/60`
    - Header dalam (*tinted bar*): `flex h-9 shrink-0 items-center justify-between rounded-[18px] bg-(--shell-tint) pl-3 pr-1` dengan judul `text-sm font-medium text-(--shell-ink)` di kiri dan kontrol pill bulat di kanan.

---

## 6. Pola Bingkai Ganda (*Double-Bezel Widget*) di Dalam Lembar Utama

Seluruh komponen di dalam lembar putih `/robots` dan `/dashboard` menerapkan bahasa desain seragam:

1. **Widget Ringkasan Status (`data-slot="widget"` pada `/robots`):**
   - Pembungkus luar: `flex flex-col gap-2 overflow-hidden rounded-[22px] border border-(--shell-line) bg-(--shell-sheet) p-1 text-(--shell-ink)`
   - **Header Tinted Dalam:** `flex min-h-9 items-center justify-between gap-2 rounded-[18px] bg-(--shell-tint) pl-3 pr-2`
   - **Grid Metrik Berpembatas Garis Putus-Putus (`<dl>`):**
     `border-dashed border-(--shell-line) sm:border-l sm:px-4 sm:first:border-l-0 sm:first:pl-0`
     dengan judul metrik `text-xs font-medium`, angka besar `text-2xl leading-none font-medium tabular-nums`, dan persentase/unit `text-xs text-(--shell-ink-soft)`.
   - **Bar Proporsi Bersegmen:** `flex h-2 gap-0.5` dengan segmen `rounded-full` (`bg-teal-400`, `bg-amber-400`, `bg-rose-500`, `bg-(--shell-pill-muted)`).
   - **Footer Tinted Dalam:** `flex min-h-8 items-center justify-between gap-2 rounded-[18px] bg-(--shell-tint) pl-3 pr-1 text-xs text-(--shell-ink-soft)`.
2. **Kartu KPI Individual (`data-slot="kpi-card"` pada `/dashboard` & REF-2):**
   - `rounded-[22px] border border-(--shell-line) bg-(--shell-sheet) p-4 text-(--shell-ink)`
   - Baris atas: ikon dalam lingkaran `size-8 rounded-full border border-(--shell-line) text-(--shell-ink-icon)` di kiri + *pill badge* status semantik (`rounded-full px-2.5 h-5 text-xs font-medium`) atau tombol panah bulat `size-6 rounded-full bg-(--shell-ink) text-white` di kanan.
   - Judul `text-xs font-medium`, angka `text-2xl leading-none font-medium tabular-nums` + satuan redup di sebelahnya, serta mini-visual (*sparkline* / *segmented bar* / *vertical pill bars*) di kanan bawah.
3. **Bilah Kaca Melayang Atas & Bawah (`GlassBar` pada `/map` REF-1):**
   - Di atas kanvas tabel/panel: `rounded-[18px] bg-(--shell-tint)` atau `bg-white/85 backdrop-blur-sm border border-(--shell-line)/70 px-3 py-2 text-(--shell-ink)`.
   - Kontrol *segmented pill*: trek `h-9 rounded-full bg-(--shell-pill) p-0.5`, item aktif `h-8 rounded-full bg-white px-2.5 text-xs font-medium text-(--shell-ink) shadow-2xs`.
   - Badge semantik lembut:
     - **Sehat / Tuntas (Teal):** `bg-teal-100 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300` (dot `bg-teal-400`)
     - **Menunggu / Perhatian (Amber):** `bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300` (dot `bg-amber-400`)
     - **Anomali / Ditolak / Minus (Rose):** `bg-rose-100 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300` (dot `bg-rose-400`)
     - **Netral (Mauve/Slate):** `bg-(--shell-pill) text-(--shell-ink-soft)` (dot `bg-(--shell-dot)`)
4. **Empty State (Pola Beacon `/robots`):**
   - Ilustrasi komposisi kartu mikro melayang lembut (`rounded-[16px] bg-(--shell-sheet) ring-1 ring-(--shell-line)` + gelembung aksen `bg-(--shell-pill)` + titik-titik dekoratif halus) dengan teks judul `text-sm font-medium text-(--shell-ink)` dan deskripsi `text-xs text-balance text-(--shell-ink-soft)`.

---

## 7. Pemetaan Presisi ke 3 Halaman Proyek PDAM Tirtawening

Agar **100% sejajar secara visual dengan `robot-fleet.reui.io/robots`** sekaligus mematuhi seluruh aturan di `docs/Roambak.md` (tanpa mengubah satu pun teks Bahasa Indonesia, kolom, filter, *state*, maupun *API*):

1. **Shell Navigasi (`FloatingAppShell` + `IconRail`):**
   - Latar 6-blob *radial gradient* identik (`opacity-[0.23] dark:opacity-15`) + token `--shell-*`.
   - `IconRail` dipisah tegas menjadi **3 kapsul kaca `--shell-rim`** dengan `justify-between`:
     - **Kapsul Atas:** Workspace Switcher + Cari Menu (`F` / `Ctrl+K`).
     - **Kapsul Tengah (Vertically Centered):** Deretan ikon grup navigasi dengan indikator aktif kaca `bg-white/50 shadow-(--shell-rim)` dan Flyout Panel berbingkai ganda.
     - **Kapsul Bawah (Footer Terpisah):** Tombol Keluar (`LogOut`) + Avatar Pengguna (`UserMenu`).
2. **Halaman 1 & 3 (`Verifikasi Petugas` & `Verifikasi Mandiri`):**
   - `TabCard` ditempatkan **langsung sebagai elemen teratas kolom utama** (tab SVG melengkung `"Laporan masuk"` / `"Belum dibaca"` pada Verifikasi Petugas, dan `"Laporan Mandiri"` pada Verifikasi Mandiri) sehingga tepi atas badan kartunya (`lg:top-11`) **sejajar lurus sempurna** dengan tepi atas `FloatingPanel` `"Detail laporan"` (`xl:pt-11`) di sisi kanan!
   - Baris kartu KPI (`RingkasanVerifikasi`: *Total Laporan*, *Menunggu*, *Terverifikasi*, *Progres Selesai*) diletakkan tepat di bagian paling atas di dalam lembar utama (di atas bilah toolbar & tabel, tetap `shrink-0` sehingga tidak pernah terdorong keluar layar oleh *scroll* tabel panjang, dan tetap dapat dilipat/dibuka seperti semula).
   - Bilah atas (`GlassBar` *tinted/glass*) memuat header kompak `KepalaPanelVerifikasi` + pencarian bulat + filter pill (`Periode`, `Minus (< 0)`, `Perlu Koreksi`, `Add filter`, `KontrolTampilanTabel`).
   - Kanvas `CanvasTabelVerifikasi` dibingkai `rounded-[18px] border border-(--shell-line)` tanpa garis vertikal berat, menyatu bersih dengan *Bilah Bawah* (`100 / 22.539`, `sisa ... belum V3`, pemilih `100 baris`).
   - Panel kanan `FloatingPanel` memakai bingkai ganda `p-1` + header `rounded-[18px] bg-(--shell-tint)`, kartu `InfoPelanggan` & `HistoriPemakaian` berbingkai lembut, serta *segmented pill* `Stand meter / Segel / Rumah` bergaya `bg-(--shell-pill)` dengan tab aktif putih `bg-white shadow-2xs`.
3. **Halaman 2 (`Monitoring Baca` — `/cater`):**
   - `TabCard` satu tab `"Monitoring Baca"` ber-SVG kurva mulus mengisi lebar penuh (tanpa panel kanan).
   - Di dalam lembar utama: bilah kontrol atas (`CaterMonitoringHeader`) berbingkai `rounded-[18px] bg-(--shell-tint)`, diikuti baris 4 kartu KPI (`RingkasanCater` dengan *pill badge* lembut & tombol panah bundar REUI), widget utama `RiwayatPembacaan` berbingkai ganda `p-1` (header `rounded-[18px] bg-(--shell-tint)` + strip 4 sub-statistik berpembatas garis putus-putus `border-dashed`), dua kartu analisis bawah (`BebanRute` & `PembacaanDitinjau`) berbingkai ganda `p-1`, dan *footer bar* ringkasan operasional.
