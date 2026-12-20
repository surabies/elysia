// features/dashboard/import/components/ImportRNomorView.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  FileText,
  ShieldAlert,
  UserMinus,
} from "lucide-react";
import { Badge, Button } from "@cater/ui";
import {
  EnterpriseFileDropzone,
  EnterpriseTransferProgress,
} from "@/features/penagihan/closing/components/shared";
import { invalidateClosingCaches } from "@/features/penagihan/closing/lib/closing-cache";
import {
  detectCsvTextMetadata,
  exportCsvEnterprise,
  postJsonWithProgress,
  readTextFileWithProgress,
  type EnterpriseTransferState,
  type InspectedFileMetadata,
} from "@/features/penagihan/closing/lib/closing-transfer";
import { getErrorMessage } from "../lib/import-api";
import { IMPORT_API } from "../lib/import-config";
import { parseRNomorCsv } from "../lib/import-parsers";
import { formatAngka } from "../lib/import-ui";
import type {
  BatchImportResponse,
  ImportBatchStats,
  RNomorRow,
} from "../types/import.types";
import { ImportDataTable, type ImportColumn } from "./shared/ImportDataTable";
import {
  ImportControlPanel,
  ImportTablePanel,
} from "./shared/ImportPanels";
import { ImportResultBanner } from "./shared/ImportResultBanner";
import { ImportStatCard, ImportStatGrid } from "./shared/ImportStatCard";

const COLUMNS: ImportColumn<RNomorRow>[] = [
  {
    id: "nolg",
    header: "No. Langganan",
    cell: (row) => row.nolg,
    cellClassName: "text-label-13-mono text-foreground",
  },
  {
    id: "nama",
    header: "Nama Pelanggan",
    cell: (row) => row.nama,
    cellClassName: "text-label-13",
  },
  {
    id: "alamat",
    header: "Alamat Sambungan",
    cell: (row) => row.alamat,
    cellClassName: "text-copy-13 text-muted-foreground",
  },
  {
    id: "tglPutus",
    header: "Tanggal Putus",
    cell: (row) => row.tglPutus,
    cellClassName: "text-copy-13-mono",
  },
  {
    id: "nomorBa",
    header: "Nomor BA",
    cell: (row) => row.nomorBa,
    cellClassName: "text-copy-13-mono",
  },
  {
    id: "standCabut",
    header: "Stand Cabut",
    cell: (row) =>
      row.standCabut === undefined ? "—" : `${row.standCabut} m³`,
    cellClassName: "text-label-13-mono text-(--ds-red-900) font-semibold",
  },
  {
    id: "alasan",
    header: "Alasan Pemutusan",
    cell: (row) => (
      <span className="block max-w-65 truncate" title={row.alasan}>
        {row.alasan}
      </span>
    ),
    cellClassName: "text-copy-13 text-muted-foreground",
  },
];

