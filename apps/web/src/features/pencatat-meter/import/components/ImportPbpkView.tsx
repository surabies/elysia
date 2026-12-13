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
import {
  getSharedClosingPeriode,
  invalidateClosingCaches,
  setSharedClosingPeriode,
} from "@/features/penagihan/closing/lib/closing-cache";
import type { PeriodeDaftarItem } from "@/features/penagihan/closing/types";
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
  const [targetPeriode, setTargetPeriode] = React.useState(() =>
    getSharedClosingPeriode({ ssrSafe: true }),
  );
  const [daftarPeriode, setDaftarPeriode] = React.useState<PeriodeDaftarItem[]>(
    [],
  );
  const [lockedPeriodes, setLockedPeriodes] = React.useState<string[]>([]);
  const [rows, setRows] = React.useState<PbpkRow[]>([]);
  const [fileMeta, setFileMeta] = React.useState<InspectedFileMetadata | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [transfer, setTransfer] =
    React.useState<EnterpriseTransferState | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    const shared = getSharedClosingPeriode();
    if (shared) {
      setTargetPeriode(shared);
    }
    fetchPeriodeKerjaInfo().then((info) => {
      if (cancelled || !info?.periodeAktif) return;
      setPeriodeAktif(info.periodeAktif);
      setDaftarPeriode(info.daftarPeriode ?? []);
      const locked = (info.daftarPeriode ?? [])
        .filter((item) => item.status === "TERKUNCI")
        .map((item) => item.periode);
      setLockedPeriodes(locked);
      const currentShared = getSharedClosingPeriode();
      setTargetPeriode(currentShared || info.periodeAktif);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleTargetPeriodeChange = (nextPeriode: string) => {
    setTargetPeriode(nextPeriode);
    setSharedClosingPeriode(nextPeriode);
    if (lockedPeriodes.includes(nextPeriode)) {
      toast.error(
        `Periode ${formatPeriodeLabelId(nextPeriode)} (${nextPeriode}) Sudah Terkunci`,
        {
          description:
            "Tutup buku periode ini telah selesai (TERKUNCI). Impor PBPK tidak diizinkan pada periode yang telah ditutup.",
        },
      );
    }
  };

  const periodeSelectOptions = React.useMemo(() => {
    const map = new Map<
      string,
      { periode: string; labelSuffix: string }
    >();
    for (const item of daftarPeriode) {
      map.set(item.periode, {
        periode: item.periode,
        labelSuffix: item.status === "TERKUNCI" ? "TERKUNCI" : "Berjalan",
      });
    }
    if (!map.has(periodeAktif)) {
      map.set(periodeAktif, {
        periode: periodeAktif,
        labelSuffix: lockedPeriodes.includes(periodeAktif)
          ? "TERKUNCI"
          : "Berjalan",
      });
    }
    const nextOfActive = computeNextPeriode(periodeAktif);
    if (!map.has(nextOfActive)) {
      map.set(nextOfActive, {
        periode: nextOfActive,
        labelSuffix: "Bulan Depan",
      });
    }
    if (!map.has(targetPeriode)) {
      map.set(targetPeriode, {
        periode: targetPeriode,
        labelSuffix: lockedPeriodes.includes(targetPeriode)
          ? "TERKUNCI"
          : "Terpilih",
      });
    }
    return Array.from(map.values()).sort((a, b) =>
      b.periode.localeCompare(a.periode),
    );
  }, [daftarPeriode, periodeAktif, lockedPeriodes, targetPeriode]);

  const isTargetPeriodeLocked = React.useMemo(
    () => lockedPeriodes.includes(targetPeriode),
    [lockedPeriodes, targetPeriode],
  );

  const detectedLockedFilePeriode = React.useMemo(() => {
    if (rows.length === 0 || lockedPeriodes.length === 0) return null;
    const lockedSet = new Set(lockedPeriodes);
    const nameMatch = fileMeta?.name?.match(/(20\d{2}(?:0[1-9]|1[0-2]))/);
    if (nameMatch?.[1] && lockedSet.has(nameMatch[1])) {
      return nameMatch[1];
    }
    for (const row of rows) {
      if (row.mutasian !== "PB" || !row.tglaktif) continue;
      const isoMatch = row.tglaktif.match(/^(20\d{2})[-/](0[1-9]|1[0-2])/);
      if (isoMatch) {
        const candidate = `${isoMatch[1]}${isoMatch[2]}`;
        if (lockedSet.has(candidate)) return candidate;
      }
      const dmyMatch = row.tglaktif.match(/^\d{1,2}[-/](0[1-9]|1[0-2])[-/](20\d{2})/);
      if (dmyMatch) {
        const candidate = `${dmyMatch[2]}${dmyMatch[1]}`;
        if (lockedSet.has(candidate)) return candidate;
      }
    }
    return null;
  }, [rows, fileMeta?.name, lockedPeriodes]);

  const isImportBlockedByLock =
    isTargetPeriodeLocked || Boolean(detectedLockedFilePeriode);

  const lastLockedToastKeyRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!detectedLockedFilePeriode) {
      lastLockedToastKeyRef.current = null;
      return;
    }
    const toastKey = `${fileMeta?.name ?? "file"}:${detectedLockedFilePeriode}`;
    if (lastLockedToastKeyRef.current === toastKey) return;
    lastLockedToastKeyRef.current = toastKey;
    toast.error(
      `Impor Ditolak — Berkas PBPK Periode ${formatPeriodeLabelId(detectedLockedFilePeriode)} (${detectedLockedFilePeriode}) Sudah Terkunci`,
      {
        description: `Periode ${detectedLockedFilePeriode} telah selesai closing (TERKUNCI) dan ditutup rapat. Sistem menolak impor berkas PBPK bulan yang sudah ditutup.`,
      },
    );
  }, [detectedLockedFilePeriode, fileMeta?.name]);

  const handleFileSelected = async (file: File) => {
    const startedAtMs = Date.now();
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
    if (isImportBlockedByLock) {
      const lockedPer = detectedLockedFilePeriode ?? targetPeriode;
      toast.error(
        `Impor ditolak: Periode ${formatPeriodeLabelId(lockedPer)} (${lockedPer}) sudah closing (TERKUNCI).`,
      );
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

      const data = response.data ?? response;
      const effectiveDpmPeriode =
        data?.effectivePeriode ?? targetPeriode;
      const stats: PbpkResultStats = {
        total: data?.total ?? rows.length,
        pb: data?.pb ?? 0,
        pk: data?.pk ?? 0,
        sukses: data?.sukses ?? rows.length,
        gagal: data?.gagal ?? 0,
        requestedPeriode: data?.requestedPeriode ?? targetPeriode,
        effectivePeriode: effectiveDpmPeriode,
        redirectedFromLockedPeriode: Boolean(data?.redirectedFromLockedPeriode),
        detail: data?.detail ?? [],
      };
      invalidateClosingCaches();

      setTransfer({
        isActive: true,
        mode: "modal",
        kind: "import",
        phase: stats.gagal > 0 && stats.sukses === 0 ? "failed" : "completed",
        title:
          stats.gagal > 0 && stats.sukses === 0
            ? "Impor PBPK Gagal"
            : stats.gagal > 0
              ? "Impor PBPK Selesai dengan Catatan"
              : `Impor PBPK ke DPM ${effectiveDpmPeriode} Berhasil`,
        fileName: fileMeta?.name,
        fileSizeBytes: fileMeta?.sizeBytes,
        totalRows: stats.total,
        processedRows: stats.total,
        successRows: stats.sukses,
        failedRows: stats.gagal,
        percent: 100,
        statusDetail: `${stats.sukses} berhasil (${stats.pb} PB · ${stats.pk} PK), ${stats.gagal} gagal · Target DPM ${effectiveDpmPeriode}.`,
        startedAtMs,
        completedAtMs: Date.now(),
      });

      const failedSample = (stats.detail ?? [])
        .filter((item) => item.status === "FAILED")
        .slice(0, 3)
        .map((item) => `${item.nolg}: ${item.error || "Gagal"}`)
        .join(" · ");

      if (stats.gagal > 0 && stats.sukses === 0) {
        toast.error("Sinkronisasi PBPK Gagal", {
          description:
            failedSample ||
            `Seluruh ${stats.gagal} baris gagal diproses pada periode ${effectiveDpmPeriode}.`,
        });
      } else if (stats.gagal > 0) {
        toast.warning("Sinkronisasi PBPK Sebagian Gagal", {
          description: `${stats.sukses} berhasil (${stats.pb} PB · ${stats.pk} PK), ${stats.gagal} gagal.${failedSample ? ` ${failedSample}` : ""}`,
        });
      } else {
        toast.success(`Sinkronisasi PBPK ke DPM ${effectiveDpmPeriode} Berhasil`, {
          description: `Total ${stats.total} data terserap (${stats.pb} Pasang Baru · ${stats.pk} Pemasangan Kembali).`,
        });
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
      {/* Navigasi ke Menu Langganan Mutasi PBPK & Konsol Tutup Bulan */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-(--ds-gray-100)/70 px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Button asChild variant="outline" size="xs" className="bg-card">
            <Link href="/pelanggan/mutasi-pbpk">
              <ArrowLeft className="size-3" />
              <span>Menu Langganan · Mutasi PBPK</span>
            </Link>
          </Button>
          <Button asChild variant="outline" size="xs" className="bg-card">
            <Link href="/tools-tutup/pbpk">
              <span>Konsol 2. PBPK</span>
              <ArrowRight className="size-3" />
            </Link>
          </Button>
          <span className="hidden text-muted-foreground md:inline">
            Impor massal mutasi Pasang Baru &amp; Pasang Kembali ke DPM aktif.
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
              onChange={(e) => handleTargetPeriodeChange(e.target.value)}
              className="w-64 text-xs"
            >
              {periodeSelectOptions.map((opt) => (
                <option key={opt.periode} value={opt.periode}>
                  Target DPM: {formatPeriodeLabelId(opt.periode)} ({opt.periode}) · {opt.labelSuffix}
                </option>
              ))}
            </NativeSelect>

            <Button
              onClick={() => void handleExecuteImport()}
              disabled={isSubmitting || rows.length === 0 || isImportBlockedByLock}
            >
              <FolderSync className="size-3.5" />
              {isSubmitting
                ? "Memproses..."
                : isImportBlockedByLock
                  ? `Terkunci (${detectedLockedFilePeriode ?? targetPeriode})`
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
