"use client";

import type { DrdSummary } from "@/server/services/dashboard/drd.service";
import {
  KelurahanBillingChart,
  CoverageChart,
  DomesticSegmentationChart,
  TaaKelurahanChart,
  TariffDistributionChart,
  TaaServiceRatioChart,
  BillingComponentsChart,
} from "./charts";
import { DrdBlockChart } from "./DrdBlockChart";

// Re-export shared primitives and core chart components for backwards compatibility
export * from "./charts";
export {
  VercelBarChart,
  VercelVisxBarChart,
  type VercelBarPoint,
  type VercelVisxPoint,
} from "@/components/charts/vercel-bar-chart";

/* -------------------------------------------------------------------------- */
/*                              MAIN EXPORT                                   */
/* -------------------------------------------------------------------------- */

export function DrdCharts({ data }: { data: DrdSummary }) {
  return (
    <div className="space-y-4">
      {/* Baris 0: Struktur Tarif Progresif Blok 1-4 */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <DrdBlockChart data={data.dataBlokProgresif} />
        </div>
        <TaaServiceRatioChart data={data.dataTaaStatus} />
      </div>

      {/* Baris 1: Sisi Spasial & Volume Layanan */}
      <div className="grid gap-4 xl:grid-cols-2">
        <KelurahanBillingChart data={data.dataKelurahan} />
        <CoverageChart data={data.dataCakupan} />
      </div>

      {/* Baris 2: Segmentasi Domestik & Anomali Wilayah */}
      <div className="grid gap-4 xl:grid-cols-2">
        <DomesticSegmentationChart
          data={data.dataDomestik}
          totalDomestic={data.jumlahDomestik}
        />
        <TaaKelurahanChart data={data.dataTaaKelurahan} />
      </div>

      {/* Baris 3: Distribusi Proporsi Finansial & Risiko */}
      <div className="grid gap-4 lg:grid-cols-2">
        <TariffDistributionChart data={data.dataTarif} />
        <BillingComponentsChart data={data.dataTagihanKomposisi} />
      </div>
    </div>
  );
}
