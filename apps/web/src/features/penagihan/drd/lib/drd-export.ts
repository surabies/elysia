import * as XLSX from "xlsx";
import {
  exportCsvEnterprise,
  formatBytesId,
} from "@/features/penagihan/closing/lib/closing-transfer";
import type {
  DrdColumn,
  DrdRow,
} from "@/server/services/dashboard/drd.service";
import type { DrdExportResponse } from "./drd-api";

export interface DrdExportProgress {
  percent: number;
  detail: string;
  processedRows?: number;
  totalRows?: number;
}

export interface DrdExportResult {
  filename: string;
  byteSize: number;
  rowCount: number;
}

function rowsToMatrix(columns: DrdColumn[], rows: DrdRow[]) {
  return rows.map((row) => columns.map((c) => row[c.key] ?? ""));
}

function sheetFromRows(columns: DrdColumn[], rows: DrdRow[]) {
  const header = columns.map((c) =>
    c.group && c.group !== c.label ? `${c.group} ${c.label}` : c.label,
  );
  const ws = XLSX.utils.aoa_to_sheet([header, ...rowsToMatrix(columns, rows)]);
  ws["!cols"] = columns.map((c) => ({
    wch:
      c.format === "currency"
        ? 16
        : c.format === "number" || c.format === "percent"
          ? 12
          : Math.max(14, Math.min(36, c.label.length + 8)),
  }));
  return ws;
}

function inferColumns(rows: DrdRow[]): DrdColumn[] {
  const first = rows[0];
  if (!first) return [];
  return Object.keys(first).map((key) => ({
    key,
    label: key,
    format: typeof first[key] === "number" ? "number" : "text",
  }));
}

/** Ekspor satu tab penuh (semua baris terfilter, bukan hanya halaman aktif) ke CSV UTF-8 BOM. */
export async function exportDrdTabCsv(
  data: Extract<DrdExportResponse, { mode: "tab" }>,
  signal: AbortSignal | undefined,
  onProgress: (p: DrdExportProgress) => void,
): Promise<DrdExportResult> {
  const filename = `drd-${data.tab}-${data.periode}.csv`;
  const { byteSize, rowCount } = await exportCsvEnterprise({
    filename,
    headers: data.kolom.map((c) =>
      c.group && c.group !== c.label ? `${c.group} ${c.label}` : c.label,
    ),
    rows: rowsToMatrix(data.kolom, data.baris),
    signal,
    onProgress: (processed, total, pct) =>
      onProgress({
        percent: 40 + Math.round(pct * 0.6),
        detail: `Menyusun CSV (${processed.toLocaleString("id-ID")} / ${total.toLocaleString("id-ID")} baris)...`,
        processedRows: processed,
        totalRows: total,
      }),
  });
  return { filename, byteSize, rowCount };
}

