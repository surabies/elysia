"use client";

// features/dashboard/verifikasi/components/panelTabelMandiri.tsx — tabel
// laporan mandiri dengan kemampuan yang sama seperti halaman Petugas:
// kotak centang (Shift+klik rentang, Ctrl+A), pilihan jumlah baris, saringan,
// dan ekspor CSV untuk baris terpilih.
//
// Memakai TabelVerifikasi yang sama dengan Petugas (modeRing="tunggal").
// Baris API dipetakan ke BarisVerifikasi agar laporan terverifikasi tampil
// berbeda dari V3 resmi pada tabel bersama.
// Tombol tampilan ada di toolbar, sebaris dengan pilihan jumlah baris.
import * as React from "react";
import { createPortal } from "react-dom";
import {
  CalendarDaysIcon,
  Cancel01Icon,
  Download01Icon,
  Task01Icon,
} from "@/components/icons/ikon-lucide";
import { HugeiconsIcon } from "@/components/icons/IconRenderer";
import { Search, TrendingDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatPeriode } from "@/features/public";
import {
  ambilList,
  kirimJson,
  ApiError,
} from "@/lib/api-dashboard";
import { PILIHAN_UKURAN } from "../toolbar/ToolbarVerifikasi";
import { CanvasTabelVerifikasi } from "../canvas/CanvasTabelVerifikasi";
import { cn } from "@/lib/utils";
import type { BarisVerifikasi } from "../../types";
import { usePreferensiKolom } from "../../hooks/use-preferensi-kolom";
import { KontrolTampilanTabel } from "../toolbar/KontrolTampilanTabel";
import { RingkasanSebaris } from "../RingkasanVerifikasi";
import type { StatsVerifikasi } from "../../types";
import { toast } from "sonner";
import { Filters } from "@/components/reui/filters/filters";
import type { FilterQuery } from "@/components/reui/filters/filters-types";
import {
  buatSkemaFilterMandiri,
  filterMandiriToQuery,
  queryToFilterMandiri,
} from "../toolbar/skema-filter";
import { GlassBar, TabCard } from "@/components/layout/reui-shell";

export type StatusMandiri =
  | "MENUNGGU"
  | "DIVERIFIKASI"
  | "DITOLAK"
  | "DIGUNAKAN";

export type BarisMandiriTabel = BarisVerifikasi & {
  status: StatusMandiri;
  namaPelapor?: string | null;
  nomorPelapor?: string | null;
  verifiedByRole?: string | null;
  sudahTahapPetugas?: boolean;
  sudahDitagih?: boolean;
  sumberLaporan?: string | null;
};

/// Bentuk baris mentah /laporan-mandiri yang dibaca tabel.
interface BarisApi {
  id: string;
  nomorLangganan?: string;
  standAwal?: number | null;
  standDilaporkan?: number;
  pemakaianLalu?: number | null;
  kondisi?: string | null;
  tanggalCatat?: string | null;
  createdAt?: string;
  verifiedAt?: string | null;
  pembacaanId?: string | null;
  namaPelapor?: string | null;
  nomorPelapor?: string | null;
  verifiedByRole?: string | null;
  sudahTahapPetugas?: boolean;
  sudahDitagih?: boolean;
  status: StatusMandiri;
  pelanggan?: BarisVerifikasi["pelanggan"];
  pembacaan?: {
    standLalu?: number;
    standAkhir: number;
    pemakaianRiil?: number | null;
    pemakaianM3: number;
    pemakaianLalu?: number | null;
    kondisi?: string;
  } | null;
}

