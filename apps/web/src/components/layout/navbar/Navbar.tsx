// components/layout/navbar/Navbar.tsx
// Navbar workspace seragam: breadcrumb terpusat di tengah dan pintasan Dokumentasi di kanan.

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GeistPanelLeft } from "../navigation/sidebar/lib/GeistIcons";
import { NavbarBreadcrumb } from "./NavbarBreadcrumb";
import { WilayahPelayananSwitcher } from "./WilayahPelayananSwitcher";
import { useSidebar } from "../shell/SidebarContext";
import { cn } from "@/lib/utils";

export function Navbar() {
  const { toggleSidebar, isOpen } = useSidebar();
  const pathname = usePathname();
  const isPengaduanPage = pathname === "/pengaduan";
  const isCapaianPage = pathname === "/cater/capaian";
  const isVerifikasiPage =
    pathname === "/verifikasi/baca-petugas" ||
    pathname.startsWith("/verifikasi");

  return (
    <header className="shrink-0 sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur-sm">
      {isVerifikasiPage ? (
        <div className="flex h-14 items-center justify-between px-3 sm:px-4 gap-2 overflow-visible">
          {!isOpen && (
            <button
              type="button"
              data-testid="nav-sidebar/sidebar-button"
              aria-label="Buka sidebar"
              title="Buka sidebar (Ctrl+B)"
              onClick={toggleSidebar}
              className={cn(
                "outline-none m-0 border-0 align-baseline no-underline group/trigger relative cursor-pointer select-none",
                "hidden lg:flex items-center justify-center rounded-md bg-transparent text-foreground",
                "hover:bg-(--ds-gray-100) dark:hover:bg-(--ds-gray-200) transition-colors duration-150",
                "p-0 size-8 shrink-0",
              )}
            >
              <span className="truncate px-1.5 inline-flex items-center justify-center shrink-0">
                <GeistPanelLeft size={16} className="size-4 text-foreground" />
              </span>
            </button>
          )}
          <div
            id="verifikasi-navbar-controls"
            className="flex items-center justify-end gap-1.5 min-w-0 flex-1 overflow-visible"
          />
          <WilayahPelayananSwitcher allowAll={!isCapaianPage} />
        </div>
      ) : isPengaduanPage ? (
        <div className="flex h-14 items-center justify-between px-3 sm:px-4 gap-2 overflow-visible">
          {!isOpen && (
            <button
              type="button"
              data-testid="nav-sidebar/sidebar-button"
              aria-label="Buka sidebar"
              title="Buka sidebar (Ctrl+B)"
              onClick={toggleSidebar}
              className={cn(
                "outline-none m-0 border-0 align-baseline no-underline group/trigger relative cursor-pointer select-none",
                "hidden lg:flex items-center justify-center rounded-md bg-transparent text-foreground",
                "hover:bg-(--ds-gray-100) dark:hover:bg-(--ds-gray-200) transition-colors duration-150",
                "p-0 size-8 shrink-0",
              )}
            >
              <span className="truncate px-1.5 inline-flex items-center justify-center shrink-0">
                <GeistPanelLeft size={16} className="size-4 text-foreground" />
              </span>
            </button>
          )}
          <div
            id="pengaduan-navbar-controls"
            className="flex items-center justify-between gap-2 min-w-0 flex-1 overflow-visible"
          />
          <WilayahPelayananSwitcher allowAll={!isCapaianPage} />
        </div>
      ) : (
        <div className="grid h-14 grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] items-center px-4">
          <div className="z-10 flex min-w-0 items-center overflow-visible">
            {!isOpen && (
              <button
                type="button"
                data-testid="nav-sidebar/sidebar-button"
                aria-label="Buka sidebar"
                title="Buka sidebar (Ctrl+B)"
                onClick={toggleSidebar}
                className={cn(
                  "outline-none m-0 border-0 align-baseline no-underline group/trigger relative cursor-pointer select-none",
                  "hidden lg:flex items-center justify-center rounded-md bg-transparent text-foreground",
                  "hover:bg-(--ds-gray-100) dark:hover:bg-(--ds-gray-200) transition-colors duration-150",
                  "p-0 size-8 shrink-0",
                )}
              >
                <span className="truncate px-1.5 inline-flex items-center justify-center shrink-0">
                  <GeistPanelLeft size={16} className="size-4 text-foreground" />
                </span>
              </button>
            )}
          </div>

          <nav
            aria-label="Breadcrumb"
            className="flex w-full min-w-0 max-w-full items-center justify-center"
          >
            <NavbarBreadcrumb />
          </nav>

          <div className="flex min-w-0 items-center justify-self-end gap-2">
            <WilayahPelayananSwitcher allowAll={!isCapaianPage} />
            <Link
              href="/docs"
              className={cn(
                "inline-flex h-8 items-center rounded-md border border-ds-gray-alpha-400 bg-ds-background-100 px-2.5 text-[13px] font-medium leading-none text-ds-gray-1000 transition-colors duration-150",
                "hover:border-ds-gray-alpha-500 hover:bg-ds-gray-alpha-200",
                "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring",
              )}
              title="Pusat Dokumentasi & Panduan Aplikasi (Docs)"
            >
              Dokumentasi
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
