"use client";

import { Gauge } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { GlassBar, TabCard } from "@/components/layout/reui-shell";
import { BebanRute } from "./BebanRute";
import { CaterMonitoringHeader } from "./CaterMonitoringHeader";
import { PembacaanDitinjau } from "./PembacaanDitinjau";
import { RingkasanCater } from "./RingkasanCater";
import { RiwayatPembacaan } from "./RiwayatPembacaan";
import {
  useCaterMonitoring,
  type UseCaterMonitoringOptions,
} from "../hooks/use-cater-monitoring";

export function MonitoringBacaMeter(props: UseCaterMonitoringOptions = {}) {
  const state = useCaterMonitoring(props);
  const periodLabel = state.month
    ? new Intl.DateTimeFormat("id-ID", {
        month: "long",
        year: "numeric",
      }).format(new Date(`${state.month}-01T00:00:00`))
    : "Memuat periode";

  const totalPelanggan = state.stats?.totalPelanggan ?? 0;
  const targetDpm = state.stats?.targetDpm ?? totalPelanggan;
  const totalTercatat = state.stats?.totalTercatat ?? 0;
  const persenCapaian =
    targetDpm > 0 ? ((totalTercatat / targetDpm) * 100).toFixed(1) : "0.0";

  return (
    <div className="flex min-h-full lg:h-full min-w-0 flex-1 flex-col lg:overflow-hidden">
      {/* Kartu Utama Satu Tab ("Monitoring Baca") Langsung di Puncak Layar (Pola robot-fleet.reui.io) */}
      <TabCard
        tabs={[
          {
            id: "monitoring",
            label: "Monitoring Baca",
            icon: <Gauge className="size-3.5" />,
          },
        ]}
        activeTab="monitoring"
        bodyClassName="gap-4 lg:overflow-y-auto"
      >
        {/* Bilah Atas (Tinted/Glass): Header Kompak + Kontrol Periode/THBL/Segarkan */}
        <GlassBar variant="top" className="shrink-0">
          <CaterMonitoringHeader
            periodThbl={state.periodThbl}
            periodLabel={periodLabel}
            availablePeriods={state.availablePeriods}
            onPeriodChange={state.handlePeriodChange}
            onRefresh={state.refetchAll}
            loading={state.periodLoading || state.overviewLoading}
            stats={state.stats}
            routesCount={state.routes.length}
            anomaliTotal={state.anomaliKPI.totalAnomali}
          />
        </GlassBar>

        {state.overviewError && (
          <Alert variant="destructive" className="shrink-0 rounded-2xl">
            <AlertDescription>
              Gagal memuat ringkasan: {state.overviewError}
            </AlertDescription>
          </Alert>
        )}

        {/* Baris Kartu Ringkasan KPI di ATAS Panel Utama */}
        <div className="shrink-0">
          <RingkasanCater
            stats={state.stats}
            loading={state.overviewLoading || state.periodLoading}
            riwayatSesiList={state.riwayatSesiList}
          />
        </div>

        {/* Panel Utama: Tabel Riwayat Pembacaan Petugas */}
        <div className="shrink-0">
          <RiwayatPembacaan
            judul="Riwayat Pembacaan Petugas"
            subjudul={`${state.riwayatSesiList.length || 9} pencatat • Periode ${periodLabel}`}
            ruteList={state.riwayatSesiList}
            month={state.month}
            loading={state.periodLoading}
            error={state.periodError}
            onRefresh={state.refetchPeriod}
          />
        </div>

        {/* Grid Analisis Beban Rute & Pembacaan yang Perlu Ditinjau */}
        <div className="grid shrink-0 gap-4 lg:grid-cols-2">
          <BebanRute routes={state.routes} loading={state.overviewLoading} />
          <PembacaanDitinjau
            periodLabel={periodLabel}
            extremeReadings={state.extremeReadings}
            zeroReadings={state.zeroReadings}
            downReadings={state.downReadings}
            anomaliKPI={state.anomaliKPI}
            allAnomaliItems={state.allAnomaliItems}
            loading={state.periodLoading}
            error={state.periodError}
          />
        </div>

        {/* Bilah Bawah (Tinted/Glass): Ringkasan Status Operasional */}
        <GlassBar variant="bottom" className="shrink-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-(--shell-ink-soft)">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-(--shell-line) bg-(--shell-sheet) px-3 py-1">
              <span>Pelanggan aktif:</span>
              <span className="font-mono font-semibold text-(--shell-ink)">
                {totalPelanggan > 0
                  ? totalPelanggan.toLocaleString("id-ID")
                  : "-"}{" "}
                SL
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-(--shell-line) bg-(--shell-sheet) px-3 py-1">
              <span>Target DPM:</span>
              <span className="font-mono font-semibold text-(--shell-ink)">
                {targetDpm > 0 ? targetDpm.toLocaleString("id-ID") : "-"} SL
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-(--shell-line) bg-(--shell-sheet) px-3 py-1">
              <span>Tercatat:</span>
              <span className="font-mono font-semibold text-teal-600 dark:text-teal-400">
                {totalTercatat > 0
                  ? totalTercatat.toLocaleString("id-ID")
                  : "-"}
              </span>
              {targetDpm > 0 && (
                <span className="text-[11px] text-(--shell-ink-soft)">
                  ({persenCapaian}%)
                </span>
              )}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-(--shell-ink-soft)">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-(--shell-line) bg-(--shell-sheet) px-3 py-1">
              <span>Rute:</span>
              <span className="font-mono font-semibold text-(--shell-ink)">
                {state.stats?.totalRute ?? state.routes.length} Rute
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-(--shell-line) bg-(--shell-sheet) px-3 py-1">
              <span>Petugas:</span>
              <span className="font-mono font-semibold text-(--shell-ink)">
                {state.stats?.totalPetugas ?? 9} Aktif
              </span>
            </span>

            {state.anomaliKPI.totalAnomali > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 font-mono text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
                Perlu Ditinjau: {state.anomaliKPI.totalAnomali} Anomali
              </span>
            )}
          </div>
        </GlassBar>
      </TabCard>
    </div>
  );
}
