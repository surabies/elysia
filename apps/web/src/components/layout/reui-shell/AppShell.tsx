"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { MAIN_CONTENT_ID } from "../shell/KonstantaDashboardShell";
import { MobileNav } from "../navigation/MobileNav";
import { IconRail, type IconRailUser } from "./IconRail";

/**
 * Daftar route yang mengaktifkan Floating REUI Shell.
 * Untuk memperluas ke halaman lain, cukup tambahkan prefix route di sini
 * atau ubah fungsi `isFloatingShellRoute` menjadi `return true`.
 */
export const FLOATING_SHELL_ROUTES = [
  "/verifikasi/baca-petugas",
  "/verifikasi/baca-pelanggan",
  "/cater",
] as const;

export function isFloatingShellRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname === "/verifikasi/baca-petugas" ||
    pathname.startsWith("/verifikasi/baca-petugas/") ||
    pathname === "/verifikasi/baca-pelanggan" ||
    pathname.startsWith("/verifikasi/baca-pelanggan/") ||
    pathname === "/cater"
  );
}

/**
 * Helper pembuat radial-gradient 21-stop lembut identik dengan robot-fleet.reui.io
 */
function smoothMeshBlob(rgb: string): string {
  const stops: [number, number][] = [
    [0, 0.4362],
    [5, 0.4288],
    [10, 0.4075],
    [15, 0.3741],
    [20, 0.3319],
    [25, 0.2842],
    [30, 0.2349],
    [35, 0.1873],
    [40, 0.144],
    [45, 0.1067],
    [50, 0.0761],
    [55, 0.0523],
    [60, 0.0345],
    [65, 0.0219],
    [70, 0.0133],
    [75, 0.0078],
    [80, 0.0044],
    [85, 0.0024],
    [90, 0.0012],
    [95, 0.0006],
    [100, 0.0003],
  ];
  return `radial-gradient(circle 1200px at center, ${stops
    .map(([pct, a]) => `rgba(${rgb},${a}) ${pct}%`)
    .join(", ")})`;
}

const MESH_BLOBS = [
  { left: "50%", top: "700px", rgb: "0,204,255" },
  { left: "86%", top: "700px", rgb: "254,0,4" },
  { left: "13%", top: "700px", rgb: "94,255,0" },
  { left: "87%", top: "300px", rgb: "252,227,0" },
  { left: "50%", top: "300px", rgb: "18,255,46" },
  { left: "12%", top: "300px", rgb: "208,18,255" },
] as const;

export interface FloatingAppShellProps {
  children: React.ReactNode;
  tanpaSidebar?: boolean;
  user?: IconRailUser;
  onKeluar?: () => Promise<void>;
}

export function FloatingAppShell({
  children,
  tanpaSidebar = false,
  user,
  onKeluar,
}: FloatingAppShellProps) {
  return (
    <div className="relative flex h-svh min-h-0 w-full overflow-clip bg-(--shell-bg) text-(--shell-ink) overscroll-none">
      {/* Ambient 6-Blob Pastel Mesh Gradient Backdrop (Identik robot-fleet.reui.io) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[900px] overflow-hidden opacity-[0.23] dark:opacity-15"
      >
        {MESH_BLOBS.map((blob, i) => (
          <span
            key={i}
            style={{
              left: blob.left,
              top: blob.top,
              backgroundImage: smoothMeshBlob(blob.rgb),
            }}
            className="absolute size-[2400px] -translate-x-1/2 -translate-y-1/2"
          />
        ))}
      </div>

      {/* Skip to content link */}
      <a
        href={`#${MAIN_CONTENT_ID}`}
        className={cn(
          "sr-only focus-visible:not-sr-only",
          "focus-visible:fixed focus-visible:top-3 focus-visible:left-3 focus-visible:z-50",
          "focus-visible:rounded-full focus-visible:bg-(--shell-sheet) focus-visible:px-4 focus-visible:py-2",
          "focus-visible:text-sm focus-visible:font-medium focus-visible:shadow-md",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        )}
      >
        Lewati ke konten utama
      </a>

      {/* Left Floating 3-Capsule Icon Rail (Desktop >= lg) */}
      {!tanpaSidebar && <IconRail user={user} onKeluar={onKeluar} />}

      {/* Main Floating Workspace Area (Padding & Gap sesuai robot-fleet.reui.io) */}
      <div className="relative z-10 flex min-h-0 min-w-0 flex-1 flex-col gap-4 px-3 py-4 sm:px-6 sm:py-6 lg:flex-row lg:gap-6 lg:pl-0">
        <main
          id={MAIN_CONTENT_ID}
          tabIndex={-1}
          className="reui-thin-scroll flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain focus:outline-none"
        >
          {children}
        </main>
      </div>

      {/* Mobile Navigation Drawer / Floating Bar (< lg) */}
      {!tanpaSidebar && <MobileNav />}
    </div>
  );
}
