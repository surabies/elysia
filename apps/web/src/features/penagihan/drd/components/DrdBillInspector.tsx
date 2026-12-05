"use client";

import * as React from "react";
import {
  AlertTriangle,
  CalendarClock,
  Camera,
  CheckCircle2,
  Copy,
  Droplets,
  Gauge,
  Loader2,
  MapPin,
  Receipt,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  formatAngkaId,
  formatPeriodeLabelId,
  formatRupiahId,
  formatTanggalWaktuId,
} from "@/features/penagihan/closing/lib/closing-format";
import { cn } from "@/lib/utils";
import type { DrdRekeningDetail } from "@/server/services/dashboard/drd.service";
import { fetchDrdRekeningDetail } from "../lib/drd-api";

const BLOCK_COLORS = [
  "var(--ds-blue-700)",
  "var(--ds-teal-700)",
  "var(--ds-amber-700)",
  "var(--ds-purple-700)",
];

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-0.5">
      <span className="block text-[11px] text-muted-foreground">{label}</span>
      <span className="block truncate text-xs font-medium text-foreground">
        {children}
      </span>
    </div>
  );
}

export function DrdBillInspector({
  periode,
  nolg,
  onClose,
}: {
  periode: string;
  nolg: string | null;
  onClose: () => void;
}) {
  const [detail, setDetail] = React.useState<DrdRekeningDetail | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loadedKey, setLoadedKey] = React.useState<string | null>(null);
  const key = nolg ? `${periode}:${nolg}` : null;
  const loading = Boolean(key && loadedKey !== key);

  React.useEffect(() => {
    if (!nolg || !key) return;
    let cancelled = false;
    fetchDrdRekeningDetail(periode, nolg)
      .then((d) => {
        if (cancelled) return;
        setDetail(d);
        setError(null);
        setLoadedKey(key);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setDetail(null);
        setError(e instanceof Error ? e.message : "Gagal memuat rincian rekening.");
        setLoadedKey(key);
      });
    return () => {
      cancelled = true;
    };
  }, [periode, nolg, key]);

  const d = loadedKey === key ? detail : null;
  const subtotalBlok = d?.rincianBlok.reduce((s, b) => s + b.subtotal, 0) ?? 0;
  const fotos = d
    ? ([
        ["Meter", d.fotoMeterUrl],
        ["Segel", d.fotoSegelUrl],
        ["Rumah", d.fotoRumahUrl],
      ] as const).filter(([, url]) => Boolean(url))
    : [];

  const copySummary = () => {
    if (!d) return;
    const text = [
      `REKENING AIR ${formatPeriodeLabelId(d.periode)} (${d.periode})`,
      `${d.nolg} · ${d.nama}`,
      d.alamat,
      `Tarif ${d.tarifKode} · Stand ${d.standLalu ?? "-"} → ${d.standAkhir ?? "-"} · Pakai ${d.pakaiM3} m3`,
      ...d.rincianBlok.map(
        (b) =>
          `Blok ${b.blok}: ${b.volumeM3} m3 × ${formatRupiahId(b.hargaPerM3)} = ${formatRupiahId(b.subtotal)}`,
      ),
      `Bea Beban ${formatRupiahId(d.beaBeban)} · Admin ${formatRupiahId(d.beaAdmin)} · Air Kotor ${formatRupiahId(d.airKotor)} · Lain ${formatRupiahId(d.lainLain)}`,
      `TOTAL ${formatRupiahId(d.totalTagihan)}`,
    ].join("\n");
    void navigator.clipboard
      .writeText(text)
      .then(() => toast.success("Rincian rekening disalin."))
      .catch(() => toast.error("Gagal menyalin ke clipboard."));
  };

  return (
    <Drawer
      open={Boolean(nolg)}
      direction="right"
      onOpenChange={(open) => !open && onClose()}
    >
      <DrawerContent className="inset-y-3! right-3! left-auto! h-auto! w-[min(42rem,calc(100vw-1.5rem))]! max-w-none! gap-0 overflow-hidden rounded-xl border border-border bg-background p-0 shadow-2xl">
        <DrawerHeader className="shrink-0 border-b border-border bg-card/80 px-5 py-4 pr-14 text-left">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/40">
              <Receipt className="size-4 text-muted-foreground" />
            </div>
            <div className="min-w-0 flex-1">
              <DrawerTitle className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                <span>Struk Lembar Rekening</span>
                <Badge variant="gray-subtle" size="sm" className="font-mono">
                  {nolg}
                </Badge>
                {d && (
                  <Badge
                    variant={d.sumberData === "DRD_RESMI" ? "green-subtle" : "blue-subtle"}
                    size="sm"
                  >
                    {d.sumberData === "DRD_RESMI" ? "DRD Resmi" : "Simulasi Pra-Closing"}
                  </Badge>
                )}
              </DrawerTitle>
              <DrawerDescription className="mt-1 text-xs">
                Periode {formatPeriodeLabelId(periode)} ({periode}) — rincian kalkulasi tarif
                progresif Blok 1–4 dan komponen biaya tetap.
              </DrawerDescription>
            </div>
          </div>
          <DrawerClose asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Tutup rincian rekening"
              className="absolute top-3 right-3 size-8"
            >
              <X className="size-4" />
            </Button>
          </DrawerClose>
        </DrawerHeader>

        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-4 sm:p-5">
          {loading && (
            <div className="flex items-center justify-center gap-2 py-16 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Memuat rincian rekening...
            </div>
          )}

          {!loading && error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-(--ds-red-400) bg-(--ds-red-100) p-3 text-xs text-(--ds-red-900)"
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!loading && d && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-(--ds-gray-100)/50 p-3.5 sm:grid-cols-3">
                <div className="col-span-2 flex items-start gap-2 sm:col-span-3">
                  <UserRound className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{d.nama}</p>
                    <p className="flex items-start gap-1 text-[11px] text-muted-foreground">
                      <MapPin className="mt-0.5 size-3 shrink-0" />
                      <span>
                        {d.alamat}
                        {d.rt || d.rw ? ` RT.${d.rt ?? "-"}/RW.${d.rw ?? "-"}` : ""} ·{" "}
                        {d.kelurahan}, {d.kecamatan}
                      </span>
                    </p>
                  </div>
                </div>
                <Field label="Golongan Tarif">
                  {d.tarifKode} · {d.tarifNama}
                </Field>
                <Field label="Rute / No. Urut">
                  {d.ruteKode} / {d.noUrutRute}
                </Field>
                <Field label="Status Pelanggan">{d.statusPelanggan}</Field>
                <Field label="No. Meter">
                  {d.noMeter ?? "—"} ({d.ukuranMeter}&quot;)
                </Field>
                <Field label="Merk Meter">{d.merkMeter ?? "—"}</Field>
                <Field label="Kondisi Catat">{d.kondisi}</Field>
              </div>

              <div className="grid grid-cols-3 divide-x divide-border overflow-hidden rounded-lg border border-border bg-card">
                <div className="px-3.5 py-2.5">
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Gauge className="size-3" /> Stand Lalu
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums">
                    {d.standLalu == null ? "—" : formatAngkaId(d.standLalu)}
                  </span>
                </div>
                <div className="px-3.5 py-2.5">
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Gauge className="size-3" /> Stand Akhir
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums">
                    {d.standAkhir == null ? "—" : formatAngkaId(d.standAkhir)}
                  </span>
                </div>
                <div className="px-3.5 py-2.5">
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <Droplets className="size-3 text-(--ds-blue-700)" /> Ditagih
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums">
                    {formatAngkaId(d.pakaiM3)} m³
                  </span>
                </div>
              </div>

              {d.alasanTaksir && (
                <p className="flex items-center gap-1.5 rounded-md border border-(--ds-amber-400) bg-(--ds-amber-100) px-3 py-1.5 text-[11px] text-(--ds-amber-900)">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  Pemakaian ditetapkan lewat aturan: <strong>{d.alasanTaksir}</strong>
                </p>
              )}

              {/* Rincian Blok */}
              <div className="overflow-hidden rounded-lg border border-border">
                <div className="border-b border-border bg-(--ds-gray-100)/60 px-3.5 py-2 text-xs font-semibold">
                  Kalkulasi Tarif Progresif (Blok 1–4)
                </div>
                {d.rincianBlok.length === 0 ? (
                  <p className="px-3.5 py-4 text-center text-xs text-muted-foreground">
                    Tidak ada pemakaian berblok pada rekening ini.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[36rem] text-xs">
                      <thead>
                        <tr className="text-left text-[11px] text-muted-foreground">
                          <th className="px-3.5 py-1.5 font-medium">Blok</th>
                          <th className="px-2 py-1.5 font-medium">Rentang</th>
                          <th className="px-2 py-1.5 text-right font-medium">Volume</th>
                          <th className="px-2 py-1.5 text-right font-medium">Harga/m³</th>
                          <th className="px-3.5 py-1.5 text-right font-medium">Subtotal</th>
                        </tr>
                      </thead>
                      <tbody className="font-mono tabular-nums">
                        {d.rincianBlok.map((b) => (
                          <tr key={b.blok} className="border-t border-border/60">
                            <td className="px-3.5 py-1.5">
                              <span className="inline-flex items-center gap-1.5 font-sans font-medium">
                                <span
                                  className="size-2 rounded-full"
                                  style={{ backgroundColor: BLOCK_COLORS[(b.blok - 1) % 4] }}
                                />
                                Blok {b.blok}
                              </span>
                            </td>
                            <td className="px-2 py-1.5 text-muted-foreground">
                              {b.dariM3}–{b.sampaiM3}
                            </td>
                            <td className="px-2 py-1.5 text-right">
                              {formatAngkaId(b.volumeM3)} m³
                            </td>
                            <td className="px-2 py-1.5 text-right">
                              {formatRupiahId(b.hargaPerM3)}
                            </td>
                            <td className="px-3.5 py-1.5 text-right font-semibold">
                              {formatRupiahId(b.subtotal)}
                            </td>
                          </tr>
                        ))}
                        <tr className="border-t border-border bg-(--ds-gray-100)/40 font-semibold">
                          <td colSpan={4} className="px-3.5 py-1.5 font-sans">
                            Jumlah Harga Air
                          </td>
                          <td className="px-3.5 py-1.5 text-right">
                            {formatRupiahId(subtotalBlok || d.hargaAir)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Komponen */}
              <div className="divide-y divide-border rounded-lg border border-border text-xs">
                {(
                  [
                    ["Harga Air", d.hargaAir],
                    ["Bea Beban Tetap", d.beaBeban],
                    ["Bea Administrasi", d.beaAdmin],
                    ["Pelayanan Air Kotor", d.airKotor],
                    ["Lain-lain", d.lainLain],
                  ] as const
                ).map(([label, val]) => (
                  <div key={label} className="flex items-center justify-between px-3.5 py-1.5">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-mono tabular-nums">{formatRupiahId(val)}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between bg-(--ds-green-100)/60 px-3.5 py-2.5">
                  <span className="font-semibold text-foreground">TOTAL TAGIHAN</span>
                  <span className="font-mono text-base font-bold tabular-nums text-(--ds-green-900)">
                    {formatRupiahId(d.totalTagihan)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                <Badge variant={d.statusLunas ? "green-subtle" : "amber-subtle"} size="sm">
                  {d.statusLunas ? (
                    <>
                      <CheckCircle2 className="size-3" /> Lunas
                    </>
                  ) : (
                    "Belum Lunas"
                  )}
                </Badge>
                {d.jmlRekNunggak > 0 && (
                  <Badge variant="red-subtle" size="sm">
                    {d.jmlRekNunggak} rek. menunggak · {formatRupiahId(d.tagNunggak)}
                  </Badge>
                )}
                {d.tanggalJatuhTempo && (
                  <span className="inline-flex items-center gap-1 font-mono">
                    <CalendarClock className="size-3" />
                    Jatuh tempo {d.tanggalJatuhTempo.slice(0, 10)}
                  </span>
                )}
                {d.tglCatat && (
                  <span className="font-mono">
                    · Dicatat {formatTanggalWaktuId(d.tglCatat)}
                    {d.petugasId ? ` oleh ${d.petugasId}` : ""}
                  </span>
                )}
              </div>

              {/* Riwayat */}
              {d.riwayatSingkat.length > 1 && (
                <div className="rounded-lg border border-border p-3.5">
                  <p className="mb-2 text-xs font-semibold">Riwayat Pemakaian & Tagihan</p>
                  <div className="flex items-end gap-2">
                    {d.riwayatSingkat.map((r) => {
                      const max = Math.max(1, ...d.riwayatSingkat.map((x) => x.pakaiM3));
                      const active = r.thbl === d.periode;
                      return (
                        <div key={r.thbl} className="flex flex-1 flex-col items-center gap-1">
                          <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                            {formatAngkaId(r.pakaiM3)}
                          </span>
                          <div
                            className={cn(
                              "w-full rounded-t-sm",
                              active ? "bg-(--ds-blue-700)" : "bg-(--ds-gray-400)",
                            )}
                            style={{ height: `${Math.max(4, (r.pakaiM3 / max) * 52)}px` }}
                            title={`${r.thbl}: ${formatRupiahId(r.totalTagihan)}`}
                          />
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {r.thbl.slice(4)}/{r.thbl.slice(2, 4)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {fotos.length > 0 && (
                <div className="space-y-1.5">
                  <p className="flex items-center gap-1.5 text-xs font-semibold">
                    <Camera className="size-3.5" /> Foto Bacaan Lapangan
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {fotos.map(([label, url]) => (
                      <a
                        key={label}
                        href={url ?? "#"}
                        target="_blank"
                        rel="noreferrer"
                        className="group overflow-hidden rounded-md border border-border"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url ?? ""}
                          alt={`Foto ${label}`}
                          loading="lazy"
                          className="h-24 w-full object-cover transition-opacity group-hover:opacity-80"
                        />
                        <span className="block bg-(--ds-gray-100) px-2 py-1 text-center text-[10px] text-muted-foreground">
                          {label}
                        </span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

            </div>
          )}
        </div>

        <DrawerFooter className="mt-0 shrink-0 flex-row justify-end gap-2 border-t border-border bg-card px-5 py-3.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={copySummary}
            disabled={!d}
          >
            <Copy className="size-3.5" /> Salin Rincian
          </Button>
          <DrawerClose asChild>
            <Button type="button" size="sm">
              Tutup
            </Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
