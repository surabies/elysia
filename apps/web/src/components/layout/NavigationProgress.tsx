"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";

const SHOW_DELAY_MS = 90;
const COMPLETE_GLIDE_MS = 180;
const FADE_OUT_MS = 220;
const SAFETY_TIMEOUT_MS = 12000;

const NAV_START_EVENT = "elysia:navigation-start";
const NAV_DONE_EVENT = "elysia:navigation-done";

/**
 * Memicu progress bar global secara manual untuk navigasi programatik (`router.push` / `router.replace`).
 * Mengabaikan pemicu jika `targetHref` merujuk ke rute yang sedang aktif.
 */
export function startNavigationProgress(targetHref?: string): void {
  if (typeof window === "undefined") return;
  if (targetHref) {
    try {
      const nextUrl = new URL(targetHref, window.location.href);
      const currentRoute = `${window.location.pathname}${window.location.search}`;
      const nextRoute = `${nextUrl.pathname}${nextUrl.search}`;
      if (currentRoute === nextRoute) return;
    } catch {
      // Lanjutkan memicu progress jika URL relatif khusus
    }
  }
  window.dispatchEvent(new Event(NAV_START_EVENT));
}

/**
 * Mengakhiri progress bar global secara manual bila navigasi dibatalkan.
 */
export function doneNavigationProgress(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(NAV_DONE_EVENT));
}

function isModifiedEvent(event: MouseEvent): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

function shouldTrackAnchor(anchor: HTMLAnchorElement): boolean {
  if (anchor.hasAttribute("download")) return false;
  if (anchor.hasAttribute("data-no-progress")) return false;

  const target = anchor.getAttribute("target");
  if (target && target !== "_self") return false;

  const rawHref = anchor.getAttribute("href");
  if (!rawHref || rawHref.startsWith("#")) return false;
  if (
    rawHref.startsWith("mailto:") ||
    rawHref.startsWith("tel:") ||
    rawHref.startsWith("javascript:")
  ) {
    return false;
  }

  try {
    const nextUrl = new URL(anchor.href, window.location.href);
    if (nextUrl.origin !== window.location.origin) return false;

    const currentRoute = `${window.location.pathname}${window.location.search}`;
    const nextRoute = `${nextUrl.pathname}${nextUrl.search}`;
    return currentRoute !== nextRoute;
  } catch {
    return false;
  }
}

function setDocumentNavigating(active: boolean): void {
  if (typeof document === "undefined") return;
  if (active) {
    document.documentElement.dataset.navigating = "true";
  } else {
    delete document.documentElement.dataset.navigating;
  }
}

function NavigationProgressInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname ?? ""}?${searchParams?.toString() ?? ""}`;

  const containerRef = React.useRef<HTMLDivElement>(null);
  const barRef = React.useRef<HTMLDivElement>(null);

  const isNavigatingRef = React.useRef(false);
  const isVisibleRef = React.useRef(false);
  const progressRef = React.useRef(0);
  const lastFrameTimeRef = React.useRef(0);

  const rafRef = React.useRef<number | null>(null);
  const showTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const completeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const resetTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const safetyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const applyBarScale = React.useCallback(
    (value: number, smoothTransition = false) => {
      progressRef.current = value;
      const bar = barRef.current;
      if (!bar) return;

      bar.style.transition = smoothTransition
        ? `transform ${COMPLETE_GLIDE_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`
        : "none";
      bar.style.transform = `scaleX(${value.toFixed(4)})`;
    },
    []
  );

  const setContainerVisible = React.useCallback((visible: boolean) => {
    isVisibleRef.current = visible;
    setDocumentNavigating(visible);
    const container = containerRef.current;
    if (!container) return;
    container.style.opacity = visible ? "1" : "0";
  }, []);

  const clearAllTimers = React.useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (showTimerRef.current) {
      clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
    if (completeTimerRef.current) {
      clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const finish = React.useCallback(() => {
    if (!isNavigatingRef.current && !isVisibleRef.current) return;
    isNavigatingRef.current = false;
    clearAllTimers();

    // Jika rute selesai dalam < 90ms (sebelum bar tampil), batalkan bersih tanpa kilatan sama sekali
    if (!isVisibleRef.current) {
      setDocumentNavigating(false);
      applyBarScale(0, false);
      return;
    }

    // Luncurkan mulus ke 100%, lalu pudarkan dengan tenang
    applyBarScale(1, true);
    completeTimerRef.current = setTimeout(() => {
      setContainerVisible(false);
      resetTimerRef.current = setTimeout(() => {
        applyBarScale(0, false);
      }, FADE_OUT_MS);
    }, COMPLETE_GLIDE_MS);
  }, [applyBarScale, clearAllTimers, setContainerVisible]);

  const start = React.useCallback(() => {
    clearAllTimers();
    isNavigatingRef.current = true;

    const beginVisualProgress = () => {
      if (!isNavigatingRef.current) return;

      const startValue = isVisibleRef.current
        ? Math.max(0.16, Math.min(progressRef.current, 0.45))
        : 0.14;

      applyBarScale(startValue, false);
      setContainerVisible(true);
      lastFrameTimeRef.current = performance.now();

      const tick = (now: number) => {
        if (!isNavigatingRef.current) return;
        const dt = Math.min(64, Math.max(0, now - lastFrameTimeRef.current));
        lastFrameTimeRef.current = now;

        // Kurva asimtotik eksponensial 60/120fps yang mulus menuju 90% tanpa hentakan patah-patah
        const current = progressRef.current;
        const target = 0.9;
        if (current < target) {
          const timeConstant = current < 0.55 ? 620 : 1850;
          const next =
            current + (target - current) * (1 - Math.exp(-dt / timeConstant));
          applyBarScale(next, false);
        }

        rafRef.current = window.requestAnimationFrame(tick);
      };

      rafRef.current = window.requestAnimationFrame(tick);
    };

    // Jika sudah terlihat (mis. user klik link lain di tengah transisi), langsung lanjutkan tanpa jeda
    if (isVisibleRef.current) {
      beginVisualProgress();
    } else {
      showTimerRef.current = setTimeout(beginVisualProgress, SHOW_DELAY_MS);
    }

    safetyTimerRef.current = setTimeout(() => {
      finish();
    }, SAFETY_TIMEOUT_MS);
  }, [applyBarScale, clearAllTimers, finish, setContainerVisible]);

  // Selesaikan progress otomatis saat routeKey berubah
  const prevRouteKeyRef = React.useRef(routeKey);
  React.useEffect(() => {
    if (prevRouteKeyRef.current !== routeKey) {
      prevRouteKeyRef.current = routeKey;
      finish();
    }
  }, [routeKey, finish]);

  // Tangkap klik tautan internal, browser back/forward, dan event programatik
  React.useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        isModifiedEvent(event)
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || !shouldTrackAnchor(anchor)) return;
      start();
    };

    const handlePopState = () => {
      start();
    };

    const handleManualStart = () => {
      start();
    };

    const handleManualDone = () => {
      finish();
    };

    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", handlePopState);
    window.addEventListener(NAV_START_EVENT, handleManualStart);
    window.addEventListener(NAV_DONE_EVENT, handleManualDone);

    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener(NAV_START_EVENT, handleManualStart);
      window.removeEventListener(NAV_DONE_EVENT, handleManualDone);
      clearAllTimers();
      setDocumentNavigating(false);
    };
  }, [start, finish, clearAllTimers]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-110 h-[2px] overflow-x-clip overflow-y-visible select-none"
      style={{
        opacity: 0,
        transition: `opacity ${FADE_OUT_MS}ms cubic-bezier(0.16, 1, 0.3, 1)`,
      }}
    >
      {/* Garis optik presisi berbasis GPU scaleX dengan aura lembut yang tidak terpotong */}
      <div
        ref={barRef}
        className="relative h-full w-full origin-left will-change-transform bg-linear-to-r from-[#0070f3]/75 via-[#0070f3] to-sky-400 shadow-[0_1px_10px_rgba(0,112,243,0.45)] dark:from-[#3291ff]/75 dark:via-[#3291ff] dark:to-cyan-300 dark:shadow-[0_1px_12px_rgba(50,145,255,0.55)] motion-reduce:transition-none"
        style={{ transform: "scaleX(0)" }}
      >
        {/* Specular Comet Tip di ujung depan bar */}
        <span className="absolute top-0 right-0 h-full w-20 bg-linear-to-r from-transparent via-white/55 to-white/95 opacity-90" />
      </div>
    </div>
  );
}

/**
 * Top navigation progress bar presisi 60/120fps bergaya Linear / Vercel Geist.
 * Dibungkus Suspense agar aman di Next.js App Router (`useSearchParams`).
 */
export function NavigationProgress() {
  return (
    <React.Suspense fallback={null}>
      <NavigationProgressInner />
    </React.Suspense>
  );
}
