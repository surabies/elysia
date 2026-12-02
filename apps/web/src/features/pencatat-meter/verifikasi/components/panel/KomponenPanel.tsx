"use client";

import * as React from "react";
import { ArrowDown01Icon } from "@/components/icons/ikon-lucide";
import {
  HugeiconsIcon,
  type IconSvgElement,
} from "@/components/icons/IconRenderer";
import { cn } from "@/lib/utils";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { ReuiEmptyState } from "@/components/layout/reui-shell";
import {
  KELAS_JUDUL_PANEL,
  KELAS_TEKS_META,
} from "../../lib/tema-verifikasi";
import { HistoriPemakaian } from "../HistoriPemakaian";
import type { PembacaanPanelRingkas } from "../../types";

export function Bagian({
  judul,
  children,
}: {
  judul: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className={cn("text-center text-muted-foreground", KELAS_JUDUL_PANEL)}>
        {judul}
      </p>
      {children}
    </div>
  );
}

export function Seksi({
  judul,
  awalBuka = true,
  children,
}: {
  judul: string;
  awalBuka?: boolean;
  children: React.ReactNode;
}) {
  const [buka, setBuka] = React.useState(awalBuka);

  return (
    <Collapsible
      open={buka}
      onOpenChange={setBuka}
      className="w-full min-w-0 border-b border-dashed border-(--shell-line) last:border-b-0"
    >
      <CollapsibleTrigger
        className={cn(
          "group flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-1.5 py-2.5 text-left text-(--shell-ink) transition-colors hover:bg-(--shell-tint)",
          KELAS_JUDUL_PANEL,
        )}
      >
        <span className="truncate text-xs font-medium tracking-tight text-(--shell-ink)">
          {judul}
        </span>
        <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-(--shell-pill) text-(--shell-ink-icon) transition-transform group-data-[state=open]:rotate-180">
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            strokeWidth={2}
            className="size-3"
            aria-hidden
          />
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className="w-full min-w-0 overflow-hidden px-0.5 pb-3 pt-0.5">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

export function InfoPelanggan({
  nama,
  nomor,
  kondisi,
  alamat,
}: {
  nama: string;
  nomor: string;
  kondisi?: string | null;
  alamat?: string | null;
}) {
  const baris: {
    label: string;
    nilai: string | null | undefined;
    mono?: boolean;
  }[] = [
    { label: "No. Pel", nilai: nomor, mono: true },
    { label: "Kondisi", nilai: kondisi },
    { label: "Alamat", nilai: alamat },
  ];
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-[16px] bg-(--shell-tint) p-3 text-(--shell-ink)">
      <p className="min-w-0 text-[13px] leading-snug font-semibold break-words [overflow-wrap:anywhere] text-(--shell-ink)">
        {nama}
      </p>
      <dl className="divide-y divide-dashed divide-(--shell-line) border-t border-dashed border-(--shell-line) text-xs">
        {baris
          .filter((b) => b.nilai)
          .map((b) => (
            <div
              key={b.label}
              className="grid grid-cols-[4.25rem_minmax(0,1fr)] items-start gap-2 py-1.5"
            >
              <dt className={KELAS_TEKS_META}>{b.label}</dt>
              <dd
                className={cn(
                  "min-w-0 break-words [overflow-wrap:anywhere] text-(--shell-ink)",
                  b.mono && "font-mono",
                )}
              >
                {b.nilai}
              </dd>
            </div>
          ))}
      </dl>
    </div>
  );
}

export function RingkasanPelanggan({
  nama,
  nomor,
  kondisi,
  alamat,
  pembacaan,
  pelangganId,
  peringatan,
  catatanPembacaan,
}: {
  nama: string;
  nomor: string;
  kondisi?: string | null;
  alamat?: string | null;
  pembacaan?: PembacaanPanelRingkas;
  pelangganId?: string | null | undefined;
  peringatan?: React.ReactNode;
  catatanPembacaan?: string;
}) {
  return (
    <Seksi judul="Informasi Pelanggan">
      <div className="flex flex-col gap-2">
        <InfoPelanggan
          nama={nama}
          nomor={nomor}
          kondisi={kondisi}
          alamat={alamat}
        />
        {peringatan}
        {pembacaan && (
          <div className="flex flex-col rounded-[16px] border border-(--shell-line) bg-(--shell-sheet) p-2.5">
            <HistoriPemakaian
              pelangganId={pelangganId}
              terkini={pembacaan}
              catatan={catatanPembacaan}
            />
          </div>
        )}
      </div>
    </Seksi>
  );
}

export function PanelKosong({
  icon,
  pesan,
}: {
  icon: IconSvgElement;
  pesan: string;
}) {
  return (
    <ReuiEmptyState
      icon={
        <HugeiconsIcon
          icon={icon}
          strokeWidth={1.8}
          className="size-5 text-muted-foreground"
          aria-hidden
        />
      }
      description={pesan}
      className="py-12"
    />
  );
}

export function PanelMemuat() {
  return (
    <div
      className="flex flex-col gap-2.5 p-2"
      aria-label="Memuat laporan pertama"
    >
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="h-16 w-full rounded-2xl" />
      <Skeleton className="h-20 w-full rounded-2xl" />
    </div>
  );
}
