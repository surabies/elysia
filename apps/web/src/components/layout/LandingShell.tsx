"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import type { ReactNode } from "react"

import { SplashIntro } from "@/components/home/SplashIntro"
import { SiteFooter } from "@/components/layout/SiteFooter"
import { SiteHeader } from "@/components/layout/SiteHeader"
import { MobileBottomNav } from "@/components/layout/MobileBottomNav"
import { InteractiveWaterBackdrop } from "@/components/layout/InteractiveWaterBackdrop"
import { cn } from "@/lib/utils"

const RUTE_PUBLIK: string[] = [
  "/cek-tagihan",
  "/lapor-meter",
  "/pengaduan-air",
  "/info-gangguan",
  "/tarif-air",
  "/cara-pembayaran",
  "/pasang-baru",
  "/faq",
  "/profil",
  "/berita",
  "/kontak",
  "/kebijakan-privasi",
  "/syarat-ketentuan",
  "/offline",
]

const RUTE_MOBILE_APP: string[] = [
  "/cek-tagihan",
  "/lapor-meter",
  "/pengaduan-air",
  "/info-gangguan",
  "/tarif-air",
  "/cara-pembayaran",
  "/pasang-baru",
  "/faq",
  "/profil",
  "/berita",
  "/kontak",
  "/kebijakan-privasi",
  "/syarat-ketentuan",
  "/offline",
]

/**
 * Rute dengan pengalaman Native Mobile App penuh (tanpa footer website di mobile < md).
 * Halaman Landing ("/") sengaja tidak dimasukkan agar tetap memakai alur landing tersendiri.
 */
const RUTE_NATIVE_MOBILE_SCREEN: string[] = RUTE_MOBILE_APP

function halamanPublik(pathname: string) {
  return (
    pathname === "/" ||
    RUTE_PUBLIK.some((r) => pathname === r || pathname.startsWith(`${r}/`))
  )
}

function halamanMobileApp(pathname: string) {
  return (
    pathname === "/" ||
    RUTE_MOBILE_APP.some((r) => pathname === r || pathname.startsWith(`${r}/`))
  )
}

function halamanNativeMobileScreen(pathname: string) {
  return RUTE_NATIVE_MOBILE_SCREEN.some(
    (r) => pathname === r || pathname.startsWith(`${r}/`)
  )
}

export function LandingShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/"
  const isHome = pathname === "/"
  const showBottomNav = halamanMobileApp(pathname)
  const isNativeScreen = halamanNativeMobileScreen(pathname)
  const [splashActive, setSplashActive] = React.useState(false)

  if (!halamanPublik(pathname)) return <>{children}</>

  const isLocked = isHome && splashActive

  return (
    <>
      {isHome ? <SplashIntro onActiveChange={setSplashActive} /> : null}
      <div
        inert={isLocked}
        aria-hidden={isLocked || undefined}
        className={cn(
          "android-surface relative isolate flex min-h-screen flex-col overflow-x-clip bg-background font-sans text-foreground [--background:#fafafa] [--card:#ffffff] dark:[--background:#09090b] dark:[--card:#111113]",
          showBottomNav && "max-md:pb-[calc(5.25rem+env(safe-area-inset-bottom))]"
        )}
      >
        {/* Dynamic Water & Dot Matrix Backdrop with Interactive Riak Air */}
        <InteractiveWaterBackdrop />

        <SiteHeader />
        <main className="flex flex-1 flex-col [&_.section-white+.section-white]:pt-0">
          {children}
        </main>
        <div className={cn(isNativeScreen && "max-md:hidden")}>
          <SiteFooter compactMobile={showBottomNav} />
        </div>
        {showBottomNav ? <MobileBottomNav /> : null}
      </div>
    </>
  )
}
