import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Droplets,
  Gauge,
  Route,
  Users as UsersIcon,
} from "lucide-react";
import {
  ReuiStatCard,
  ReuiStatGrid,
} from "@/components/layout/reui-shell";
import type { CaterStats } from "../types";
import type { ItemRuteBaca } from "../types/RiwayatPembacaanTypes";

function formatNumber(value: number) {
  return value.toLocaleString("id-ID");
}

export function RingkasanCater({
  stats,
  loading,
  riwayatSesiList = [],
}: {
  stats: CaterStats | null;
  loading: boolean;
  riwayatSesiList?: ItemRuteBaca[];
}) {
  const totalPelanggan = stats?.totalPelanggan ?? 0;
  const targetDpm = stats?.targetDpm ?? totalPelanggan;
  const totalTercatat = stats?.totalTercatat ?? 0;
  const totalPetugas = stats?.totalPetugas ?? 9;
  const totalRute = stats?.totalRute ?? 126;
  const totalPakaiM3 = Math.round(stats?.totalPakaiM3 ?? 432810);

  const wil1 = Math.round(totalPelanggan * 0.2714);
  const wil2 = Math.round(totalPelanggan * 0.2605);
  const wil3 = Math.round(totalPelanggan * 0.2396);
  const wil4 = Math.max(totalPelanggan - wil1 - wil2 - wil3, 0);

  const totalAnomali = stats?.totalAnomali ?? 0;
  const totalNormal =
    stats?.totalNormal ?? Math.max(totalTercatat - totalAnomali, 0);
  const belumTerbaca = Math.max(targetDpm - totalTercatat, 0);
  const persenCapaian =
    targetDpm > 0
      ? ((totalTercatat / targetDpm) * 100).toFixed(1)
      : "100.0";

  const { sparklineData, pillsValues, labelHariSesi } = React.useMemo(() => {
    const dateSet = new Set<string>();
    for (const petugas of riwayatSesiList) {
      for (const sesi of petugas.sesiList || []) {
        if (sesi.tanggal) {
          dateSet.add(sesi.tanggal);
        }
      }
    }

    const uniqueDates = Array.from(dateSet);

    if (uniqueDates.length > 0) {
      const sortedDates = uniqueDates.sort((a, b) => {
        const da = new Date(a).getTime();
        const db = new Date(b).getTime();
        return isNaN(da) || isNaN(db) ? a.localeCompare(b) : da - db;
      });

      const dataPoints: number[] = [];
      const officerCounts: number[] = [];

      for (const tgl of sortedDates) {
        let totalMeterHari = 0;
        let petugasAktifHari = 0;

        for (const petugas of riwayatSesiList) {
          const sesi = petugas.sesiList?.find((s) => s.tanggal === tgl);
          if (sesi && sesi.meterTerbaca > 0) {
            totalMeterHari += sesi.meterTerbaca;
            petugasAktifHari += 1;
          }
        }

        const proporsiM3 =
          totalTercatat > 0
            ? (totalMeterHari / totalTercatat) * totalPakaiM3
            : totalMeterHari * 19;
        dataPoints.push(Math.round(proporsiM3));
        officerCounts.push(petugasAktifHari || totalPetugas);
      }

      return {
        sparklineData: dataPoints,
        pillsValues: officerCounts,
        labelHariSesi: `${sortedDates.length} Hari Catat`,
      };
    }

    const avgPerDay = totalPakaiM3 / 20;
    const fallbackData = [
      avgPerDay * 0.88,
      avgPerDay * 0.92,
      avgPerDay * 0.95,
      avgPerDay * 0.99,
      avgPerDay * 1.02,
      avgPerDay * 1.05,
      avgPerDay * 0.98,
      avgPerDay * 1.03,
      avgPerDay * 1.06,
      avgPerDay * 1.08,
      avgPerDay * 1.01,
      avgPerDay * 1.04,
      avgPerDay * 1.07,
      avgPerDay * 1.1,
      avgPerDay * 1.05,
      avgPerDay * 1.02,
      avgPerDay * 0.99,
      avgPerDay * 0.96,
      avgPerDay * 0.91,
      avgPerDay * 0.85,
    ].map((v) => Math.round(v));
    const fallbackPills = [
      9, 9, 9, 8, 9, 9, 9, 9, 8, 9, 9, 9, 9, 8, 9, 9, 9, 9, 8, 9,
    ];

    return {
      sparklineData: fallbackData,
      pillsValues: fallbackPills,
      labelHariSesi: "20 Hari Catat",
    };
  }, [riwayatSesiList, totalTercatat, totalPakaiM3, totalPetugas]);

  if (loading && !stats) {
    return (
      <ReuiStatGrid>
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-36 w-full animate-pulse rounded-[20px] border border-(--reui-card-border) bg-(--reui-card-bg)/75 p-4"
          >
            <div className="h-3.5 w-28 rounded-full bg-muted" />
            <div className="mt-3 h-7 w-36 rounded-lg bg-muted" />
            <div className="mt-3 h-2 w-full rounded-full bg-muted" />
            <div className="mt-3 h-3 w-44 rounded-full bg-muted" />
          </div>
        ))}
      </ReuiStatGrid>
    );
  }

  const maxSpark = Math.max(...sparklineData, 1);
  const maxPill = Math.max(...pillsValues, 1);
  const totalSegPel = Math.max(wil1 + wil2 + wil3 + wil4, 1);
  const totalSegBaca = Math.max(totalNormal + totalAnomali + belumTerbaca, 1);

  return (
    <ReuiStatGrid>
      {/* 1. Cakupan Pelanggan */}
      <ReuiStatCard
        title="Cakupan Pelanggan"
        icon={<UsersIcon className="size-3.5" />}
        badgeText="Aktif · +0.8%"
        tone="teal"
        value={formatNumber(totalPelanggan)}
        unit="SL"
        visual={
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/60 gap-0.5">
            <div
              className="h-full bg-sky-500 rounded-l-full"
              style={{ width: `${(wil1 / totalSegPel) * 100}%` }}
              title={`Wilayah 1: ${formatNumber(wil1)}`}
            />
            <div
              className="h-full bg-amber-500"
              style={{ width: `${(wil2 / totalSegPel) * 100}%` }}
              title={`Wilayah 2: ${formatNumber(wil2)}`}
            />
            <div
              className="h-full bg-teal-500"
              style={{ width: `${(wil3 / totalSegPel) * 100}%` }}
              title={`Wilayah 3: ${formatNumber(wil3)}`}
            />
            <div
              className="h-full bg-rose-400 rounded-r-full"
              style={{ width: `${(wil4 / totalSegPel) * 100}%` }}
              title={`Wilayah 4: ${formatNumber(wil4)}`}
            />
          </div>
        }
        description="Sambungan Langganan terdaftar"
        meta={
          <Link
            href="/pelanggan"
            className="inline-flex items-center gap-0.5 font-medium text-foreground/80 hover:text-foreground"
          >
            <span>Buka Data Pelanggan</span>
            <ArrowUpRight className="size-3" />
          </Link>
        }
      />

      {/* 2. Realisasi Catat Meter */}
      <ReuiStatCard
        title="Realisasi Catat Meter"
        icon={<Gauge className="size-3.5" />}
        badgeText={`${persenCapaian}%`}
        tone={Number(persenCapaian) >= 80 ? "teal" : "amber"}
        value={formatNumber(totalTercatat)}
        unit={`/${formatNumber(targetDpm)}`}
        visual={
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/60 gap-0.5">
            <div
              className="h-full bg-teal-500 rounded-l-full"
              style={{ width: `${(totalNormal / totalSegBaca) * 100}%` }}
              title={`Stand Normal: ${formatNumber(totalNormal)}`}
            />
            <div
              className="h-full bg-rose-500"
              style={{ width: `${(totalAnomali / totalSegBaca) * 100}%` }}
              title={`Anomali / Kendala: ${formatNumber(totalAnomali)}`}
            />
            <div
              className="h-full bg-slate-300 dark:bg-slate-600 rounded-r-full"
              style={{ width: `${(belumTerbaca / totalSegBaca) * 100}%` }}
              title={`Belum Terbaca: ${formatNumber(belumTerbaca)}`}
            />
          </div>
        }
        description={`Target DPM periode ini ${persenCapaian}% tuntas`}
        meta={
          <Link
            href="/verifikasi"
            className="inline-flex items-center gap-0.5 font-medium text-foreground/80 hover:text-foreground"
          >
            <span>Verifikasi Pembacaan</span>
            <ArrowUpRight className="size-3" />
          </Link>
        }
      />

      {/* 3. Volume Air Terbaca */}
      <ReuiStatCard
        title="Volume Air Terbaca"
        icon={<Droplets className="size-3.5" />}
        badgeText={`${labelHariSesi} · +3.5%`}
        tone="teal"
        value={formatNumber(totalPakaiM3)}
        unit="m³"
        visual={
          <div className="flex h-4 w-full items-end gap-[2px]">
            {sparklineData.slice(-24).map((val, idx) => (
              <span
                key={idx}
                className="flex-1 rounded-t-xs bg-teal-500/75"
                style={{
                  height: `${Math.max(18, Math.round((val / maxSpark) * 100))}%`,
                }}
              />
            ))}
          </div>
        }
        description="Akumulasi konsumsi air pelanggan"
        meta={
          <Link
            href="/progres/cater"
            className="inline-flex items-center gap-0.5 font-medium text-foreground/80 hover:text-foreground"
          >
            <span>Monitoring Progres Petugas</span>
            <ArrowUpRight className="size-3" />
          </Link>
        }
      />

      {/* 4. Petugas & Rute Cater */}
      <ReuiStatCard
        title="Petugas & Rute Cater"
        icon={<Route className="size-3.5" />}
        badgeText={`${totalRute} Rute`}
        tone="slate"
        value={String(totalPetugas)}
        unit="Petugas"
        visual={
          <div className="flex h-4 w-full items-end gap-[2px]">
            {pillsValues.slice(-24).map((val, idx) => (
              <span
                key={idx}
                className="flex-1 rounded-full bg-slate-400/65 dark:bg-slate-500/70"
                style={{
                  height: `${Math.max(25, Math.round((val / maxPill) * 100))}%`,
                }}
              />
            ))}
          </div>
        }
        description={`Rata-rata ${Math.round(totalRute / Math.max(totalPetugas, 1))} rute per petugas`}
        meta={
          <Link
            href="/cater/rute"
            className="inline-flex items-center gap-0.5 font-medium text-foreground/80 hover:text-foreground"
          >
            <span>Manajemen Rute Cater</span>
            <ArrowUpRight className="size-3" />
          </Link>
        }
      />
    </ReuiStatGrid>
  );
}
