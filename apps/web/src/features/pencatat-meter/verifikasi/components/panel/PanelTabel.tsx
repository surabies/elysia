"use client";

// features/dashboard/verifikasi/components/panelTabel.tsx — perekat layar
// verifikasi: saringan, dua tab sumber (laporan / belum dibaca), tabel
// berwarna, pemilihan, dan aksi massal.
//
// PEMILIHAN DIPEGANG DI SINI, bukan di tabel: aksi massal, ekspor, dan
// pintasan papan ketik semuanya membicarakan himpunan yang sama.
//
// Tombol tampilan (lipat ringkasan, kerapatan) kini di toolbar, sebaris dengan
// pilihan jumlah baris. Baris tab hanya memuat tab, ringkasan sebaris, dan sisa kerja.

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";
import {
  Task01Icon,
  ViewOffIcon,
} from "@/components/icons/ikon-lucide";
import { HugeiconsIcon } from "@/components/icons/IconRenderer";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  TEMA_TAB_AKTIF,
  TEMA_TAB_TIDAK_AKTIF,
} from "../../lib/tema-verifikasi";
import {
  ambilList,
  kirimJson,
  ApiError,
} from "@/lib/api-dashboard";
import {
  ToolbarVerifikasi,
  FILTER_AWAL,
  type FilterVerifikasi,
} from "../BilahVerifikasi";
import {
  KontrolKolomVerifikasi,
  TabelVerifikasi,
  type HasilKoreksiInline,
} from "../TabelVerifikasi";
import { CanvasTabelVerifikasi } from "../canvas/CanvasTabelVerifikasi";
import { tentukanHasilPembacaan } from "../../lib/hasil-pembacaan";
import type { BarisVerifikasi, Kerapatan } from "../../types";
import { usePreferensiKolom } from "../../hooks/use-preferensi-kolom";
import { AksiMassal, type Ring } from "../AksiMassal";
import { usePeriodeKerja } from "@/hooks/use-periode-kerja";
import { formatPeriode } from "@/features/public";
import { KotakCari } from "@/components/shared/KotakCari";
import { RingkasanSebaris } from "../RingkasanVerifikasi";
import type { StatsVerifikasi } from "../../types";
import type { PenugasanFilter } from "../../lib/penyaringan-relasi";

/// Batch lebih kecil membuat indikator progres tetap responsif saat proses panjang.
const BATCH_VERIF = 100;

interface HasilMassal {
  diproses: number;
  berhasil: number;
  dilewati: number;
  gagal: number;
  masalah: { nomorLangganan: string; pesan?: string }[];
}