function petaBaris(r: BarisApi): BarisMandiriTabel {
  const terverifikasi = r.status === "DIVERIFIKASI" || r.status === "DIGUNAKAN";
  const resmi =
    terverifikasi &&
    (r.status === "DIGUNAKAN" || r.pembacaanId != null || r.sudahDitagih);
  const standAwal = r.standAwal ?? r.pembacaan?.standLalu ?? null;
  const pemakaian =
    standAwal != null && r.standDilaporkan != null
      ? r.standDilaporkan - standAwal
      : (r.pembacaan?.pemakaianRiil ?? null);
  return {
    id: r.id,
    status: r.status,
    nomorLangganan: r.nomorLangganan,
    standAwal,
    standAkhir: r.standDilaporkan ?? null,
    pemakaian,
    pembacaan:
      resmi && r.pembacaan
        ? {
            standLalu: r.pembacaan.standLalu,
            standAkhir: r.pembacaan.standAkhir,
            pemakaianRiil: r.pembacaan.pemakaianRiil,
            pemakaianM3: r.pembacaan.pemakaianM3,
            pemakaianLalu: r.pembacaan.pemakaianLalu,
          }
        : null,
    pemakaianLalu: r.pemakaianLalu ?? r.pembacaan?.pemakaianLalu ?? null,
    persentase: null,
    kondisi: r.kondisi ?? r.pembacaan?.kondisi ?? "STAND_KONSUMEN",
    jenisInput: "KONSUMEN",
    sumberLaporan: "KONSUMEN",
    tanggalCatat: r.tanggalCatat ?? r.createdAt ?? null,
    verif3At: resmi ? (r.verifiedAt ?? r.tanggalCatat ?? r.createdAt ?? "ok") : null,
    laporanMandiriTerverifikasi: terverifikasi && !resmi,
    verifiedAt:
      r.status === "DITOLAK" ? (r.verifiedAt ?? r.tanggalCatat ?? r.createdAt ?? "ok") : null,
    isVerified: terverifikasi,
    pencatat: { id: "konsumen", namaLapangan: "Konsumen" },
    pelanggan: r.pelanggan,
    namaPelapor: r.namaPelapor,
    nomorPelapor: r.nomorPelapor,
    verifiedByRole: r.verifiedByRole ?? null,
    sudahTahapPetugas: r.sudahTahapPetugas ?? false,
    sudahDitagih: r.sudahDitagih ?? false,
  };
}

const LABEL_STATUS: Record<StatusMandiri, string> = {
  MENUNGGU: "MENUNGGU",
  DIVERIFIKASI: "TERVERIFIKASI",
  DIGUNAKAN: "PEMBACAAN RESMI",
  DITOLAK: "DITOLAK",
};

interface FilterMandiri {
  q: string;
  status: string;
  filterPemakaian: string;
  pageSize: number;
}

