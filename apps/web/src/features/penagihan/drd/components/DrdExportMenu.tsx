"use client";

import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { DrdTab } from "@/server/services/dashboard/drd.service";

export function DrdExportMenu({
  tab,
  disabled,
  busy,
  onExport,
}: {
  tab: DrdTab;
  disabled?: boolean;
  busy?: boolean;
  onExport: (mode: "workbook" | "tab") => void;
}) {
  const canCsv = tab !== "ringkasan";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || busy}
          className="bg-card"
        >
          <Download className="size-3.5" />
          <span className="hidden sm:inline">
            {busy ? "Mengekspor..." : "Ekspor"}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          Ekspor Laporan DRD (data penuh, bukan hanya halaman aktif)
        </DropdownMenuLabel>
        <DropdownMenuItem onClick={() => onExport("workbook")}>
          <FileSpreadsheet className="size-4" />
          <div className="flex flex-col">
            <span className="text-xs font-medium">
              Buku Kerja Excel (.xlsx · 6 Sheet)
            </span>
            <span className="text-[11px] text-muted-foreground">
              Ikhtisar, Tarif, Kelurahan, Rute, TAA, Buku Besar
            </span>
          </div>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!canCsv} onClick={() => onExport("tab")}>
          <FileText className="size-4" />
          <div className="flex flex-col">
            <span className="text-xs font-medium">CSV Penuh Tab Aktif</span>
            <span className="text-[11px] text-muted-foreground">
              {canCsv
                ? "100% baris sesuai filter aktif"
                : "Pilih pilar 2–5 untuk ekspor CSV"}
            </span>
          </div>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