export function PanelTabel({
  periodes,
  pencatats,
  rutes,
  penugasanRute,
  opsiPencarian,
  ambangAnomali,
  bolehRing,
  idTerpilih,
  onKlikBaris,
  onKlikKanan,
  refreshKey,
  onBerubah,
  onPeriodeBerubah,
  sisaKerja,
  onTabBerubah,
  onRowsLoaded,
  anomali,
  ringkasanTerbuka,
  onRingkasan,
  stats,
  bolehEdit,
  bolehEditTagihan,
  onDetailBerubah,
}: {
  periodes: number[];
  pencatats: { id: string; namaLapangan: string }[];
  rutes: { id: string; kode: string }[];
  penugasanRute: PenugasanFilter[];
  opsiPencarian?: any;
  ambangAnomali: number;
  bolehRing: (r: Ring) => boolean;
  idTerpilih: string | null;
  onKlikBaris: (row: BarisVerifikasi) => void;
  onKlikKanan: (row: BarisVerifikasi, posisi: { x: number; y: number }) => void;
  refreshKey: number;
  onBerubah: () => void;
  /// Diberi tahu setiap kali periode yang dipilih berubah, supaya kartu
  /// ringkasan di induk memakai periode yang SAMA dengan tabel.
  onPeriodeBerubah: (periode: number | null) => void;
  /// Jumlah laporan periode ini yang belum lolos V3.
  sisaKerja: number | null;
  /// Tab aktif diteruskan ke induk supaya panel detail tahu baris apa yang dipilih.
  onTabBerubah?: (tab: "laporan" | "belum") => void;
  onRowsLoaded: (hasRows: boolean) => void;
  anomali?: number;
  /// Kartu ringkasan dilipat/dibuka dari kelompok tombol di toolbar.
  ringkasanTerbuka: boolean;
  onRingkasan: (buka: boolean) => void;
  stats: StatsVerifikasi | null;
  bolehEdit?: (row: BarisVerifikasi) => boolean;
  bolehEditTagihan?: (row: BarisVerifikasi) => boolean;
  /** Menyegarkan panel detail & statistik tanpa me-reload seluruh tabel. */
  onDetailBerubah?: () => void;
}) {
  const [tab, setTab] = React.useState<"laporan" | "belum">("laporan");
  const searchParams = useSearchParams();
  const urlQuery = searchParams?.get("nolg") || searchParams?.get("q") || "";
  const preferensiKolom = usePreferensiKolom();
  const [filter, setFilter] = React.useState<FilterVerifikasi>(() => ({
    ...FILTER_AWAL,
    q: urlQuery,
  }));
  const [cari, setCari] = React.useState(filter.q);
  const [filterQTerakhir, setFilterQTerakhir] = React.useState(filter.q);
  if (filter.q !== filterQTerakhir) {
    setFilterQTerakhir(filter.q);
    setCari(filter.q);
  }
  const [urlQueryTerakhir, setUrlQueryTerakhir] = React.useState(urlQuery);
  if (urlQuery !== urlQueryTerakhir) {
    setUrlQueryTerakhir(urlQuery);
    if (urlQuery && urlQuery !== filter.q) {
      setFilter((current) => ({ ...current, q: urlQuery }));
    }
  }

  React.useEffect(() => {
    const t = setTimeout(() => {
      if (cari !== filter.q) setFilter((f) => ({ ...f, q: cari }));
    }, 300);
    return () => clearTimeout(t);
  }, [cari, filter.q]);

  const [rows, setRows] = React.useState<BarisVerifikasi[]>([]);
  const [total, setTotal] = React.useState(0);
  const [memuat, setMemuat] = React.useState(true);
  const sedangMemuatRef = React.useRef(false);
  const [terpilih, setTerpilih] = React.useState<Set<string>>(new Set());
  const [sedangJalan, setSedangJalan] = React.useState(false);
  const [kemajuan, setKemajuan] = React.useState<{
    selesai: number;
    total: number;
  } | null>(null);
  const jangkarRef = React.useRef<number | null>(null);
  const [targetPortal, setTargetPortal] = React.useState<HTMLElement | null>(null);

  React.useEffect(() => {
    const el = document.getElementById("verifikasi-navbar-controls");
    if (el) {
      React.startTransition(() => setTargetPortal(el));
    }
  }, []);

  /// Daftar periode untuk dropdown diambil dari PERIODE KERJA, bukan dari
  /// "periode yang punya laporan": tepat setelah buka bulan baru, daftar kerja
  /// sudah terbit tapi belum ada satu pun laporan, dan bulan itu tidak akan
  /// muncul di dropdown kalau sumbernya laporan.
  const { periodeKerja, daftar: daftarPeriode, siap: periodeSiap } = usePeriodeKerja();
  const periodePilihan =
    daftarPeriode.length > 0 ? daftarPeriode.map((d) => d.periode) : periodes;
  /// Penyesuaian saat render, BUKAN useEffect — pola resmi React untuk
  /// "menyetel state ketika nilai dari luar berubah". Dengan useEffect, render
  /// pertama sempat mengambil data untuk SELURUH periode.
  const [periodeKerjaTerpakai, setPeriodeKerjaTerpakai] = React.useState<
    number | null
  >(null);
  if (periodeKerja !== null && periodeKerja !== periodeKerjaTerpakai) {
    setPeriodeKerjaTerpakai(periodeKerja);
    // `=== null` dipertahankan: periode pilihan operator tidak boleh direbut.
    if (filter.periode === null)
      setFilter((f) => ({ ...f, periode: periodeKerja }));
  }

  React.useEffect(() => {
    onPeriodeBerubah(filter.periode);
  }, [filter.periode, onPeriodeBerubah]);

  React.useEffect(() => {
    // Tahan fetch awal dengan periode: null saat periodeKerja masih dimuat agar tidak mengambil seluruh database
    if (!periodeSiap && filter.periode === null) return;
    let batal = false;
    // Penanda "memuat" harus dinyalakan tepat sebelum permintaan berangkat.
    sedangMemuatRef.current = true;
    React.startTransition(() => setMemuat(true));
    const params: Record<string, string | number | undefined> = {
      pageSize: filter.pageSize,
      periode: filter.periode ?? undefined,
      pencatatId: filter.pencatatId || undefined,
      // Berlaku di KEDUA tab: /laporan-harian lewat relasi pelanggan,
      // /belum-dibaca lewat kolom ruteId DaftarCatat.
      ruteId: filter.ruteId || undefined,
      q: filter.q || undefined,
    };
    if (tab === "laporan") {
      // Muatan ringkas: tabel cuma butuh kolom tampil, bukan 50 field + 7 relasi.
      params.ringkas = "true";
      params.statusVerif = filter.statusVerif || undefined;
      params.tanggalDari = filter.tanggalDari || undefined;
      params.tanggalSampai = filter.tanggalSampai || undefined;
      params.hanyaAnomali =
        filter.hanyaAnomali === "ANOMALI" ||
        filter.hanyaAnomali === true ||
        filter.hanyaAnomali === "true"
          ? "true"
          : filter.hanyaAnomali === "NORMAL" || filter.hanyaAnomali === "false"
            ? "false"
            : undefined;
      params.filterPemakaian = filter.filterPemakaian || undefined;
      params.kondisi = filter.kondisi || undefined;
      params.jenisInput = filter.jenisInput || undefined;
    }
    const jalur =
      tab === "laporan" ? "/laporan-harian" : "/laporan-harian/belum-dibaca";

    ambilList<BarisVerifikasi>(jalur, params)
      .then(({ rows: r, total: t }) => {
        if (batal) return;
        setRows(r);
        setTotal(t);
        setTerpilih((prev) => {
          if (prev.size === 0) return prev;
          const next = new Set<string>();
          for (const id of prev) {
            if (r.some((row) => row.id === id)) next.add(id);
          }
          return next;
        });
        if (tab === "laporan") onRowsLoaded(r.length > 0);
      })
      .catch((e) => {
        if (!batal) {
          const pesan = e instanceof ApiError ? (e as any).pesan ?? e.message : "Gagal memuat data.";
          const pesanRamah = pesan.includes("Failed query")
            ? "Data pembacaan meter untuk periode/tanggal ini tidak ditemukan."
            : pesan;
          toast.error(pesanRamah);
          setRows([]);
          setTotal(0);
          if (tab === "laporan") onRowsLoaded(false);
        }
      })
      .finally(() => {
        if (!batal) {
          sedangMemuatRef.current = false;
          setMemuat(false);
        }
      });
    return () => {
      batal = true;
    };
  }, [tab, filter, refreshKey, onRowsLoaded, periodeSiap]);

  React.useEffect(() => {
    if (tab !== "laporan" || sedangMemuatRef.current || rows.length === 0)
      return;
    if (!rows.some((row) => row.id === idTerpilih)) onKlikBaris(rows[0]);
  }, [tab, rows, idTerpilih, onKlikBaris]);

  const toggle = React.useCallback((id: string, rentang: boolean, indeks: number) => {
    setTerpilih((lama) => {
      const baru = new Set(lama);
      if (rentang && jangkarRef.current !== null) {
        const [a, b] = [jangkarRef.current, indeks].sort((x, y) => x - y) as [
          number,
          number,
        ];
        for (let i = a; i <= b; i++) {
          const r = rows[i];
          if (r) baru.add(r.id);
        }
        return baru;
      }
      if (baru.has(id)) baru.delete(id);
      else baru.add(id);
      jangkarRef.current = indeks;
      return baru;
    });
  }, [rows]);

  // Papan ketik: Ctrl+A pilih semua, panah pindah baris aktif, Space menandai.
  // Navigasi panah inilah yang membuat 22 ribu baris bisa dikerjakan tanpa
  // menyentuh tetikus; panel detail mengikuti baris aktif.
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setTerpilih(new Set(rows.map((r) => r.id)));
        return;
      }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== " ") return;
      if (rows.length === 0) return;
      e.preventDefault();

      const kini = rows.findIndex((r) => r.id === idTerpilih);
      if (e.key === " ") {
        const baris = rows[kini < 0 ? 0 : kini];
        if (baris) toggle(baris.id, false, kini < 0 ? 0 : kini);
        return;
      }
      const arah = e.key === "ArrowDown" ? 1 : -1;
      const berikut =
        kini < 0 ? 0 : Math.min(rows.length - 1, Math.max(0, kini + arah));
      const baris = rows[berikut];
      if (baris) onKlikBaris(baris);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rows, idTerpilih, onKlikBaris, toggle]);

  async function jalankanMassal(ring: Ring, sertakanAnomali: boolean) {
    const ids = [...terpilih];
    setSedangJalan(true);
    setKemajuan({ selesai: 0, total: ids.length });
    const gabung: HasilMassal = {
      diproses: 0,
      berhasil: 0,
      dilewati: 0,
      gagal: 0,
      masalah: [],
    };
    let sudahMemintaBatch = false;
    try {
      for (let i = 0; i < ids.length; i += BATCH_VERIF) {
        const potong = ids.slice(i, i + BATCH_VERIF);
        sudahMemintaBatch = true;
        const h = await kirimJson<HasilMassal>(
          "/laporan-harian/verif-massal",
          "POST",
          {
            ring,
            ids: potong,
            sertakanAnomali,
          },
        );
        gabung.diproses += h.diproses;
        gabung.berhasil += h.berhasil;
        gabung.dilewati += h.dilewati;
        gabung.gagal += h.gagal;
        gabung.masalah.push(...h.masalah.slice(0, 20));
        setKemajuan({
          selesai: Math.min(i + BATCH_VERIF, ids.length),
          total: ids.length,
        });
      }
      const ringkasan = [
        `${gabung.berhasil.toLocaleString("id-ID")} berhasil`,
        gabung.dilewati > 0
          ? `${gabung.dilewati.toLocaleString("id-ID")} dilewati`
          : null,
        gabung.gagal > 0
          ? `${gabung.gagal.toLocaleString("id-ID")} gagal`
          : null,
        gabung.masalah.length > 0
          ? `Contoh: ${gabung.masalah
              .slice(0, 3)
              .map((m) => `${m.nomorLangganan} — ${m.pesan}`)
              .join(" · ")}`
          : null,
      ]
        .filter(Boolean)
        .join(" · ");
      if (gabung.gagal > 0) toast.warning("Verifikasi massal selesai", { description: ringkasan });
      else toast.success("Verifikasi massal selesai", { description: ringkasan });
      setTerpilih(new Set());
      onBerubah();
    } catch (e) {
      if (sudahMemintaBatch) {
        setTerpilih(new Set());
        onBerubah();
      }
      const pesan = e instanceof ApiError ? e.message : "Verifikasi massal gagal.";
      if (gabung.berhasil > 0) {
        toast.warning("Verifikasi massal terhenti", {
          description: `${gabung.berhasil.toLocaleString("id-ID")} baris dikonfirmasi berhasil. Batch terakhir mungkin juga sudah menyimpan perubahan; daftar disegarkan. ${pesan}`,
        });
      } else {
        toast.error(pesan);
      }
    } finally {
      setSedangJalan(false);
      setKemajuan(null);
    }
  }

  /// Ekspor baris terpilih ke CSV — dibuat di peramban, datanya sudah ada di layar.
  /// Urutan kolom CSV mengikuti urutan kolom tabel.
  function ekspor() {
    const pilih = rows.filter((r) => terpilih.has(r.id));
    const kolom = [
      "Ring",
      "Status",
      "No. Pel",
      "Nama",
      "Alamat",
      "Rute",
      "Ket Catat",
      "ST Awal",
      "ST Akhir",
      "ST Revisi",
      "ST Resmi",
      "Pakai (m3)",
      "Lalu (m3)",
      "Dev %",
      "Tagihan (m3)",
      "Petugas",
      "Tgl Catat",
    ];
    const isi = pilih.map((r) => [
      r.verif3At ? "V3" : r.verif2At ? "V2" : r.verif1At ? "V1" : "—",
      r.verif3At || r.isVerified
        ? "Disetujui"
        : r.verifiedAt
          ? "Perlu Review"
          : "Pending",
      r.nomorLangganan ?? r.pelanggan?.nomorLangganan ?? "",
      r.pelanggan?.nama ?? r.namaPelanggan ?? "",
      r.pelanggan?.alamat ?? r.alamatPelanggan ?? "",
      r.pelanggan?.rute?.kode ?? "",
      r.kondisi ?? "",
      r.standAwalRevisi ?? r.standAwal ?? "",
      r.standAkhir ?? "",
      r.standAwalRevisi ?? "",
      r.pembacaan?.standAkhir ?? "",
      r.pemakaian ?? "",
      r.pemakaianLalu ?? "",
      r.persentase ?? "",
      r.verif3At != null || r.pembacaan != null
        ? (r.pemakaianTagihVerif ?? r.pembacaan?.pemakaianM3 ?? "")
        : "",
      r.pencatat?.namaLapangan ?? "",
      r.tanggalCatat
        ? new Date(r.tanggalCatat).toLocaleString("id-ID", {
            timeZone: "Asia/Jakarta",
          })
        : "",
    ]);
    const csv = [kolom, ...isi]
      .map((baris) =>
        baris.map((s) => `"${String(s).replace(/"/g, '""')}"`).join(";"),
      )
      .join("\n");
    // BOM: tanpa ini Excel Indonesia membaca UTF-8 sebagai ANSI.
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `verifikasi-${filter.periode ?? "semua"}-${pilih.length}baris.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // Periode yang daftar kerjanya sudah terbit tapi belum ada setoran: tanpa
  // pesan ini tabel kosong terbaca seperti aplikasi berhenti.
  const tanpaSaringan =
    filter.q === "" &&
    (filter.statusVerif === "" || filter.statusVerif === "SUBMITTED") &&
    filter.jenisInput === "" &&
    filter.pencatatId === "" &&
    filter.ruteId === "" &&
    filter.tanggalDari === "" &&
    filter.tanggalSampai === "" &&
    !filter.hanyaAnomali;
  const pesanKosong =
    tab === "laporan" && tanpaSaringan ? (
      filter.periode !== null ? (
        <>
          Belum ada setoran pencatatan untuk {formatPeriode(filter.periode)}.
          Daftar kerjanya sudah terbit — lihat tab <strong>Belum dibaca</strong>,
          atau unggah setoran petugas lewat{" "}
          <strong>Impor Data → Berkas sumber</strong>.
        </>
      ) : (
        <>
          Belum ada setoran laporan yang masuk ke database.
          Silakan pilih periode atau unggah setoran petugas lewat{" "}
          <strong>Impor Data → Berkas sumber</strong>.
        </>
      )
    ) : undefined;

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      <div className="flex shrink-0 items-center gap-2">
        {/* 1. Kotak Cari Cepat */}
        <KotakCari
          nilai={cari}
          onUbah={setCari}
          placeholder="Cari no. langganan / nama..."
          className="w-48 sm:w-60 h-8 text-xs shrink-0"
        />

        {/* 2 & 3. Tab Laporan Masuk & Belum Dibaca */}
        {(
          [
            ["laporan", "Laporan masuk", Task01Icon],
            ["belum", "Belum dibaca", ViewOffIcon],
          ] as const
        ).map(([id, label, Ikon]) => {
          const aktif = tab === id;
          return (
            <Button
              key={id}
              size="default"
              variant="ghost"
              className={cn(
                "transition-all",
                aktif ? TEMA_TAB_AKTIF : TEMA_TAB_TIDAK_AKTIF,
              )}
              onClick={() => {
                setTab(id);
                setTerpilih(new Set());
                onTabBerubah?.(id);
              }}
            >
              <HugeiconsIcon
                icon={Ikon}
                strokeWidth={2}
                className="size-3.5"
                aria-hidden
              />{" "}
              {label}
            </Button>
          );
        })}
        {tab === "belum" && (
          <span className="ml-2 text-label-12 text-muted-foreground">
            Sambungan di daftar catat yang belum ada setorannya — bahan menagih
            pekerjaan ke petugas.
          </span>
        )}

        <div className="ml-auto flex items-center gap-3">
          {/* Terlipat = angka ringkasan pindah ke sini, tidak hilang. */}
          {!ringkasanTerbuka && <RingkasanSebaris stats={stats} />}
          {/* Sisa pekerjaan selalu terlihat. */}
          {tab === "laporan" && sisaKerja !== null && (
            <span className="text-label-12 text-muted-foreground tabular-nums">
              sisa{" "}
              <strong className="text-foreground">
                {sisaKerja.toLocaleString("id-ID")}
              </strong>{" "}
              belum V3
            </span>
          )}
        </div>
      </div>

      {(() => {
        const toolbarContent = (
          <ToolbarVerifikasi
            filter={filter}
            onGanti={setFilter}
            periodes={periodePilihan}
            pencatats={pencatats}
            rutes={rutes}
            penugasanRute={penugasanRute}
            jumlahTampil={rows.length}
            jumlahTotal={total}
            memuat={memuat}
            modeBelumDibaca={tab === "belum"}
            anomali={anomali ?? 0}
            ambang={ambangAnomali}
            kontrolTampilan={{
              ringkasanTerbuka,
              onRingkasan,
              preferensiKolom: {
                preferensi: preferensiKolom.preferensiKolom,
                onVisibilitas: preferensiKolom.ubahVisibilitasKolom,
                onPindah: preferensiKolom.pindahKolom,
                onReset: preferensiKolom.resetKolom,
              },
            }}
          />
        );

        if (targetPortal) {
          return createPortal(toolbarContent, targetPortal);
        }

        return <div className="shrink-0">{toolbarContent}</div>;
      })()}

      <div className="min-h-0 flex-1">
        <CanvasTabelVerifikasi
          rows={rows}
          terpilih={terpilih}
          onToggle={toggle}
          onToggleSemua={(pilih) =>
            setTerpilih(pilih ? new Set(rows.map((r) => r.id)) : new Set())
          }
          idTerpilih={idTerpilih}
          onKlikBaris={onKlikBaris}
          onKlikKanan={(row, posisi) => {
            if (tab === "laporan") onKlikKanan(row, posisi);
          }}
          ambangAnomali={ambangAnomali}
          modeBelumDibaca={tab === "belum"}
          memuat={memuat}
          pesanKosong={pesanKosong}
          preferensiKolom={preferensiKolom.preferensiKolom}
          onLebarKolom={preferensiKolom.ubahLebarKolom}
          onPindahKolom={preferensiKolom.pindahKolom}
          onUbahVisibilitasKolom={preferensiKolom.ubahVisibilitasKolom}
          onResetKolom={preferensiKolom.resetKolom}
          bolehEdit={bolehEdit}
          bolehEditTagihan={bolehEditTagihan}
          onSimpanKoreksi={async (row, hasil) => {
            const snapshotLama = row;
            setRows((lama) =>
              lama.map((item) => {
                if (item.id !== row.id) return item;
                const nextRow: BarisVerifikasi = {
                  ...item,
                  standAwalRevisi: hasil.standAwalRevisi,
                  standAkhirRevisi: hasil.standAkhirRevisi,
                  ...(hasil.pemakaianRevisi !== undefined
                    ? { pemakaianRevisi: hasil.pemakaianRevisi }
                    : {}),
                  kondisiRevisi: hasil.kondisiRevisi,
                  standAngkatLama: hasil.standAngkatLama,
                  standMeterBaru: hasil.standMeterBaru,
                  ...(hasil.standPasang !== undefined
                    ? { standPasang: hasil.standPasang }
                    : {}),
                  ...(hasil.noMeterBaru !== undefined
                    ? { noMeterBaru: hasil.noMeterBaru }
                    : {}),
                  ...(hasil.mbTanpaStandAngkat !== undefined
                    ? { mbTanpaStandAngkat: hasil.mbTanpaStandAngkat }
                    : {}),
                  ...(hasil.digitRollover !== undefined
                    ? { digitRollover: hasil.digitRollover }
                    : {}),
                  ...(hasil.pemakaianTagihVerif !== undefined
                    ? { pemakaianTagihVerif: hasil.pemakaianTagihVerif }
                    : {}),
                  butuhKonfirmasiGuard: false,
                  kodeBlokirGuard: null,
                  pesanBlokirGuard: null,
                  isCorrected:
                    hasil.standAwalRevisi != null ||
                    hasil.standAkhirRevisi != null ||
                    hasil.pemakaianRevisi != null ||
                    hasil.kondisiRevisi != null ||
                    hasil.standAngkatLama != null ||
                    hasil.standMeterBaru != null ||
                    Boolean(hasil.mbTanpaStandAngkat) ||
                    hasil.digitRollover != null ||
                    hasil.pemakaianTagihVerif != null,
                };
                const { pemakaian } = tentukanHasilPembacaan(nextRow);
                const lalu = nextRow.pemakaianLalu;
                const persentase =
                  pemakaian != null && lalu != null && lalu > 0
                    ? Math.round(((pemakaian - lalu) / lalu) * 100)
                    : (nextRow.persentase ?? null);
                return {
                  ...nextRow,
                  pemakaian,
                  persentase,
                };
              }),
            );

            try {
              const res = await kirimJson<{
                id: string;
                laporan?: BarisVerifikasi | null;
              }>(`/laporan-harian/${row.id}/koreksi`, "PATCH", hasil);
              if (res?.laporan) {
                setRows((lama) =>
                  lama.map((item) =>
                    item.id === row.id ? res.laporan! : item,
                  ),
                );
                if (idTerpilih === row.id) {
                  onKlikBaris(res.laporan);
                }
              }
              toast.success("Koreksi berhasil disimpan.");
              onDetailBerubah?.();
            } catch (err) {
              setRows((lama) =>
                lama.map((item) => (item.id === row.id ? snapshotLama : item)),
              );
              toast.error(
                err instanceof ApiError
                  ? err.message
                  : "Gagal menyimpan koreksi ke server.",
              );
            }
          }}
        />
      </div>

      {tab === "laporan" && (terpilih.size > 0 || sedangJalan) && (
        <div className="shrink-0">
          <AksiMassal
            jumlah={terpilih.size}
            bolehRing={bolehRing}
            onJalankan={(r, a) => void jalankanMassal(r, a)}
            onBersihkan={() => setTerpilih(new Set())}
            onEkspor={ekspor}
            sedangJalan={sedangJalan}
            kemajuan={kemajuan}
          />
        </div>
      )}
    </div>
  );
}