export function PanelTabelMandiri({
  periodes,
  periode,
  onPeriode,
  refreshKey,
  idTerpilih,
  onKlikBaris,
  onKlikKanan,
  ringkasanTerbuka,
  onRingkasan,
  onRowsLoaded,
  stats,
  bisaAksi = true,
  onBerubah,
  headerSlot,
  kpiSlot,
}: {
  periodes: number[];
  /** undefined = periode awal belum ditentukan; tabel menunggu. */
  periode: number | null | undefined;
  onPeriode: (p: number | null) => void;
  refreshKey: number;
  idTerpilih: string | null;
  onKlikBaris: (row: BarisMandiriTabel) => void;
  onKlikKanan: (
    row: BarisMandiriTabel,
    posisi: { x: number; y: number },
  ) => void;
  ringkasanTerbuka: boolean;
  onRingkasan: (buka: boolean) => void;
  onRowsLoaded: (hasRows: boolean, error?: string) => void;
  stats: StatsVerifikasi | null;
  bisaAksi?: boolean;
  onBerubah?: () => void;
  headerSlot?: React.ReactNode;
  kpiSlot?: React.ReactNode;
}) {
  const [filter, setFilter] = React.useState<FilterMandiri>({
    q: "",
    status: "",
    filterPemakaian: "",
    pageSize: 100,
  });
  const [cari, setCari] = React.useState("");
  const preferensiKolom = usePreferensiKolom();
  const [rows, setRows] = React.useState<BarisMandiriTabel[]>([]);
  const [total, setTotal] = React.useState(0);
  const [memuat, setMemuat] = React.useState(true);
  const sedangMemuatRef = React.useRef(false);
  const [terpilih, setTerpilih] = React.useState<Set<string>>(new Set());
  const jangkarRef = React.useRef<number | null>(null);
  const [targetPortal, setTargetPortal] = React.useState<HTMLElement | null>(null);

  React.useEffect(() => {
    const el = document.getElementById("verifikasi-navbar-controls");
    if (el) setTargetPortal(el);
  }, []);

  // Pencarian ditunda 350 ms — mengetik nomor tidak boleh = satu permintaan per digit.
  React.useEffect(() => {
    const t = setTimeout(() => {
      setFilter((f) => (f.q === cari ? f : { ...f, q: cari }));
    }, 350);
    return () => clearTimeout(t);
  }, [cari]);

  React.useEffect(() => {
    if (periode === undefined) return;
    let batal = false;
    // Penanda "memuat" harus dinyalakan tepat sebelum permintaan berangkat.
    sedangMemuatRef.current = true;
    setMemuat(true);
    ambilList<BarisApi>("/laporan-mandiri", {
      pageSize: filter.pageSize,
      periode: periode ?? undefined,
      status: filter.status || undefined,
      filterPemakaian: filter.filterPemakaian || undefined,
      q: filter.q || undefined,
    })
      .then(({ rows: r, total: t }) => {
        if (batal) return;
        setRows(r.map(petaBaris));
        setTotal(t);
        setTerpilih(new Set());
        onRowsLoaded(r.length > 0);
      })
      .catch((e) => {
        if (!batal) {
          const pesan =
            e instanceof ApiError ? e.message : "Gagal memuat data.";
          toast.error(pesan);
          onRowsLoaded(false);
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
  }, [periode, filter, refreshKey, onRowsLoaded]);

  React.useEffect(() => {
    if (sedangMemuatRef.current || rows.length === 0) return;
    if (!rows.some((row) => row.id === idTerpilih)) onKlikBaris(rows[0]);
  }, [rows, idTerpilih, onKlikBaris]);

  // Papan ketik: Ctrl+A pilih semua, Esc batal pilih.
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setTerpilih(new Set(rows.map((r) => r.id)));
      } else if (e.key === "Escape") {
        setTerpilih((s) => (s.size > 0 ? new Set() : s));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rows]);

  function toggle(id: string, rentang: boolean, indeks: number) {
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
  }

  /// Ekspor baris terpilih ke CSV. Urutan kolom mengikuti urutan kolom tabel.
  function ekspor() {
    const pilih = rows.filter((r) => terpilih.has(r.id));
    const kolom = [
      "No. Pel",
      "Nama",
      "ST Awal",
      "ST Akhir",
      "Pakai (m3)",
      "Lalu (m3)",
      "ST Resmi",
      "Tagihan (m3)",
      "Rute",
      "Pelapor",
      "No. pelapor",
      "Tgl Lapor",
      "Alamat",
      "Status",
    ];
    const isi = pilih.map((r) => [
      r.nomorLangganan ?? "",
      r.pelanggan?.nama ?? "",
      r.standAwal ?? "",
      r.standAkhir ?? "",
      r.pemakaian ?? "",
      r.pemakaianLalu ?? "",
      r.pembacaan?.standAkhir ?? "",
      r.pembacaan?.pemakaianM3 ?? "",
      r.pelanggan?.rute?.kode ?? "",
      r.namaPelapor ?? "",
      r.nomorPelapor ?? "",
      r.tanggalCatat ? r.tanggalCatat.slice(0, 10) : "",
      r.pelanggan?.alamat ?? "",
      LABEL_STATUS[r.status],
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
    a.download = `verifikasi-mandiri-${periode ?? "semua"}-${pilih.length}baris.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const filterSchema = React.useMemo(() => buatSkemaFilterMandiri(), []);
  const [filterQuery, setFilterQuery] = React.useState<FilterQuery>(() =>
    filterMandiriToQuery(filter),
  );

  React.useEffect(() => {
    setFilterQuery(filterMandiriToQuery(filter));
  }, [filter.status, filter.filterPemakaian]);

  return (
    <TabCard
      tabs={[
        {
          id: "mandiri",
          label: "Laporan Mandiri",
          icon: (
            <HugeiconsIcon
              icon={Task01Icon}
              strokeWidth={2}
              className="size-3.5"
              aria-hidden
            />
          ),
        },
      ]}
      activeTab="mandiri"
      bodyClassName="gap-2.5 p-2.5 sm:p-3.5"
    >
      {/* BARIS KARTU KPI DI ATAS PANEL UTAMA (Shrink-0, Tidak Tergulung Tabel) */}
      {kpiSlot}

      {/* BINGKAI GANDA PANEL UTAMA (Double-Bezel p-1 ala robot-fleet.reui.io) */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-1 overflow-hidden rounded-[22px] border border-(--shell-line) bg-(--shell-sheet) p-1">
        {/* BILAH ATAS KOMPAK (Satu Baris Kapsul REUI 30px, Tanpa Header Judul) */}
        <GlassBar
          variant="top"
          className="shrink-0 min-h-10 items-center justify-between gap-1.5 px-2 py-1"
        >
          <div className="flex flex-wrap items-center justify-between w-full min-w-0 overflow-visible gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0 overflow-visible">
              {/* Kotak Cari Kapsul REUI Kompak */}
              <div
                role="search"
                className="relative flex h-[30px] w-48 sm:w-56 shrink-0 items-center rounded-full border border-(--shell-line) bg-(--shell-sheet) px-2.5 text-xs text-(--shell-ink) transition-colors focus-within:border-(--shell-ink)/35 focus-within:bg-white dark:focus-within:bg-white/10"
              >
                <Search
                  className="mr-1.5 size-3.5 shrink-0 text-(--shell-ink-icon)"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  name="cari-grid"
                  autoComplete="off"
                  aria-label="Cari"
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  placeholder="Cari no. langganan / nama..."
                  className="h-full min-w-0 flex-1 bg-transparent text-xs text-(--shell-ink) placeholder:text-(--shell-ink-soft) outline-none [&::-webkit-search-cancel-button]:hidden"
                />
                {cari && (
                  <button
                    type="button"
                    aria-label="Bersihkan pencarian"
                    onClick={() => setCari("")}
                    className="ml-1 inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-full bg-(--shell-pill) text-(--shell-ink-icon) transition-colors hover:bg-(--shell-pill-muted) hover:text-(--shell-ink)"
                  >
                    <X className="size-2.5" />
                  </button>
                )}
              </div>

              <span
                aria-hidden="true"
                className="hidden sm:block h-4 w-px shrink-0 bg-(--shell-line)"
              />

              <Select
                value={
                  periode === null || periode === undefined
                    ? "all"
                    : String(periode)
                }
                onValueChange={(v) => onPeriode(v === "all" ? null : Number(v))}
              >
                <SelectTrigger
                  size="sm"
                  aria-label="Pilih Periode Kerja"
                  className="h-[30px]! rounded-full gap-1.5 px-2.5 text-xs font-medium border-(--shell-line) bg-(--shell-sheet) hover:border-(--shell-dot) hover:bg-white dark:hover:bg-white/10 text-(--shell-ink) shadow-none transition-colors cursor-pointer shrink-0"
                >
                  <HugeiconsIcon
                    icon={CalendarDaysIcon}
                    strokeWidth={2}
                    className="size-3.5 text-(--shell-ink-icon)"
                    aria-hidden
                  />
                  <SelectValue placeholder="Pilih Periode">
                    {periode ? formatPeriode(periode) : "Semua Periode"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent position="popper" align="start" className="z-50 rounded-2xl border-(--shell-line)">
                  <SelectItem value="all">Semua Periode</SelectItem>
                  {periodes.map((p) => (
                    <SelectItem key={p} value={String(p)}>
                      {formatPeriode(p)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="flex flex-wrap items-center gap-1.5">
                {!filter.filterPemakaian && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setFilter((f) => ({ ...f, filterPemakaian: "MINUS" }))
                    }
                    title="Tampilkan hanya laporan mandiri dengan pemakaian minus (< 0 m³)"
                    className="h-[30px] rounded-full gap-1.5 px-2.5 text-xs font-medium border-(--shell-line) bg-(--shell-sheet) text-(--shell-ink) hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:hover:border-rose-400/35 dark:hover:bg-rose-400/12 dark:hover:text-rose-300 shadow-none transition-colors cursor-pointer shrink-0"
                  >
                    <TrendingDown className="size-3.5 text-rose-500" />
                    <span>Minus (&lt; 0)</span>
                  </Button>
                )}
                <Filters
                  fields={filterSchema}
                  query={filterQuery}
                  onQueryChange={(nextQuery) => {
                    setFilterQuery(nextQuery);
                    const updated = queryToFilterMandiri(nextQuery, filter);
                    setFilter((f) => ({
                      ...f,
                      status: updated.status,
                      filterPemakaian: updated.filterPemakaian,
                    }));
                  }}
                  showClear
                  size="sm"
                  className="reui-pill-filters"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 ml-auto">
              <KontrolTampilanTabel
                ringkasanTerbuka={ringkasanTerbuka}
                onRingkasan={onRingkasan}
                preferensiKolom={{
                  preferensi: preferensiKolom.preferensiKolom,
                  onVisibilitas: preferensiKolom.ubahVisibilitasKolom,
                  onPindah: preferensiKolom.pindahKolom,
                  onReset: preferensiKolom.resetKolom,
                }}
              />
            </div>
          </div>
        </GlassBar>

      {/* PANEL UTAMA: Data Grid */}
      <div className="min-h-0 flex-1">
        <CanvasTabelVerifikasi
          rows={rows}
          terpilih={terpilih}
          onToggle={toggle}
          onToggleSemua={(pilih) =>
            setTerpilih(pilih ? new Set(rows.map((r) => r.id)) : new Set())
          }
          idTerpilih={idTerpilih}
          onKlikBaris={(r) => onKlikBaris(r as BarisMandiriTabel)}
          onKlikKanan={(r, pos) => onKlikKanan(r as BarisMandiriTabel, pos)}
          ambangAnomali={50}
          modeRing="tunggal"
          memuat={memuat}
          preferensiKolom={preferensiKolom.preferensiKolom}
          onLebarKolom={preferensiKolom.ubahLebarKolom}
          onPindahKolom={preferensiKolom.pindahKolom}
          onUbahVisibilitasKolom={preferensiKolom.ubahVisibilitasKolom}
          onResetKolom={preferensiKolom.resetKolom}
          bolehEdit={(row) => {
            const m = row as BarisMandiriTabel;
            return (
              bisaAksi &&
              !m.sudahTahapPetugas &&
              !m.sudahDitagih &&
              m.status !== "DIGUNAKAN"
            );
          }}
          onSimpanKoreksi={async (row, hasil) => {
            const standBaru = hasil.standAkhirRevisi ?? row.standAkhir;
            if (standBaru == null) return;
            const snapshotLama = row as BarisMandiriTabel;

            setRows((lama) =>
              lama.map((item) => {
                if (item.id !== row.id) return item;
                const pakaiBaru =
                  item.standAwal != null
                    ? standBaru - item.standAwal
                    : item.pemakaian;
                return {
                  ...item,
                  standAkhir: standBaru,
                  pemakaian: pakaiBaru,
                  status: "DIVERIFIKASI",
                  isVerified: true,
                  laporanMandiriTerverifikasi: true,
                  isCorrected: standBaru !== row.standAkhir,
                };
              }),
            );

            try {
              await kirimJson(`/laporan-mandiri/${row.id}/verify`, "PATCH", {
                standDilaporkan: standBaru,
              });
              toast.success(
                "Stand laporan mandiri berhasil dikoreksi dan diverifikasi.",
              );
              onBerubah?.();
            } catch (err) {
              setRows((lama) =>
                lama.map((item) => (item.id === row.id ? snapshotLama : item)),
              );
              toast.error(
                err instanceof ApiError
                  ? err.message
                  : "Gagal menyimpan koreksi laporan mandiri.",
              );
            }
          }}
        />
      </div>

      {/* BILAH BAWAH DINAMIS: Menggantikan Pagination dengan Aksi Massal Secara Mulus Saat Ceklis Aktif */}
      <GlassBar variant="bottom" className="shrink-0 min-h-9 px-2 py-1">
        {terpilih.size > 0 ? (
          <div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-(--shell-ink) px-2.5 text-xs font-medium text-white tabular-nums dark:bg-white/15">
                <span className="font-mono font-semibold">
                  {terpilih.size.toLocaleString("id-ID")}
                </span>
                <span>baris dipilih</span>
              </span>

              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 rounded-full gap-1.5 px-2.5 text-xs font-medium border-(--shell-line) bg-(--shell-sheet) text-(--shell-ink) hover:border-(--shell-dot) hover:bg-white dark:hover:bg-white/10 shadow-none transition-colors cursor-pointer"
                onClick={ekspor}
              >
                <HugeiconsIcon
                  icon={Download01Icon}
                  strokeWidth={2}
                  className="size-3.5 text-(--shell-ink-icon)"
                  aria-hidden
                />
                <span>Ekspor terpilih</span>
              </Button>

              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 rounded-full gap-1 px-2.5 text-xs font-medium text-(--shell-ink-soft) hover:bg-(--shell-sheet) hover:text-(--shell-ink) transition-colors cursor-pointer"
                onClick={() => setTerpilih(new Set())}
              >
                <HugeiconsIcon
                  icon={Cancel01Icon}
                  strokeWidth={2}
                  className="size-3.5"
                  aria-hidden
                />
                <span>Batal pilih</span>
                <kbd className="ml-0.5 rounded-full border border-(--shell-line) bg-(--shell-pill) px-1.5 py-0.5 font-mono text-[10px] leading-none text-(--shell-ink-soft)">
                  Esc
                </kbd>
              </Button>
            </div>

            <span className="ml-auto hidden items-center gap-1.5 text-[11px] text-(--shell-ink-soft) lg:flex">
              <kbd className="rounded-md border border-(--shell-line) bg-(--shell-sheet) px-1.5 py-0.5 font-mono text-[10px] text-(--shell-ink)">
                Ctrl+A
              </kbd>
              <span>pilih semua</span>
              <span className="text-(--shell-dot)">·</span>
              <kbd className="rounded-md border border-(--shell-line) bg-(--shell-sheet) px-1.5 py-0.5 font-mono text-[10px] text-(--shell-ink)">
                Shift+klik
              </kbd>
              <span>pilih rentang</span>
            </span>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
              <div
                className="inline-flex h-7 items-center gap-1.5 rounded-full border border-(--shell-line) bg-(--shell-sheet) px-2.5 font-mono tabular-nums text-(--shell-ink-soft) select-none"
                title={
                  memuat
                    ? "Sedang menyinkronkan data..."
                    : `Data siap: ${rows.length.toLocaleString("id-ID")} dari ${total.toLocaleString("id-ID")} baris`
                }
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full shrink-0 transition-colors duration-300",
                    memuat ? "bg-amber-400 animate-pulse" : "bg-teal-400",
                  )}
                />
                <span className="font-semibold text-(--shell-ink)">
                  {rows.length.toLocaleString("id-ID")}
                </span>
                <span className="text-(--shell-dot)">/</span>
                <span>{total.toLocaleString("id-ID")}</span>
              </div>

              {!ringkasanTerbuka && <RingkasanSebaris stats={stats} />}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Select
                value={String(filter.pageSize)}
                onValueChange={(v) =>
                  setFilter((f) => ({ ...f, pageSize: Number(v) }))
                }
              >
                <SelectTrigger
                  size="sm"
                  aria-label="Baris per halaman"
                  className="w-auto h-7! rounded-full px-2.5 text-xs font-medium shrink-0 cursor-pointer border-(--shell-line) bg-(--shell-sheet) text-(--shell-ink) hover:border-(--shell-dot) hover:bg-white dark:hover:bg-white/10 shadow-none transition-colors"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent
                  position="popper"
                  align="end"
                  className="z-50 rounded-2xl border-(--shell-line)"
                >
                  {PILIHAN_UKURAN.map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n.toLocaleString("id-ID")} baris
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </>
        )}
      </GlassBar>
      </div>
    </TabCard>
  );
}
