"use client";

import * as React from "react";
import {
  formatBytesId,
  type EnterpriseTransferState,
} from "@/features/penagihan/closing/lib/closing-transfer";
import type { DrdTab } from "@/server/services/dashboard/drd.service";
import { fetchDrdExportDataset } from "../lib/drd-api";
import {
  exportDrdTabCsv,
  exportDrdWorkbook,
  type DrdExportProgress,
  type DrdExportResult,
} from "../lib/drd-export";

export interface DrdExportFilters {
  periode: string;
  tab: DrdTab;
  q?: string;
  tarif?: string;
  rute?: string;
  kelurahan?: string;
  kondisi?: string;
}

function isAbortError(err: unknown) {
  return (
    err instanceof DOMException
      ? err.name === "AbortError"
      : err instanceof Error && err.name === "AbortError"
  );
}

/** Orkestrasi ekspor DRD penuh (CSV tab / Excel multi-sheet) dengan progres enterprise. */
export function useDrdExport() {
  const [transfer, setTransfer] =
    React.useState<EnterpriseTransferState | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const busyRef = React.useRef(false);

  const run = React.useCallback(
    async (mode: "workbook" | "tab", filters: DrdExportFilters) => {
      if (busyRef.current) return;
      if (mode === "tab" && filters.tab === "ringkasan") return;
      busyRef.current = true;

      const controller = new AbortController();
      abortRef.current = controller;
      const startedAtMs = Date.now();
      const fileName =
        mode === "workbook"
          ? `drd-buku-kerja-${filters.periode}.xlsx`
          : `drd-${filters.tab}-${filters.periode}.csv`;
      const base: EnterpriseTransferState = {
        isActive: true,
        mode: "inline",
        kind: "download",
        phase: "uploading",
        title:
          mode === "workbook"
            ? `Menyusun Buku Kerja Excel DRD (${filters.periode})`
            : `Mengekspor CSV Penuh DRD (${filters.periode})`,
        fileName,
        percent: 8,
        statusDetail: "Mengambil dataset lengkap dari server...",
        startedAtMs,
        canCancel: true,
      };
      setTransfer(base);

      const onProgress = (p: DrdExportProgress) =>
        setTransfer((prev) => ({
          ...(prev ?? base),
          phase: "processing",
          percent: Math.min(99, p.percent),
          statusDetail: p.detail,
          processedRows: p.processedRows,
          totalRows: p.totalRows,
          canCancel: false,
        }));

      try {
        const dataset = await fetchDrdExportDataset({
          periode: filters.periode,
          mode,
          tab:
            mode === "tab"
              ? (filters.tab as Exclude<DrdTab, "ringkasan">)
              : undefined,
          q: filters.q,
          tarif: filters.tarif,
          rute: filters.rute,
          kelurahan: filters.kelurahan,
          kondisi: filters.kondisi,
          signal: controller.signal,
        });
        if (controller.signal.aborted) throw new DOMException("", "AbortError");
        setTransfer((prev) => ({
          ...(prev ?? base),
          phase: "processing",
          percent: 40,
          statusDetail: "Dataset diterima. Menyusun berkas...",
          canCancel: false,
        }));

        let result: DrdExportResult;
        if (dataset.mode === "workbook") {
          result = await exportDrdWorkbook(dataset, onProgress);
        } else {
          result = await exportDrdTabCsv(dataset, controller.signal, onProgress);
        }

        setTransfer({
          ...base,
          phase: "completed",
          isActive: false,
          title:
            mode === "workbook"
              ? "Buku Kerja Excel DRD Berhasil Diunduh"
              : "CSV Penuh DRD Berhasil Diunduh",
          fileName: result.filename,
          fileSizeBytes: result.byteSize,
          percent: 100,
          totalRows: result.rowCount,
          processedRows: result.rowCount,
          successRows: result.rowCount,
          statusDetail: `${result.rowCount.toLocaleString("id-ID")} baris · ${formatBytesId(result.byteSize)}`,
          completedAtMs: Date.now(),
          canCancel: false,
        });
      } catch (err) {
        if (isAbortError(err) || controller.signal.aborted) {
          setTransfer({
            ...base,
            phase: "cancelled",
            isActive: false,
            percent: 0,
            statusDetail: "Ekspor dibatalkan. Tidak ada berkas yang diunduh.",
            canCancel: false,
            completedAtMs: Date.now(),
          });
        } else {
          setTransfer({
            ...base,
            phase: "failed",
            isActive: false,
            percent: 0,
            statusDetail:
              err instanceof Error ? err.message : "Ekspor DRD gagal.",
            errorHint:
              "Periksa koneksi lalu coba lagi. Data DRD di server tidak berubah.",
            canCancel: false,
            completedAtMs: Date.now(),
          });
        }
      } finally {
        busyRef.current = false;
        abortRef.current = null;
      }
    },
    [],
  );

  const cancel = React.useCallback(() => {
    abortRef.current?.abort();
  }, []);
  const dismiss = React.useCallback(() => setTransfer(null), []);

  return {
    transfer,
    busy: Boolean(transfer?.isActive),
    run,
    cancel,
    dismiss,
  };
}
