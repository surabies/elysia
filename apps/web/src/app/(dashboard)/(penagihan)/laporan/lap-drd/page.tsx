import type { Metadata } from "next";
import { drdService } from "@/server/services/dashboard/drd.service";
import { DrdConsoleView } from "@/features/penagihan/drd";

export const metadata: Metadata = {
  title: "Laporan DRD — PDAM Tirtawening",
  description:
    "Ringkasan, analisis, dan rincian Daftar Rekening Ditagih berdasarkan periode.",
};

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LaporanDrdPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const data = await drdService.getPageData({
    thbl: firstValue(params.periode),
    tab: firstValue(params.tab),
    page: firstValue(params.page),
    pageSize: firstValue(params.pageSize),
    q: firstValue(params.q),
    tarif: firstValue(params.tarif),
    rute: firstValue(params.rute),
    kelurahan: firstValue(params.kelurahan),
    kondisi: firstValue(params.kondisi),
  });

  return (
    <DrdConsoleView
      initialData={data}
      hasPeriodeParam={Boolean(firstValue(params.periode))}
      initialFilters={{
        tarif: firstValue(params.tarif),
        rute: firstValue(params.rute),
        kelurahan: firstValue(params.kelurahan),
        kondisi: firstValue(params.kondisi),
      }}
    />
  );
}