/** Ekspor Buku Kerja Excel multi-sheet resmi. */
export async function exportDrdWorkbook(
  data: Extract<DrdExportResponse, { mode: "workbook" }>,
  onProgress: (p: DrdExportProgress) => void,
): Promise<DrdExportResult> {
  const wb = XLSX.utils.book_new();
  const s = data.ringkasan;
  const a = data.auditClosing;

  onProgress({ percent: 45, detail: "Menyusun lembar Ikhtisar & Audit..." });
  const ikhtisar: Array<Array<string | number>> = [
    ["LAPORAN DAFTAR REKENING DITAGIH (DRD)"],
    ["Periode", data.periode],
    [
      "Sumber Data",
      a.sumberData === "DRD_RESMI"
        ? "DRD Resmi (Buku Terkunci)"
        : "Simulasi Pra-Closing (Belum Dikunci)",
    ],
    ["Status Buku", a.statusBuku],
    ["Disahkan Oleh", a.ditutupOleh ?? "-"],
    ["Waktu Kunci", a.ditutupAt ?? "-"],
    ["Jatuh Tempo", a.tanggalJatuhTempo?.slice(0, 10) ?? "-"],
    [],
    ["INDIKATOR UTAMA", "Nilai"],
    ["Lembar Rekening (SL)", s.jumlahPelanggan],
    ["Volume Air (m3)", s.pemakaianM3],
    ["Total Tagihan (Rp)", s.totalTagihan],
    ["Rata-rata m3/SL", s.unitMetrik.rataM3PerSl],
    ["Tarif Efektif (Rp/m3)", s.unitMetrik.tarifEfektifPerM3],
    ["ARPU (Rp/SL)", s.unitMetrik.arpuPerSl],
    ["Rekening TAA", s.jumlahTaa],
    ["Rekening Pemakaian 0 m3", s.unitMetrik.jumlahNolPakai],
    [],
    [`PERBANDINGAN VS ${s.komparasiLalu.periodeLalu}`, "Nilai"],
    ["Delta SL", s.komparasiLalu.deltaSl],
    ["Delta Volume (%)", s.komparasiLalu.deltaM3Persen],
    ["Delta Tagihan (%)", s.komparasiLalu.deltaRpPersen],
    [],
    ["KOMPONEN TAGIHAN", "Rp"],
    ["Harga Air", s.dataTagihanKomposisi.hargaAir],
    ["Bea Beban", s.dataTagihanKomposisi.beaBeban],
    ["Bea Admin", s.dataTagihanKomposisi.beaAdmin],
    ["Air Kotor", s.dataTagihanKomposisi.airKotor],
    ["Lain-lain", s.dataTagihanKomposisi.lainLain],
    [],
    ["BLOK PROGRESIF", "Rentang", "Volume m3", "Subtotal Rp", "Pangsa Rp %"],
    ...s.dataBlokProgresif.map((b) => [
      b.label,
      b.rentang,
      b.volumeM3,
      b.subtotalRp,
      b.pangsaRpPersen,
    ]),
  ];
  const wsIk = XLSX.utils.aoa_to_sheet(ikhtisar);
  wsIk["!cols"] = [{ wch: 34 }, { wch: 26 }, { wch: 14 }, { wch: 16 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, wsIk, "Ikhtisar & Audit");

  const tarifCols = inferColumns(data.rekapTarif);
  const kelCols = inferColumns(data.rekapKelurahan);
  const ruteCols = inferColumns(data.rekapRute);
  const taaCols = inferColumns(data.rekapTaa);

  onProgress({ percent: 55, detail: "Menyusun lembar rekap Tarif & Wilayah..." });
  XLSX.utils.book_append_sheet(wb, sheetFromRows(tarifCols, data.rekapTarif), "Rekap Tarif");
  XLSX.utils.book_append_sheet(wb, sheetFromRows(kelCols, data.rekapKelurahan), "Rekap Kelurahan");
  XLSX.utils.book_append_sheet(wb, sheetFromRows(ruteCols, data.rekapRute), "Rekap Rute");
  XLSX.utils.book_append_sheet(wb, sheetFromRows(taaCols, data.rekapTaa), "Audit TAA");

  onProgress({
    percent: 70,
    detail: `Menyusun Buku Besar (${data.rincianTagihan.baris.length.toLocaleString("id-ID")} baris)...`,
    totalRows: data.rincianTagihan.baris.length,
  });
  XLSX.utils.book_append_sheet(
    wb,
    sheetFromRows(data.rincianTagihan.kolom, data.rincianTagihan.baris),
    "Buku Besar DRD",
  );

  onProgress({ percent: 90, detail: "Menulis berkas .xlsx..." });
  const filename = `laporan-drd-${data.periode}.xlsx`;
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
  const blob = new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  onProgress({
    percent: 100,
    detail: `Selesai · ${formatBytesId(blob.size)}`,
  });
  return {
    filename,
    byteSize: blob.size,
    rowCount: data.rincianTagihan.baris.length,
  };
}
