// features/dashboard/import/components/ImportPbpkView.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  FolderSync,
  Sparkles,
} from "lucide-react";
import { Badge, Button } from "@cater/ui";
import { NativeSelect } from "@/components/ui/native-select";
import { PERIODE_BERJALAN_AKTIF } from "@/config/periode";
import {
  EnterpriseFileDropzone,
  EnterpriseTransferProgress,
} from "@/features/penagihan/closing/components/shared";
import { fetchPeriodeKerjaInfo } from "@/features/penagihan/closing/lib/closing-api";
import { invalidateClosingCaches } from "@/features/penagihan/closing/lib/closing-cache";
import {
  computeNextPeriode,
  formatPeriodeLabelId,
} from "@/features/penagihan/closing/lib/closing-format";
import {
  detectCsvTextMetadata,
  exportCsvEnterprise,
  postJsonWithProgress,
  readTextFileWithProgress,
  type EnterpriseTransferState,
  type InspectedFileMetadata,
} from "@/features/penagihan/closing/lib/closing-transfer";
import { fetchImportSample, getErrorMessage } from "../lib/import-api";
import { IMPORT_API, IMPORT_LIMITS, PBPK_DEFAULTS } from "../lib/import-config";
import { parsePbpkCsv } from "../lib/import-parsers";
import type {
  PbpkImportResponse,
  PbpkResultStats,
  PbpkRow,
} from "../types/import.types";
import { ImportDataTable, type ImportColumn } from "./shared/ImportDataTable";
import {
  ImportControlPanel,
  ImportTablePanel,
} from "./shared/ImportPanels";
import { ImportResultBanner } from "./shared/ImportResultBanner";
import { ImportStatCard, ImportStatGrid } from "./shared/ImportStatCard";

const COLUMNS: ImportColumn<PbpkRow>[] = [
  {
    id: "mutasian",
    header: "Tipe Mutasi",
    cell: (row) =>
      row.mutasian === "PB" ? (
        <Badge variant="blue-subtle" size="sm">
          Pasang Baru (PB)
        </Badge>
      ) : (
        <Badge variant="green-subtle" size="sm">
          Pasang Kembali (PK)
        </Badge>
      ),
  },
  {
    id: "nolg",
    header: "No. Langganan",
    cell: (row) => row.nolg,
    cellClassName: "text-label-13-mono text-foreground",
  },
  {
    id: "nama",
    header: "Nama Pelanggan",
    cell: (row) => (
      <span className="block max-w-44 truncate" title={row.nama}>
        {row.nama}
      </span>
    ),
    cellClassName: "text-label-13",
  },
  {
    id: "alamat",
    header: "Alamat Sambungan",
    cell: (row) => {
      const rtrw =
        row.rt || row.rw
          ? ` RT.${row.rt || "-"}/RW.${row.rw || "-"}`
          : "";
      const full = `${row.alamat}${rtrw}`;
      return (
        <span className="block max-w-64 truncate" title={full}>
          {full}
        </span>
      );
    },
    cellClassName: "text-copy-13 text-muted-foreground",
  },
  {
    id: "tarif",
    header: "Tarif",
    cell: (row) => row.kd_goltarif ?? PBPK_DEFAULTS.tarif,
    cellClassName: "text-copy-13-mono",
  },
  {
    id: "rute",
    header: "Rute DPM",
    cell: (row) => row.kd_rute ?? PBPK_DEFAULTS.rute,
    cellClassName: "text-copy-13-mono",
  },
  {
    id: "urutan",
    header: "No. Urut",
    cell: (row) => row.no_urutrute ?? 0,
    className: "text-right",
    cellClassName: "text-label-13-mono text-foreground",
  },
  {
    id: "nometer",
    header: "No. Meter",
    cell: (row) => (
      <span className="inline-flex items-center gap-1">
        <span>{row.nometer ?? "-"}</span>
        {row.kd_merkmeter && (
          <span className="text-label-11 text-muted-foreground">
            ({row.kd_merkmeter})
          </span>
        )}
      </span>
    ),
    cellClassName: "text-copy-13-mono text-muted-foreground",
  },
  {
    id: "tglaktif",
    header: "Tgl Aktif",
    cell: (row) => row.tglaktif?.slice(0, 10) ?? "-",
    cellClassName: "text-copy-13-mono text-muted-foreground",
  },
];