export function ImportRNomorView() {
  const [items, setItems] = React.useState<RNomorRow[]>([]);
  const [fileMeta, setFileMeta] = React.useState<InspectedFileMetadata | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [resultStats, setResultStats] = React.useState<ImportBatchStats | null>(
    null,
  );
  const [transfer, setTransfer] =
    React.useState<EnterpriseTransferState | null>(null);

  const handleFileSelected = async (file: File) => {
    const startedAtMs = Date.now();
    setResultStats(null);
    setTransfer({
      isActive: true,
      mode: "inline",
      kind: "upload",
      phase: "validating",
      title: "Membaca & Memvalidasi Berkas R-Nomor",
      fileName: file.name,
      fileSizeBytes: file.size,
      percent: 10,
      startedAtMs,
    });

    try {
      const text = await readTextFileWithProgress(file, (_loaded, _total, pct) => {
        setTransfer((prev) =>
          prev ? { ...prev, percent: Math.max(10, pct) } : null,
        );
      });
      const parsed = parseRNomorCsv(text);
      if (parsed.length === 0) {
        throw new Error(
          "Format CSV tidak dikenali atau tidak ada baris R-Nomor valid.",
        );
      }

      const meta = detectCsvTextMetadata(text, file);
      meta.rowCount = parsed.length;
      setItems(parsed);
      setFileMeta(meta);
      setTransfer({
        isActive: true,
        mode: "inline",
        kind: "upload",
        phase: "completed",
        title: "Berkas R-Nomor Siap Dieksekusi",
        fileName: meta.name,
        fileSizeBytes: meta.sizeBytes,
        totalRows: parsed.length,
        processedRows: parsed.length,
        successRows: parsed.length,
        percent: 100,
        statusDetail: `${parsed.length.toLocaleString("id-ID")} rekening pemutusan siap diverifikasi sebelum eksekusi.`,
        startedAtMs,
        completedAtMs: Date.now(),
      });
      toast.success(
        `Berhasil membaca ${parsed.length.toLocaleString("id-ID")} baris dari ${file.name}.`,
      );
    } catch (err) {
      const msg = getErrorMessage(err, "Gagal membaca berkas R-Nomor.");
      setItems([]);
      setFileMeta(null);
      setTransfer({
        isActive: true,
        mode: "inline",
        kind: "upload",
        phase: "failed",
        title: "Validasi Berkas R-Nomor Gagal",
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

  const handleDownloadTemplate = async () => {
    await exportCsvEnterprise({
      filename: "template-r-nomor.csv",
      delimiter: ",",
      headers: [
        "nolg",
        "nama",
        "alamat",
        "tgl_putus",
        "nomor_ba",
        "stand_cabut",
        "alasan",
      ],
      rows: [
        [
          "00703600750",
          "CONTOH PELANGGAN PUTUS",
          "JL. ASIA AFRIKA NO. 12",
          "2026-11-20",
          "BA-RN/11/2026/001",
          452,
          "Tunggakan > 3 bulan",
        ],
      ],
    });
    toast.success("Template CSV R-Nomor berhasil diunduh.");
  };

  const handleImport = async () => {
    if (items.length === 0) {
      toast.error("Tidak ada rekening R-Nomor untuk diproses.");
      return;
    }

    const startedAtMs = Date.now();
    setIsSubmitting(true);
    setTransfer({
      isActive: true,
      mode: "modal",
      kind: "import",
      phase: "uploading",
      title: `Mengeksekusi Pemutusan R-Nomor (${items.length} SL)`,
      description:
        "Memperbarui status master menjadi NON AKTIF (R) dan menjadwalkan bacaan akhir.",
      fileName: fileMeta?.name,
      fileSizeBytes: fileMeta?.sizeBytes,
      totalRows: items.length,
      processedRows: 0,
      percent: 15,
      statusDetail: "Mengirimkan daftar pemutusan R-Nomor ke server...",
      startedAtMs,
    });

    try {
      const response = await postJsonWithProgress<BatchImportResponse>(
        IMPORT_API.rNomor,
        {
          items: items.map(
            ({ nolg, tglPutus, nomorBa, standCabut, alasan }) => ({
              nolg,
              tglPutus,
              nomorBa,
              standCabut,
              alasan,
            }),
          ),
        },
        {
          fallbackError: "Gagal memproses pemutusan R-Nomor.",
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
                    statusDetail: `Memperbarui status ${items.length.toLocaleString("id-ID")} rekening pada transaksi database...`,
                  }
                : null,
            );
          },
        },
      );

      const data = response.data;
      const stats: ImportBatchStats = {
        total: data?.total ?? items.length,
        sukses: data?.sukses ?? items.length,
        gagal: data?.gagal ?? 0,
      };
      setResultStats(stats);
      invalidateClosingCaches();

      setTransfer({
        isActive: true,
        mode: "modal",
        kind: "import",
        phase: stats.gagal > 0 && stats.sukses === 0 ? "failed" : "completed",
        title: "Pemutusan R-Nomor Selesai Diproses",
        fileName: fileMeta?.name,
        fileSizeBytes: fileMeta?.sizeBytes,
        totalRows: stats.total,
        processedRows: stats.total,
        successRows: stats.sukses,
        failedRows: stats.gagal,
        percent: 100,
        statusDetail: `${stats.sukses} rekening diubah menjadi NON AKTIF (R), ${stats.gagal} gagal.`,
        startedAtMs,
        completedAtMs: Date.now(),
      });
      if (stats.gagal > 0) {
        const description = `${stats.sukses} berhasil, ${stats.gagal} gagal.`;
        if (stats.sukses > 0) {
          toast.warning("Impor R-Nomor selesai dengan kegagalan", { description });
        } else {
          toast.error("Impor R-Nomor gagal", { description });
        }
      } else {
        toast.success(
          `Berhasil memproses pemutusan untuk ${stats.sukses} rekening R-Nomor!`,
        );
      }
    } catch (error) {
      const msg = getErrorMessage(
        error,
        "Terjadi kesalahan saat memproses pemutusan R-Nomor.",
      );
      setTransfer({
        isActive: true,
        mode: "modal",
        kind: "import",
        phase: "failed",
        title: "Pemutusan R-Nomor Gagal",
        fileName: fileMeta?.name,
        totalRows: items.length,
        processedRows: 0,
        failedRows: items.length,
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
    setItems([]);
    setFileMeta(null);
    setSearchQuery("");
    setResultStats(null);
    setTransfer(null);
    toast.info("Daftar rekening pemutusan R-Nomor telah dikosongkan.");
  };

  const tanggalTerdekat = React.useMemo(() => {
    if (items.length === 0) return "-";
    const dates = items.map((item) => item.tglPutus).filter(Boolean);
    return dates.length > 0 ? [...dates].sort()[0] : "-";
  }, [items]);

  const totalStandCabut = React.useMemo(
    () => items.reduce((sum, item) => sum + (item.standCabut || 0), 0),
    [items],
  );

  const filteredItems = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      [item.nolg, item.nama, item.alamat, item.nomorBa, item.alasan].some(
        (field) => field?.toLowerCase().includes(q),
      ),
    );
  }, [items, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Navigasi Kembali ke Konsol Tutup Bulan */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-(--ds-gray-100)/70 px-3.5 py-2">
        <div className="flex items-center gap-2 text-xs">
          <Button asChild variant="outline" size="xs" className="bg-card">
            <Link href="/tools-tutup/monitoring-tutup-bulan">
              <ArrowLeft className="size-3" />
              <span>Kembali ke Konsol 5. Tutup Bulan</span>
            </Link>
          </Button>
          <span className="hidden text-muted-foreground sm:inline">
            Rekonsiliasi pemutusan sambungan (R-Nomor) untuk integritas roster
            Master &amp; DPM.
          </span>
        </div>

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

      <ImportStatGrid columns={4}>
        <ImportStatCard
          label="Total Rekening"
          value={formatAngka(items.length)}
          unit="Rekening"
          caption={fileMeta ? fileMeta.name : "Rekening siap diproses"}
          icon={FileText}
        />
        <ImportStatCard
          label="Status Diajukan"
          value={formatAngka(items.length)}
          unit="Diajukan"
          caption="Pemutusan sambungan"
          icon={UserMinus}
        />
        <ImportStatCard
          label="Tanggal Awal"
          value={tanggalTerdekat}
          unit="Terdekat"
          caption="Pemutusan terdekat"
          icon={AlertTriangle}
          tone="amber"
        />
        <ImportStatCard
          label="Stand Cabut"
          value={formatAngka(totalStandCabut)}
          unit="m³"
          caption="Total stand akhir pengangkatan"
          icon={ShieldAlert}
          tone="red"
        />
      </ImportStatGrid>

      <ImportControlPanel
        title="Import R-Nomor (Pemutusan Pelanggan)"
        badge={
          <Badge variant="gray-subtle" size="sm" className="font-mono">
            CSV / TXT
          </Badge>
        }
        description="R-Nomor mengubah status master dan menyiapkan target bacaan akhir pada bulan berikutnya. Tanggal putus dan stand cabut harus valid."
        hasData={items.length > 0}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Cari No. Langganan / Nama / Alamat..."
        actions={
          <Button
            variant="destructive"
            onClick={() => void handleImport()}
            disabled={isSubmitting || items.length === 0}
          >
            <ShieldAlert className="size-3.5" />
            {isSubmitting
              ? "Memproses..."
              : `Eksekusi Pemutusan (R) (${items.length})`}
          </Button>
        }
      />

      <EnterpriseFileDropzone
        accept=".csv,.txt,text/csv"
        label="Unggah Berkas CSV R-Nomor"
        hint="Tarik & lepas daftar rekening pemutusan pelanggan (.csv / .txt) atau klik Pilih Berkas"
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
          tone="red"
          title="Pemutusan R-Nomor Selesai Diproses"
          description={`Total ${resultStats.total} pelanggan: ${resultStats.sukses} status diubah menjadi NON AKTIF (R), ${resultStats.gagal} gagal.`}
          actions={<Badge variant="red-subtle">Status: Diputus</Badge>}
        />
      )}

      {items.length > 0 && (
        <ImportTablePanel
          summary={[
            `${items.length} Rekening Siap Cabut`,
            "Verifikasi nomor Berita Acara (BA)",
          ]}
          aside={
            <AlertTriangle
              className="size-4 text-(--ds-red-700)"
              aria-label="Peringatan pemutusan"
            />
          }
        >
          <ImportDataTable
            columns={COLUMNS}
            rows={filteredItems}
            getRowKey={(row) => row.nolg}
            empty={{
              icon: FileText,
              title: "Tidak ada data cocok",
              description: `Tidak ditemukan rekening yang cocok dengan kata kunci "${searchQuery}".`,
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
