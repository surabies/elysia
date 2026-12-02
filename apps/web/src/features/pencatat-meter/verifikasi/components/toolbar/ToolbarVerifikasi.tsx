"use client";

import * as React from "react";
import { CalendarDaysIcon } from "@/components/icons/ikon-lucide";
import { HugeiconsIcon } from "@/components/icons/IconRenderer";
import { AlertTriangle, TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatPeriode } from "@/features/public";
import { Filters } from "@/components/reui/filters/filters";
import type { FilterQuery } from "@/components/reui/filters/filters-types";
import {
  buatSkemaFilter,
  filterVerifikasiToQuery,
  queryToFilterVerifikasi,
} from "./skema-filter";
import {
  KontrolTampilanTabel,
  type KontrolTampilanTabelProps,
} from "./KontrolTampilanTabel";
import type { PenugasanFilter } from "../../lib/penyaringan-relasi";

export interface FilterVerifikasi {
  q: string;
  periode: number | null;
  statusVerif: string;
  pencatatId: string;
  ruteId: string;
  tanggalDari: string;
  tanggalSampai: string;
  hanyaAnomali: boolean | string;
  filterPemakaian: string;
  kondisi: string;
  jenisInput: string;
  pageSize: number;
}

export const FILTER_AWAL: FilterVerifikasi = {
  q: "",
  periode: null,
  statusVerif: "",
  pencatatId: "",
  ruteId: "",
  tanggalDari: "",
  tanggalSampai: "",
  hanyaAnomali: false,
  filterPemakaian: "",
  kondisi: "",
  jenisInput: "",
  pageSize: 100,
};

export const PILIHAN_UKURAN = [50, 100, 200, 500, 1000, 2000, 5000] as const;

export interface ToolbarVerifikasiProps {
  filter: FilterVerifikasi;
  onGanti: (f: FilterVerifikasi) => void;
  periodes: number[];
  pencatats: { id: string; namaLapangan: string }[];
  rutes: { id: string; kode: string }[];
  penugasanRute?: PenugasanFilter[];
  jumlahTampil: number;
  jumlahTotal: number;
  memuat: boolean;
  modeBelumDibaca?: boolean;
  anomali?: number;
  ambang?: number;
  kontrolTampilan?: KontrolTampilanTabelProps;
  aksiKanan?: React.ReactNode;
  sembunyikanPaginasi?: boolean;
}

