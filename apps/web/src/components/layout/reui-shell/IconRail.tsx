"use client";

import * as React from "react";
import Link from "next/link";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { Check, LogOut, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRbac } from "@/components/layout/shell/RbacContext";
import { findActiveNav, type NavGroup } from "@/config/navigasi";
import { SearchDialog } from "@/components/layout/search/SearchDialog";
import { UserMenu } from "@/components/layout/navbar/MenuPengguna";
import { OPERATIONAL_WORKSPACES } from "@/components/layout/navigation/sidebar/WorkSwitcher";
import { NavNodeRow } from "@/components/layout/navigation/sidebar/NavNodeRow";
import { getGroupIcon } from "@/components/layout/navigation/sidebar/lib/Icons";
import { nodeKey } from "@/components/layout/navigation/sidebar/lib/Utilitas";
import { useIsClient } from "@/components/layout/navigation/sidebar/hooks/UseIsClient";
import type { ActiveInfo } from "@/components/layout/navigation/sidebar/types/Tipe";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { signOut as clientSignOut } from "@/lib/auth-client";

export interface IconRailUser {
  name: string | null;
  email: string;
  image: string | null;
  role: string;
  roles?: string[];
}

export function IconRail({
  user,
  onKeluar,
}: {
  user?: IconRailUser;
  onKeluar?: () => Promise<void>;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isClient = useIsClient();
  const { filteredNavGroups } = useRbac();

  const [searchOpen, setSearchOpen] = React.useState(false);
  const [flyoutState, setFlyoutState] = React.useState<{
    path: string;
    openId: string | null;
    pinnedId: string | null;
  }>({ path: pathname, openId: null, pinnedId: null });

  const openGroupId =
    flyoutState.path === pathname ? flyoutState.openId : null;
  const pinnedGroupId =
    flyoutState.path === pathname ? flyoutState.pinnedId : null;

  const setOpenGroupId = React.useCallback(
    (id: string | null) =>
      setFlyoutState((prev) => ({
        path: pathname,
        openId: id,
        pinnedId: prev.path === pathname ? prev.pinnedId : null,
      })),
    [pathname],
  );

  const setPinnedGroupId = React.useCallback(
    (id: string | null) =>
      setFlyoutState((prev) => ({
        path: pathname,
        openId: prev.path === pathname ? prev.openId : null,
        pinnedId: id,
      })),
    [pathname],
  );

  const [loggingOut, setLoggingOut] = React.useState(false);
  const railContainerRef = React.useRef<HTMLDivElement>(null);
  const searchBtnRef = React.useRef<HTMLButtonElement>(null);
  const hoverCloseTimer = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // Active nav item & group detection
  const found = React.useMemo(() => findActiveNav(pathname), [pathname]);
  const activeGroupId = found?.group.id ?? null;
  const activeInfo = React.useMemo<ActiveInfo>(
    () => ({
      item: found?.item,
      trail: found?.trail ?? [],
    }),
    [found],
  );

  // Active operational workspace detection (mirrors WorkSwitcher)
  const activeWorkspace = React.useMemo(() => {
    if (pathname.startsWith("/verifikasi/baca-petugas")) {
      return OPERATIONAL_WORKSPACES[2]!;
    }
    if (
      pathname.startsWith("/verifikasi/baca-pelanggan") ||
      pathname.startsWith("/stand-konsumen")
    ) {
      return OPERATIONAL_WORKSPACES[3]!;
    }
    if (pathname.startsWith("/verifikasi")) {
      return OPERATIONAL_WORKSPACES[2]!;
    }
    if (pathname.startsWith("/cater") || pathname.startsWith("/progres/cater")) {
      return OPERATIONAL_WORKSPACES[1]!;
    }
    if (pathname.startsWith("/laporan") || pathname.startsWith("/tools-tutup")) {
      return OPERATIONAL_WORKSPACES[4]!;
    }
    if (pathname.startsWith("/pengaduan")) {
      return OPERATIONAL_WORKSPACES[5]!;
    }
    if (pathname.startsWith("/pelanggan") || pathname.startsWith("/peta")) {
      return OPERATIONAL_WORKSPACES[6]!;
    }
    return OPERATIONAL_WORKSPACES[0]!;
  }, [pathname]);

  // Keyboard shortcuts: 'F' / Cmd+K for search, Alt+1..7 for workspaces, Esc to close flyout
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!searchBtnRef.current?.getClientRects().length) return;

      if (e.key === "Escape" && (openGroupId || pinnedGroupId)) {
        setOpenGroupId(null);
        setPinnedGroupId(null);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
        return;
      }

      if (
        !isInput &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        (e.key === "f" || e.key === "F")
      ) {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        const ws = OPERATIONAL_WORKSPACES.find((w) => w.keyNumber === e.key);
        if (ws) {
          e.preventDefault();
          router.push(ws.href);
        }
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [openGroupId, pinnedGroupId, router, setOpenGroupId, setPinnedGroupId]);

  // Close flyout when clicking outside
  React.useEffect(() => {
    if (!openGroupId && !pinnedGroupId) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        railContainerRef.current &&
        !railContainerRef.current.contains(e.target as Node)
      ) {
        setOpenGroupId(null);
        setPinnedGroupId(null);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [openGroupId, pinnedGroupId, setOpenGroupId, setPinnedGroupId]);

  const clearHoverTimer = () => {
    if (hoverCloseTimer.current) {
      clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = null;
    }
  };

  const scheduleHoverClose = () => {
    if (pinnedGroupId) return;
    clearHoverTimer();
    hoverCloseTimer.current = setTimeout(() => {
      setOpenGroupId(null);
    }, 200);
  };

  const visibleGroupId = pinnedGroupId ?? openGroupId;
  const activeFlyoutGroup = React.useMemo(
    () => filteredNavGroups.find((g) => g.id === visibleGroupId) ?? null,
    [filteredNavGroups, visibleGroupId],
  );

  const handleQuickLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await clientSignOut({
        fetchOptions: {
          onSuccess: () => {
            router.replace("/login");
          },
        },
      });
      if (onKeluar) await onKeluar();
    } catch {
      router.replace("/login");
    }
  };

  const ActiveWsIcon = activeWorkspace.icon;

  return (
    <div
      ref={railContainerRef}
      onMouseLeave={scheduleHoverClose}
      onMouseEnter={clearHoverTimer}
      className="relative z-40 hidden shrink-0 lg:flex select-none"
    >
      {/* NAVIGASI UTAMA: 3 KAPSUL TERPISAH (justify-between -> Atas, Tengah Vertikal, Bawah) */}
      <nav
        aria-label="Navigasi grup modul"
        className="flex h-full w-17 shrink-0 flex-col items-center justify-between gap-4 px-3 py-6 sm:w-23 sm:px-6"
      >
        {/* ===================================================================== */}
        {/* 1. KAPSUL KEPALA (ATAS): Brand / Workspace Switcher + Cari Menu ('F') */}
        {/* ===================================================================== */}
        <div className="relative flex shrink-0 flex-col items-center gap-1 rounded-full p-1.5 shadow-[0_0_6px_0_rgba(0,0,0,0.05)]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full bg-linear-to-r from-black/[0.02] to-white/40 shadow-(--shell-rim) dark:from-white/[0.02] dark:to-white/[0.05]"
          />

          <DropdownMenu>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label={`Ruang kerja: ${activeWorkspace.name} (${activeWorkspace.tag})`}
                    className="relative z-10 flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--shell-ink) transition-transform outline-none hover:scale-[1.03] focus-visible:ring-2 focus-visible:ring-(--shell-ink)/60"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full bg-white/45 shadow-(--shell-rim) dark:bg-white/[0.08]"
                    />
                    <ActiveWsIcon className="relative z-10 size-4" />
                  </button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent side="right">
                <p className="text-xs font-medium">
                  {activeWorkspace.name} · {activeWorkspace.tag}
                </p>
              </TooltipContent>
            </Tooltip>

            <DropdownMenuContent
              side="right"
              align="start"
              sideOffset={14}
              className="w-72 rounded-[22px] border-(--shell-line) bg-(--shell-sheet)/96 p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.08)] backdrop-blur-xl"
            >
              <div className="rounded-[16px] bg-(--shell-tint) px-3 py-1.5 text-[11px] font-semibold tracking-wider text-(--shell-ink-soft) uppercase">
                PDAM Tirtawening · Ruang Kerja
              </div>
              <DropdownMenuSeparator className="my-1" />
              {OPERATIONAL_WORKSPACES.map((ws) => {
                const Icon = ws.icon;
                const isSelected = ws.id === activeWorkspace.id;
                return (
                  <DropdownMenuItem
                    key={ws.id}
                    asChild
                    className="cursor-pointer rounded-2xl px-2.5 py-2"
                  >
                    <Link
                      href={ws.href}
                      className="flex w-full items-center justify-between gap-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            "grid size-7 shrink-0 place-content-center rounded-full border",
                            isSelected
                              ? "border-transparent bg-(--shell-ink) text-white dark:bg-white/20"
                              : "border-(--shell-line) bg-(--shell-tint) text-(--shell-ink-icon)",
                          )}
                        >
                          <Icon className="size-3.5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-(--shell-ink)">
                              {ws.name}
                            </span>
                            <span className="shrink-0 rounded-full bg-(--shell-pill) px-1.5 py-0.5 font-mono text-[10px] text-(--shell-ink-soft)">
                              {ws.tag}
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-(--shell-ink-soft)">
                            {ws.subtitle}
                          </p>
                        </div>
                      </div>
                      {isSelected ? (
                        <Check className="size-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                      ) : (
                        <kbd className="shrink-0 rounded-md border border-(--shell-line) bg-(--shell-tint) px-1.5 py-0.5 font-mono text-[10px] text-(--shell-ink-soft)">
                          {ws.shortcut}
                        </kbd>
                      )}
                    </Link>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                ref={searchBtnRef}
                type="button"
                aria-label="Cari menu... (F)"
                aria-keyshortcuts="Control+K Meta+K F"
                onClick={() => setSearchOpen(true)}
                className="relative z-10 inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--shell-ink-icon) transition-all outline-none [&>svg]:opacity-80 hover:rounded-full hover:bg-white/20 hover:text-(--shell-ink) hover:shadow-(--shell-rim) hover:[&>svg]:opacity-100 focus-visible:ring-2 focus-visible:ring-(--shell-ink)/60"
              >
                <Search className="size-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <span className="inline-flex items-center gap-1.5 text-xs">
                <span>Cari menu...</span>
                <kbd className="rounded border border-border bg-muted px-1 py-0.5 font-mono text-[10px]">
                  F
                </kbd>
              </span>
            </TooltipContent>
          </Tooltip>
        </div>

        {/* ===================================================================== */}
        {/* 2. KAPSUL MENU (TENGAH VERTIKAL): Hanya Ikon Grup Navigasi            */}
        {/* ===================================================================== */}
        <div className="relative z-50 flex max-h-[calc(100svh-14.5rem)] shrink-0 flex-col items-center rounded-full p-1.5 shadow-[0_0_6px_0_rgba(0,0,0,0.05)]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full bg-linear-to-r from-black/[0.02] to-white/40 shadow-(--shell-rim) dark:from-white/[0.02] dark:to-white/[0.05]"
          />

          <div className="sidebar-scroll relative z-10 flex flex-col items-center gap-1 overflow-y-auto">
            {filteredNavGroups.map((group: NavGroup) => {
              if (!group.items || group.items.length === 0) return null;
              const GroupIcon = getGroupIcon(group.id);
              const isCurrentRouteGroup = group.id === activeGroupId;
              const isFlyoutOpen = group.id === visibleGroupId;

              return (
                <Tooltip key={group.id}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label={group.title}
                      aria-expanded={isFlyoutOpen}
                      aria-current={isCurrentRouteGroup ? "page" : undefined}
                      onMouseEnter={() => {
                        clearHoverTimer();
                        if (!pinnedGroupId) {
                          setOpenGroupId(group.id);
                        }
                      }}
                      onClick={() => {
                        if (pinnedGroupId === group.id) {
                          setPinnedGroupId(null);
                          setOpenGroupId(null);
                        } else {
                          setPinnedGroupId(group.id);
                          setOpenGroupId(group.id);
                        }
                      }}
                      className={cn(
                        "relative inline-flex size-8 shrink-0 cursor-pointer items-center justify-center transition-all outline-none active:[&_svg]:scale-90 focus-visible:ring-2 focus-visible:ring-(--shell-ink)/60",
                        isCurrentRouteGroup
                          ? "rounded-full bg-white/55 text-(--shell-ink) shadow-(--shell-rim) dark:bg-white/14"
                          : isFlyoutOpen
                            ? "rounded-full bg-white/30 text-(--shell-ink) shadow-(--shell-rim) dark:bg-white/10"
                            : "rounded-lg text-(--shell-ink-icon) [&_svg]:opacity-80 hover:rounded-full hover:bg-white/15 hover:text-(--shell-ink) hover:[&_svg]:opacity-100",
                      )}
                    >
                      <GroupIcon size={16} className="size-4" />
                    </button>
                  </TooltipTrigger>
                  {!isFlyoutOpen && (
                    <TooltipContent side="right">
                      <span className="text-xs font-medium">{group.title}</span>
                    </TooltipContent>
                  )}
                </Tooltip>
              );
            })}
          </div>
        </div>

        {/* ===================================================================== */}
        {/* 3. KAPSUL FOOTER (BAWAH — TERPISAH): Tombol Keluar + Avatar Pengguna  */}
        {/* ===================================================================== */}
        <div className="relative z-40 flex shrink-0 flex-col items-center gap-1 rounded-full bg-white/10 p-1.5 shadow-[0_0_6px_0_rgba(0,0,0,0.05)] dark:bg-white/[0.04]">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full bg-linear-to-r from-black/[0.02] to-white/40 shadow-(--shell-rim) dark:from-white/[0.02] dark:to-white/[0.05]"
          />

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="Keluar"
                disabled={loggingOut}
                onClick={() => void handleQuickLogout()}
                className="relative z-10 inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-(--shell-ink-icon) transition-all outline-none [&>svg]:opacity-80 hover:rounded-full hover:bg-white/20 hover:text-(--shell-ink) hover:shadow-(--shell-rim) hover:[&>svg]:opacity-100 focus-visible:ring-2 focus-visible:ring-(--shell-ink)/60"
              >
                <LogOut className="size-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <span className="text-xs">Keluar</span>
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <div className="relative z-10 mt-1.5 flex items-center justify-center">
                <UserMenu
                  nama={user?.name ?? "Wiska Prayoga"}
                  email={user?.email ?? "wiska.prayoga@gmail.com"}
                  image={user?.image ?? null}
                  role={user?.role ?? "SUPERADMIN"}
                  onKeluar={onKeluar}
                  variant="navbar"
                />
              </div>
            </TooltipTrigger>
            <TooltipContent side="right">
              <span className="text-xs font-medium">
                {user?.name ?? "Wiska Prayoga"}
              </span>
            </TooltipContent>
          </Tooltip>
        </div>
      </nav>

      {/* FLYOUT PANEL MELAYANG PER GRUP MENU (Sejajar Tengah Vertikal Kapsul Menu) */}
      {activeFlyoutGroup && (
        <div
          role="dialog"
          aria-label={`Menu ${activeFlyoutGroup.title}`}
          onMouseEnter={clearHoverTimer}
          className="absolute top-1/2 left-[calc(100%-10px)] z-50 flex max-h-[calc(100svh-3rem)] w-72 -translate-y-1/2 flex-col rounded-[22px] border border-(--shell-line) bg-(--shell-sheet)/96 p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.08)] backdrop-blur-2xl"
        >
          {/* Jembatan hover tak terlihat agar kursor mulus berpindah dari ikon ke flyout */}
          <span
            aria-hidden="true"
            className="absolute inset-y-0 -left-4 w-4"
          />

          <div className="mb-1.5 flex shrink-0 items-center justify-between gap-2 rounded-[16px] bg-(--shell-tint) px-3 py-2">
            <span className="truncate text-xs font-semibold text-(--shell-ink)">
              {activeFlyoutGroup.title}
            </span>
            <span className="shrink-0 rounded-full bg-(--shell-pill) px-2 py-0.5 font-mono text-[10px] text-(--shell-ink-soft)">
              {activeFlyoutGroup.items.length} menu
            </span>
          </div>

          <ul className="reui-thin-scroll flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1 pb-1">
            {activeFlyoutGroup.items.map((node, i) => (
              <NavNodeRow
                key={nodeKey(node, i)}
                node={node}
                active={activeInfo}
                fallbackIcon={getGroupIcon(activeFlyoutGroup.id)}
              />
            ))}
          </ul>
        </div>
      )}

      {/* Search Dialog via Portal */}
      {isClient &&
        createPortal(
          <div className="relative z-100">
            <SearchDialog
              open={searchOpen}
              onClose={() => setSearchOpen(false)}
            />
          </div>,
          document.body,
        )}
    </div>
  );
}