export function ImportPbpkView() {
  const [periodeAktif, setPeriodeAktif] = React.useState(PERIODE_BERJALAN_AKTIF);
  const [targetPeriode, setTargetPeriode] = React.useState(PERIODE_BERJALAN_AKTIF);
  const [rows, setRows] = React.useState<PbpkRow[]>([]);
  const [fileMeta, setFileMeta] = React.useState<InspectedFileMetadata | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [resultStats, setResultStats] = React.useState<PbpkResultStats | null>(
    null,
  );
  const [transfer, setTransfer] =
    React.useState<EnterpriseTransferState | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetchPeriodeKerjaInfo().then((info) => {
      if (cancelled || !info?.periodeAktif) return;
      setPeriodeAktif(info.periodeAktif);
      setTargetPeriode(info.periodeAktif);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleFileSelected = async (file: File) => {
    const startedAtMs = Date.now();
    setResultStats(null);
    setTransfer({
      isActive: true,
      mode: "inline",
      kind: "upload",
      phase: "validating",
      title: "Membaca & Memvalidasi Berkas Mutasi PBPK",
      fileName: file.name,
      fileSizeBytes: file.size,
      percent: 10,
      startedAtMs,
    });

    try {
      const isSpreadsheet = /\.(xlsx|xls)$/i.test(file.name);
      let csvText: string;
      if (isSpreadsheet) {
        const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const sheet = sheetName ? workbook.Sheets[sheetName] : undefined;
        if (!sheet) {
          throw new Error("Berkas Excel tidak memiliki lembar kerja.");
        }
        const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
          header: 1,
          raw: true,
          defval: "",
        });
        const headers = (grid[0] ?? []).map((value) =>
          String(value).trim().toLowerCase().replace(/[\s_-]/g, ""),
        );
        const meterColumn = headers.findIndex(
          (header) => header === "nometer" || header === "meter",
        );
        if (
          meterColumn >= 0 &&
          grid.slice(1).some((row) => typeof row[meterColumn] === "number")
        ) {
          throw new Error(
            "Nomor meter pada Excel terbaca sebagai angka. Ubah kolom nomor meter menjadi teks agar nol di depan tidak hilang, lalu unggah ulang.",
          );
        }
        csvText = XLSX.utils.sheet_to_csv(sheet);
      } else {
        csvText = await readTextFileWithProgress(file, (_loaded, _total, pct) => {
          setTransfer((prev) =>
            prev ? { ...prev, percent: Math.max(10, pct) } : null,
          );
        });
      }

      const parsed = parsePbpkCsv(csvText);
      if (parsed.length === 0) {
        throw new Error(
          "Format CSV/Excel tidak dikenali atau tidak ada baris data PBPK valid.",
        );
      }

      const meta = detectCsvTextMetadata(csvText, file);
      meta.rowCount = parsed.length;
      setRows(parsed);
      setFileMeta(meta);
      setTransfer({
        isActive: true,
        mode: "inline",
        kind: "upload",
        phase: "completed",
        title: "Berkas PBPK Siap Diimpor ke DPM",
        fileName: meta.name,
        fileSizeBytes: meta.sizeBytes,
        totalRows: parsed.length,
        processedRows: parsed.length,
        successRows: parsed.length,
        percent: 100,
        statusDetail: `${parsed.length.toLocaleString("id-ID")} baris mutasi PB/PK tervalidasi · Periksa tabel di bawah lalu klik Eksekusi Import.`,
        startedAtMs,
        completedAtMs: Date.now(),
      });
      toast.success(
        `Berhasil mengurai ${parsed.length.toLocaleString("id-ID")} baris dari ${file.name}.`,
      );
    } catch (error) {
      const msg = getErrorMessage(error, "Gagal membaca berkas PBPK.");
      setRows([]);
      setFileMeta(null);
      setTransfer({
        isActive: true,
        mode: "inline",
        kind: "upload",
        phase: "failed",
        title: "Validasi Berkas PBPK Gagal",
        fileName: file.name,
        fileSizeBytes: file.size,
        percent: 0,
        statusDetail: msg,
        startedAtMs,
        completedAtMs: Date.now(),
      });
      toast.error(msg);
    }
  };

  const handleLoadSample = async () => {
    try {
      const res = await fetchImportSample<PbpkRow>("/api/import/sample/pbpk");
      if (!res.success || !res.rows?.length) {
        throw new Error(res.error || "Contoh PBPK tidak tersedia.");
      }
      setRows(res.rows);
      setResultStats(null);
      setFileMeta({
        name: "PBPK_sample.csv",
        sizeBytes: (res.csvText ?? "").length || res.rows.length * 110,
        sizeFormatted: `${Math.max(1, Math.round((res.rows.length * 110) / 1024))} KB`,
        extension: "CSV",
        rowCount: res.rows.length,
        delimiter: ";",
        hasBom: false,
      });
      toast.success(`Memuat ${res.rows.length} contoh mutasi PBPK resmi.`);
    } catch (err) {
      toast.error(getErrorMessage(err, "Gagal memuat contoh PBPK."));
    }
  };

  const handleDownloadTemplate = async () => {
    await exportCsvEnterprise({
      filename: `template-pbpk-${targetPeriode}.csv`,
      headers: [
        "nolg",
        "nama",
        "kd_kelurahan",
        "rt",
        "rw",
        "alamat",
        "notelp",
        "nometer",
        "kd_merkmeter",
        "kd_rute",
        "kd_goltarif",
        "no_urutrute",
        "mutasian",
      ],
      rows: [
        [
          "00901900821",
          "CONTOH PELANGGAN BARU",
          "1001",
          "01",
          "05",
          "JL. MERDEKA NO. 10",
          "08123456789",
          "A26S-106972",
          "ITRON",
          "CD104",
          "2A2",
          1,
          "PB",
        ],
      ],
    });
    toast.success("Template CSV PBPK berhasil diunduh.");
  };

  const handleExecuteImport = async () => {
    if (rows.length === 0) {
      toast.error("Tidak ada data PBPK untuk diproses.");
      return;
    }

    const startedAtMs = Date.now();
    setIsSubmitting(true);
    setTransfer({
      isActive: true,
      mode: "modal",
      kind: "import",
      phase: "uploading",
      title: `Mengimpor Mutasi PBPK ke DPM ${targetPeriode}`,
      description:
        "Mendaftarkan sambungan baru (PB) dan reaktivasi (PK) ke Master Pelanggan, Water Meter, dan DPM.",
      fileName: fileMeta?.name,
      fileSizeBytes: fileMeta?.sizeBytes,
      totalRows: rows.length,
      processedRows: 0,
      percent: 15,
      statusDetail: "Mengirimkan daftar mutasi PBPK ke server...",
      startedAtMs,
    });

    try {
      const response = await postJsonWithProgress<PbpkImportResponse>(
        IMPORT_API.pbpk,
        { rows, periode: targetPeriode },
        {
          fallbackError: "Gagal mengimpor data PBPK.",
          onUploadProgress: (_loaded, _total, pct) => {
            setTransfer((prev) =>
              prev
                ? {
                    ...prev,
                    phase: "uploading",
                    percent: Math.min(55, Math.max(15, Math.round(pct * 0.55))),
                  }
                : null,
            );
          },
          onServerProcessing: () => {
            setTransfer((prev) =>
              prev
                ? {
                    ...prev,
                    phase: "processing",
                    percent: 78,
                    statusDetail: `Menyinkronkan ${rows.length.toLocaleString("id-ID")} rekening ke database Master & DPM ${targetPeriode}...`,
                  }
                : null,
            );
          },
        },
      );

      const data = response.data;
      const stats: PbpkResultStats = {
        total: data?.total ?? rows.length,
        pb: data?.pb ?? 0,
        pk: data?.pk ?? 0,
        sukses: data?.sukses ?? rows.length,
        gagal: data?.gagal ?? 0,
      };
      setResultStats(stats);
      invalidateClosingCaches();

      setTransfer({
        isActive: true,
        mode: "modal",
        kind: "import",
        phase: stats.gagal > 0 && stats.sukses === 0 ? "failed" : "completed",
        title:
          stats.gagal > 0
            ? "Impor PBPK Selesai dengan Catatan"
            : `Impor PBPK ke DPM ${targetPeriode} Berhasil`,
        fileName: fileMeta?.name,
        fileSizeBytes: fileMeta?.sizeBytes,
        totalRows: stats.total,
        processedRows: stats.total,
        successRows: stats.sukses,
        failedRows: stats.gagal,
        percent: 100,
        statusDetail: `${stats.sukses} berhasil (${stats.pb} PB · ${stats.pk} PK), ${stats.gagal} gagal.`,
        startedAtMs,
        completedAtMs: Date.now(),
      });

      if (stats.gagal > 0) {
        toast.warning(
          `${stats.sukses} baris berhasil, ${stats.gagal} gagal. Periksa rute/urutan dan data baris sebelum mengulang impor.`,
        );
      } else {
        toast.success(
          `Berhasil mendaftarkan ${stats.pb} PB & ${stats.pk} PK ke DPM ${targetPeriode}!`,
        );
      }
    } catch (error) {
      const msg = getErrorMessage(
        error,
        "Terjadi kesalahan saat memproses data PBPK.",
      );
      setTransfer({
        isActive: true,
        mode: "modal",
        kind: "import",
        phase: "failed",
        title: "Impor PBPK Gagal",
        fileName: fileMeta?.name,
        totalRows: rows.length,
        processedRows: 0,
        failedRows: rows.length,
        percent: 0,
        statusDetail: msg,
        startedAtMs,
        completedAtMs: Date.now(),
      });
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClear = () => {
    setRows([]);
    setFileMeta(null);
    setSearchQuery("");
    setResultStats(null);
    setTransfer(null);
    toast.info("Daftar mutasi PBPK telah dikosongkan.");
  };

  const pbCount = React.useMemo(
    () => rows.filter((r) => r.mutasian === "PB").length,
    [rows],
  );
  const pkCount = rows.length - pbCount;

  const filteredRows = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [
        r.nolg,
        r.nama,
        r.alamat,
        r.kd_rute,
        r.kd_goltarif,
        r.nometer,
        r.mutasian,
      ].some((field) => field?.toLowerCase().includes(q)),
    );
  }, [rows, searchQuery]);

  const previewRows = filteredRows.slice(0, IMPORT_LIMITS.pbpkPreviewRows);

  return (
    <div className="space-y-4">
      {/* Navigasi Kembali ke Konsol Tutup Bulan */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-(--ds-gray-100)/70 px-3.5 py-2">
        <div className="flex items-center gap-2 text-xs">
          <Button asChild variant="outline" size="xs" className="bg-card">
            <Link href="/tools-tutup/pbpk">
              <ArrowLeft className="size-3" />
              <span>Kembali ke Konsol 2. PBPK</span>
            </Link>
          </Button>
          <span className="hidden text-muted-foreground sm:inline">
            Impor massal mutasi Pasang Baru &amp; Pasang Kembali yang terhubung
            langsung dengan Konsol Tutup Bulan.
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => void handleLoadSample()}
            disabled={isSubmitting}
          >
            <Sparkles className="size-3" />
            <span>Muat Contoh</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => void handleDownloadTemplate()}
            className="bg-card"
          >
            <Download className="size-3" />
            <span>Template CSV</span>
          </Button>
        </div>
      </div>

      <ImportStatGrid columns={3}>
        <ImportStatCard
          label="Total Rekening PBPK"
          value={rows.length}
          unit="Sambungan"
          caption={fileMeta ? fileMeta.name : "Dari berkas CSV / Excel yang diunggah"}
          icon={FileText}
        />
        <ImportStatCard
          label="Pasang Baru (PB)"
          value={pbCount}
          unit="Baru"
          caption="Pelanggan & Water Meter Baru"
          icon={FolderSync}
          tone="blue"
        />
        <ImportStatCard
          label="Pemasangan Kembali (PK)"
          value={pkCount}
          unit="Aktif"
          caption="Aktivasi Sambungan Eksisting"
          icon={CheckCircle2}
          tone="green"
        />
      </ImportStatGrid>

      <ImportControlPanel
        title="Import PBPK Resmi (Aplikasi Mutasi Eksternal)"
        badge={
          <Badge variant="gray-subtle" size="sm" className="font-mono">
            CSV / XLSX
          </Badge>
        }
        description={`Unggah berkas PBPK untuk mendaftarkan mutasi PB & PK ke DPM ${formatPeriodeLabelId(targetPeriode)} (${targetPeriode}). Periksa rute, urutan, dan nomor meter di pratinjau sebelum mengeksekusi.`}
        hasData={rows.length > 0}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Cari No. Langganan / Nama / Alamat..."
        actions={
          <>
            <NativeSelect
              aria-label="Target Periode DPM"
              value={targetPeriode}
              onChange={(e) => setTargetPeriode(e.target.value)}
              className="w-60 text-xs"
            >
              <option value={periodeAktif}>
                Target DPM: {formatPeriodeLabelId(periodeAktif)} ({periodeAktif}) · Berjalan
              </option>
              <option value={computeNextPeriode(periodeAktif)}>
                Target DPM: {formatPeriodeLabelId(computeNextPeriode(periodeAktif))} ({computeNextPeriode(periodeAktif)}) · Bulan Depan
              </option>
            </NativeSelect>

            <Button
              onClick={() => void handleExecuteImport()}
              disabled={isSubmitting || rows.length === 0}
            >
              <FolderSync className="size-3.5" />
              {isSubmitting
                ? "Memproses..."
                : `Eksekusi Import ke DPM (${rows.length})`}
            </Button>
          </>
        }
      />

      <EnterpriseFileDropzone
        accept=".csv,.txt,.xlsx,.xls"
        label="Unggah Berkas CSV / Excel Mutasi PBPK"
        hint="Tarik & lepas berkas PBPK (.csv, .xlsx, .xls) ke area ini atau klik Pilih Berkas"
        disabled={isSubmitting}
        fileMeta={fileMeta}
        onFileSelected={handleFileSelected}
        onClear={handleClear}
      />

      {transfer?.mode === "inline" && (
        <EnterpriseTransferProgress
          transfer={transfer}
          onDismiss={() => setTransfer(null)}
        />
      )}

      {resultStats && (
        <ImportResultBanner
          tone={resultStats.gagal > 0 ? "red" : "green"}
          title={
            resultStats.gagal > 0
              ? "Sinkronisasi PBPK Sebagian Gagal"
              : "Sinkronisasi PBPK Berhasil"
          }
          description={`Total ${resultStats.total} data: ${resultStats.sukses} berhasil, ${resultStats.gagal} gagal (${resultStats.pb} Pasang Baru, ${resultStats.pk} Pemasangan Kembali).`}
          actions={
            <Button asChild size="sm">
              <Link href="/tools-tutup/pbpk">
                <span>Lanjut Input Stand di 2. PBPK</span>
                <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          }
        />
      )}

      {rows.length > 0 && (
        <ImportTablePanel
          summary={[
            `Target DPM periode ${targetPeriode}`,
            `${rows.length} Sambungan`,
            ...(filteredRows.length > previewRows.length
              ? [
                  `Menampilkan ${previewRows.length} dari ${filteredRows.length} hasil`,
                ]
              : []),
          ]}
        >
          <ImportDataTable
            columns={COLUMNS}
            rows={previewRows}
            getRowKey={(row, index) => `${row.nolg}-${index}`}
            empty={{
              icon: FileText,
              title: "Tidak ada data cocok",
              description: `Tidak ditemukan data yang sesuai dengan kata kunci "${searchQuery}".`,
            }}
          />
        </ImportTablePanel>
      )}

      {transfer?.mode === "modal" && (
        <EnterpriseTransferProgress
          transfer={transfer}
          onDismiss={() => setTransfer(null)}
        />
      )}
    </div>
  );
}