export function ToolbarVerifikasi({
  filter,
  onGanti,
  periodes,
  pencatats,
  rutes,
  jumlahTampil,
  jumlahTotal,
  memuat,
  modeBelumDibaca = false,
  ambang = 50,
  kontrolTampilan,
  aksiKanan,
  sembunyikanPaginasi = false,
}: ToolbarVerifikasiProps) {
  const filterSchema = React.useMemo(
    () =>
      buatSkemaFilter({
        pencatats,
        rutes,
        ambangAnomali: ambang,
      }),
    [pencatats, rutes, ambang],
  );

  const [filterQuery, setFilterQuery] = React.useState<FilterQuery>(() =>
    filterVerifikasiToQuery(filter),
  );

  React.useEffect(() => {
    setFilterQuery(filterVerifikasiToQuery(filter));
  }, [
    filter.statusVerif,
    filter.pencatatId,
    filter.ruteId,
    filter.hanyaAnomali,
    filter.filterPemakaian,
    filter.kondisi,
    filter.jenisInput,
  ]);

  return (
    <div className="flex flex-wrap items-center justify-between w-full min-w-0 overflow-visible gap-1.5">
      {/* Sisi Kiri: Filter Periode & Chip Filter Pill Seragam (30px) */}
      <div className="flex flex-wrap items-center gap-1.5 min-w-0 overflow-visible">
        <Select
          value={filter.periode === null ? "all" : String(filter.periode)}
          onValueChange={(v) =>
            onGanti({ ...filter, periode: v === "all" ? null : Number(v) })
          }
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
              {filter.periode ? formatPeriode(filter.periode) : "Semua Periode"}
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

        {!modeBelumDibaca && (
          <div className="flex flex-wrap items-center gap-1.5">
            {!filter.filterPemakaian && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    onGanti({ ...filter, filterPemakaian: "MINUS" })
                  }
                  title="Tampilkan hanya laporan dengan pemakaian minus (< 0 m³)"
                  className="h-[30px] rounded-full gap-1.5 px-2.5 text-xs font-medium border-(--shell-line) bg-(--shell-sheet) text-(--shell-ink) hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 dark:hover:border-rose-400/35 dark:hover:bg-rose-400/12 dark:hover:text-rose-300 shadow-none transition-colors cursor-pointer shrink-0"
                >
                  <TrendingDown className="size-3.5 text-rose-500" />
                  <span>Minus (&lt; 0)</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    onGanti({ ...filter, filterPemakaian: "PERLU_KOREKSI" })
                  }
                  title="Tampilkan semua bacaan yang memblokir Gate 4 closing"
                  className="h-[30px] rounded-full gap-1.5 px-2.5 text-xs font-medium border-(--shell-line) bg-(--shell-sheet) text-(--shell-ink) hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800 dark:hover:border-amber-400/35 dark:hover:bg-amber-400/12 dark:hover:text-amber-300 shadow-none transition-colors cursor-pointer shrink-0"
                >
                  <AlertTriangle className="size-3.5 text-amber-500" />
                  <span>Perlu Koreksi</span>
                </Button>
              </>
            )}
            <Filters
              fields={filterSchema}
              query={filterQuery}
              onQueryChange={(nextQuery) => {
                setFilterQuery(nextQuery);
                const updated = queryToFilterVerifikasi(nextQuery, filter);
                onGanti(updated);
              }}
              showClear
              size="sm"
              className="reui-pill-filters"
            />
          </div>
        )}
      </div>

      {/* Sisi Kanan: Kontrol Kolom (& Paginasi jika tidak dipisah ke Bilah Bawah) */}
      <div className="flex items-center gap-1.5 shrink-0 ml-auto">
        {kontrolTampilan && <KontrolTampilanTabel {...kontrolTampilan} />}
        {!kontrolTampilan && aksiKanan}

        {!sembunyikanPaginasi && (
          <>
            <div
              className="h-4 w-px bg-(--reui-card-border) shrink-0 mx-0.5"
              aria-hidden="true"
            />
            <div
              className="flex items-center gap-1.5 px-3 h-8 rounded-full bg-(--reui-card-bg)/90 border border-(--reui-card-border) text-[11px] font-mono tabular-nums text-muted-foreground shrink-0 select-none"
              title={
                memuat
                  ? "Sedang menyinkronkan data..."
                  : `Data siap: ${jumlahTampil.toLocaleString("id-ID")} dari ${jumlahTotal.toLocaleString("id-ID")} baris`
              }
            >
              <span
                className={cn(
                  "size-1.5 rounded-full shrink-0 transition-colors duration-300",
                  memuat
                    ? "bg-amber-500 animate-pulse ring-2 ring-amber-500/20"
                    : "bg-teal-500 ring-2 ring-teal-500/20",
                )}
              />
              <span className="font-medium text-foreground">
                {jumlahTampil.toLocaleString("id-ID")}
              </span>
              <span className="text-muted-foreground/40">/</span>
              <span>{jumlahTotal.toLocaleString("id-ID")}</span>
            </div>

            <Select
              value={String(filter.pageSize)}
              onValueChange={(v) =>
                onGanti({ ...filter, pageSize: Number(v) })
              }
            >
              <SelectTrigger
                size="sm"
                aria-label="Baris per halaman"
                className="w-auto h-8 rounded-full px-3 text-xs shrink-0 cursor-pointer border-(--reui-card-border) bg-(--reui-card-bg)/90 hover:bg-(--reui-card-bg) transition-colors"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="end" className="z-50 rounded-2xl">
                {PILIHAN_UKURAN.map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n.toLocaleString("id-ID")} baris
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </>
        )}
      </div>
    </div>
  );
}
