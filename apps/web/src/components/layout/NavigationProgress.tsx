"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";

const SHOW_DELAY_MS = 80;
const COMPLETE_HOLD_MS = 160;
const FADE_OUT_MS = 200;
const SAFETY_TIMEOUT_MS = 12000;

function isModifiedEvent(event: MouseEvent): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

function shouldTrackAnchor(anchor: HTMLAnchorElement): boolean {
  if (anchor.hasAttribute("download")) return false;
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

function NavigationProgressInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname ?? ""}?${searchParams?.toString() ?? ""}`;

  const [visible, setVisible] = React.useState(false);
  const [progress, setProgress] = React.useState(0);

  const isNavigatingRef = React.useRef(false);
  const showTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const trickleTimerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const completeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAllTimers = React.useCallback(() => {
    if (showTimerRef.current) {
      clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
    if (trickleTimerRef.current) {
      clearInterval(trickleTimerRef.current);
      trickleTimerRef.current = null;
    }
    if (completeTimerRef.current) {
      clearTimeout(completeTimerRef.current);
      completeTimerRef.current = null;
    }
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const finish = React.useCallback(() => {
    if (!isNavigatingRef.current) return;
    isNavigatingRef.current = false;
    clearAllTimers();

    setProgress(100);
    completeTimerRef.current = setTimeout(() => {
      setVisible(false);
      hideTimerRef.current = setTimeout(() => {
        setProgress(0);
      }, FADE_OUT_MS);
    }, COMPLETE_HOLD_MS);
  }, [clearAllTimers]);

  const start = React.useCallback(() => {
    clearAllTimers();
    isNavigatingRef.current = true;

    // Tunda 80ms agar navigasi super cepat (cached/prefetched) tidak memicu kilatan bar
    showTimerRef.current = setTimeout(() => {
      if (!isNavigatingRef.current) return;
      setVisible(true);
      setProgress(18);

      trickleTimerRef.current = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 92) return prev;
          const remaining = 92 - prev;
          const step = Math.max(1.2, remaining * 0.16);
          return Math.min(92, Number((prev + step).toFixed(1)));
        });
      }, 220);
    }, SHOW_DELAY_MS);

    // Pengaman agar bar tidak pernah macet selamanya jika navigasi dibatalkan/error
    safetyTimerRef.current = setTimeout(() => {
      finish();
    }, SAFETY_TIMEOUT_MS);
  }, [clearAllTimers, finish]);

  // Selesaikan progress saat routeKey berubah
  const prevRouteKeyRef = React.useRef(routeKey);
  React.useEffect(() => {
    if (prevRouteKeyRef.current !== routeKey) {
      prevRouteKeyRef.current = routeKey;
      finish();
    }
  }, [routeKey, finish]);

  // Tangkap klik tautan internal & browser back/forward
  React.useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || isModifiedEvent(event)) {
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

    document.addEventListener("click", handleClick, true);
    window.addEventListener("popstate", handlePopState);
    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("popstate", handlePopState);
      clearAllTimers();
    };
  }, [start, clearAllTimers]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[2px] overflow-hidden"
      style={{
        opacity: visible ? 1 : 0,
        transition: `opacity ${FADE_OUT_MS}ms ease-out`,
      }}
    >
      <div
        className="h-full bg-[var(--highlight,#0070f3)] shadow-[0_0_8px_var(--highlight,#0070f3)] transition-[width] duration-200 ease-out motion-reduce:transition-none"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}

/**
 * Top navigation progress bar bergaya Linear/Vercel.
 * Dibungkus Suspense agar aman di Next.js App Router (useSearchParams).
 */
export function NavigationProgress() {
  return (
    <React.Suspense fallback={null}>
      <NavigationProgressInner />
    </React.Suspense>
  );
}
