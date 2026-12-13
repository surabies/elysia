"use client";

import * as React from "react";
import { ChevronRight, X } from "lucide-react";
import { toast } from "sonner";

import { BroadcastDetailModal } from "@/components/home/BroadcastDetailModal";
import { DAFTAR_BROADCAST_AWAL } from "@/data/broadcast";
import type { BroadcastGangguanItem } from "@/types/broadcast";

interface BroadcastGangguanBannerProps {
  daftarBroadcast?: BroadcastGangguanItem[];
}

export function BroadcastGangguanBanner({
  daftarBroadcast = DAFTAR_BROADCAST_AWAL,
}: BroadcastGangguanBannerProps) {
  const [isDismissed, setIsDismissed] = React.useState(false);
  const [isHovered, setIsHovered] = React.useState(false);
  const [modalBuka, setModalBuka] = React.useState(false);
  const [selectedItem, setSelectedItem] =
    React.useState<BroadcastGangguanItem | null>(null);

  const [daftar, setDaftar] =
    React.useState<BroadcastGangguanItem[]>(daftarBroadcast);

  React.useEffect(() => {
    fetch("/api/broadcast/public")
      .then((r) => r.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          setDaftar(json.data);
        }
      })
      .catch((error) => console.warn("[BROADCAST_PUBLIC_FETCH]", error));
  }, []);

  React.useEffect(() => {
    function handleStorageChange() {
      try {
        const tersimpan = localStorage.getItem("elysia_broadcast_items");
        if (tersimpan) {
          const parsed = JSON.parse(tersimpan);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setDaftar(parsed);
          }
        }
      } catch (error) {
        console.warn("[BROADCAST_CACHE_SYNC]", error);
      }
    }
    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("elysia:broadcast-updated", handleStorageChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(
        "elysia:broadcast-updated",
        handleStorageChange,
      );
    };
  }, []);

  const broadcastAktif = React.useMemo(() => {
    return daftar
      .filter((b) => b.aktif && b.tampilkanDiTicker !== false)
      .sort((a, b) => {
        const priorityOrder: Record<string, number> = {
          DARURAT: 1,
          PEMELIHARAAN: 2,
          EVENT: 3,
          INFORMASI: 4,
        };
        return (
          (priorityOrder[a.kategori] || 5) - (priorityOrder[b.kategori] || 5)
        );
      });
  }, [daftar]);

  const displayItems = React.useMemo(() => {
    if (broadcastAktif.length === 0) return [];
    if (broadcastAktif.length === 1) {
      return [
        broadcastAktif[0],
        broadcastAktif[0],
        broadcastAktif[0],
        broadcastAktif[0],
      ];
    }
    if (broadcastAktif.length === 2) {
      return [...broadcastAktif, ...broadcastAktif];
    }
    return broadcastAktif;
  }, [broadcastAktif]);

  const tickerDuration = Math.max(32, displayItems.length * 16);

  if (isDismissed || broadcastAktif.length === 0) {
    return null;
  }

  const adaDarurat = broadcastAktif.some((b) => b.kategori === "DARURAT");
  const adaPemeliharaan = broadcastAktif.some(
    (b) => b.kategori === "PEMELIHARAAN",
  );

  const handleDismiss = () => {
    setIsDismissed(true);
    toast.info("Pemberitahuan ditutup sementara", {
      description:
        "Muat ulang (refresh) halaman untuk menampilkan kembali siaran informasi.",
      duration: 3500,
    });
  };

  const handleBukaDetail = (item: BroadcastGangguanItem) => {
    setSelectedItem(item);
    setModalBuka(true);
  };

  const renderKategoriLabel = (kategori: string) => {
    switch (kategori) {
      case "DARURAT":
        return (
          <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-red-600 uppercase dark:text-red-400">
            <span className="size-1.5 rounded-full bg-red-500" />
            <span>Darurat</span>
          </span>
        );
      case "PEMELIHARAAN":
        return (
          <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-amber-700 uppercase dark:text-amber-400">
            <span className="size-1.5 rounded-full bg-amber-500" />
            <span>Pemeliharaan</span>
          </span>
        );
      case "EVENT":
        return (
          <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#0070f3] uppercase dark:text-sky-400">
            <span className="size-1.5 rounded-full bg-[#0070f3] dark:bg-sky-400" />
            <span>Program</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            <span className="size-1.5 rounded-full bg-foreground/45" />
            <span>Info</span>
          </span>
        );
    }
  };

  const renderTrackContent = (
    items: BroadcastGangguanItem[],
    prefix: string,
  ) => {
    return (
      <div className="flex items-center">
        {items.map((item, idx) => (
          <React.Fragment key={`${prefix}-${item.id}-${idx}`}>
            <button
              type="button"
              onClick={() => handleBukaDetail(item)}
              className="group/item inline-flex shrink-0 cursor-pointer items-center gap-2 px-2.5 py-0.5 text-left text-[11px] leading-none text-foreground/85 transition-colors hover:text-foreground"
              title={`Klik untuk melihat detail: ${item.judul}`}
            >
              {renderKategoriLabel(item.kategori)}

              <span className="font-semibold tracking-tight whitespace-nowrap text-foreground underline-offset-2 group-hover/item:underline">
                {item.judul}
              </span>

              {item.estimasiSelesai && (
                <span className="hidden font-mono text-[10px] whitespace-nowrap text-muted-foreground sm:inline">
                  ({item.estimasiSelesai})
                </span>
              )}

              <span className="text-[10px] text-border select-none">—</span>

              <span className="max-w-60 truncate text-[11px] font-normal whitespace-nowrap text-muted-foreground sm:max-w-md">
                {item.ringkasan}
              </span>

              <span className="ml-0.5 inline-flex items-center gap-0.5 text-[10px] font-semibold whitespace-nowrap text-foreground/80 group-hover/item:text-foreground">
                <span>Detail</span>
                <ChevronRight className="size-2.5 transition-transform group-hover/item:translate-x-0.5" />
              </span>
            </button>

            <span
              aria-hidden="true"
              className="mx-3 size-1 shrink-0 rounded-full bg-border select-none"
            />
          </React.Fragment>
        ))}
      </div>
    );
  };

  return (
    <>
      <aside
        aria-label="Pemberitahuan Siaran Resmi"
        className="relative z-30 w-full overflow-hidden border-b border-border/70 bg-muted/55 text-[11px] text-foreground select-none dark:bg-muted/30"
      >
        <div className="mx-auto flex h-7.5 max-w-360 items-center justify-between px-3.5 sm:px-4 lg:px-12">
          {/* Label Kiri Tetap */}
          <div className="z-20 flex shrink-0 items-center gap-1.5 border-r border-border/80 pr-2.5">
            <span className="relative flex size-1.5">
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                  adaDarurat
                    ? "bg-red-500"
                    : adaPemeliharaan
                      ? "bg-amber-500"
                      : "bg-[#0070f3]"
                }`}
              />
              <span
                className={`relative inline-flex size-1.5 rounded-full ${
                  adaDarurat
                    ? "bg-red-500"
                    : adaPemeliharaan
                      ? "bg-amber-500"
                      : "bg-[#0070f3]"
                }`}
              />
            </span>
            <span className="hidden text-[10px] font-semibold tracking-wider text-foreground/90 uppercase xs:inline">
              {adaDarurat
                ? "Siaga"
                : adaPemeliharaan
                  ? "Pemeliharaan"
                  : "Siaran Resmi"}
            </span>
          </div>

          {/* Area Ticker Teks Bergerak Otomatis dengan Optical Alpha Mask */}
          <div
            className="relative flex min-w-0 flex-1 items-center overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_18px,black_calc(100%-18px),transparent)] [-webkit-mask-image:linear-gradient(to_right,transparent,black_18px,black_calc(100%-18px),transparent)]"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
          >
            <div
              className="animate-broadcast-ticker flex w-max shrink-0 items-center select-none"
              style={
                {
                  "--ticker-duration": `${tickerDuration}s`,
                  animationPlayState: isHovered ? "paused" : "running",
                } as React.CSSProperties
              }
            >
              {renderTrackContent(displayItems, "track-1")}
            </div>
            <div
              aria-hidden="true"
              className="animate-broadcast-ticker flex w-max shrink-0 items-center select-none"
              style={
                {
                  "--ticker-duration": `${tickerDuration}s`,
                  animationPlayState: isHovered ? "paused" : "running",
                } as React.CSSProperties
              }
            >
              {renderTrackContent(displayItems, "track-2")}
            </div>
          </div>

          {/* Tombol Tutup [X] di Ujung Kanan */}
          <div className="z-20 flex shrink-0 items-center border-l border-border/80 pl-2">
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Tutup sementara banner informasi"
              title="Tutup sementara pemberitahuan"
              className="flex size-5 cursor-pointer items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-3" />
            </button>
          </div>
        </div>
      </aside>

      <BroadcastDetailModal
        broadcast={selectedItem}
        open={modalBuka}
        onOpenChange={setModalBuka}
      />
    </>
  );
}
