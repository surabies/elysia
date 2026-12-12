"use client"

import * as React from "react"
import Link, { useLinkStatus } from "next/link"
import { usePathname } from "next/navigation"
import { ArrowRight, Smartphone } from "lucide-react"

import { AutoHideHeader } from "@/components/layout/AutoHideHeader"
import { Logo } from "@/components/layout/Logo"
import { MobileMenu } from "@/components/layout/MobileMenu"
import {
  PublicAuthSkeleton,
  PublicUserMenu,
  usePublicUserSession,
} from "@/components/layout/PublicUserMenu"
import { SearchExperience } from "@/components/layout/SearchExperience"
import { BroadcastGangguanBanner } from "@/components/home/BroadcastGangguanBanner"
import { usePwa } from "@/components/pwa/PwaProvider"
import { authNavLink, downloadAppLink, mainNavLinks } from "@/config/site"
import { topEventsContent } from "@/data/home"
import { cn } from "@/lib/utils"

function HeaderNavLabel({
  label,
  isActive,
}: {
  label: string
  isActive: boolean
}) {
  const { pending } = useLinkStatus()

  return (
    <span
      className={cn(
        "relative block whitespace-nowrap text-label-14 leading-none transition-colors",
        "before:pointer-events-none before:absolute before:inset-x-0 before:-top-2 before:h-0.5 before:rounded-full before:transition-[width,opacity] before:duration-150 before:ease-out",
        isActive
          ? "font-semibold text-foreground before:w-full before:bg-[#0070f3] dark:before:bg-sky-400"
          : pending
            ? "font-medium text-foreground before:w-full before:bg-[#0070f3]/65 before:animate-pulse dark:before:bg-sky-400/70"
            : "font-medium text-foreground/75 before:w-0 before:bg-current group-hover/navlink:text-foreground group-hover/navlink:before:w-full group-focus-visible/navlink:before:w-full"
      )}
    >
      {label}
    </span>
  )
}

export function SiteHeader() {
  const pathname = usePathname() ?? "/"
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)
  const { promptInstall, isInstalled } = usePwa()
  const { isAuthenticated, isPending, isProfileLoading, user } =
    usePublicUserSession()

  return (
    <AutoHideHeader>
      {/* 1. Ambient Live Disruption / Outage Broadcast Banner on Very Top */}
      <BroadcastGangguanBanner />

      {/* 2. Main Navigation Bar (3-Zone Layout: Brand/Search · Nav Konten · Utilitas & Identitas) */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-[#0070f3]/25 to-transparent"
        />
        <nav
          aria-label="Navigasi Utama"
          className="mx-auto flex max-w-360 flex-nowrap items-center justify-between px-3.5 py-2.5 sm:px-4 md:border-x md:border-dashed md:border-border/60 md:py-3.5 lg:px-12 lg:py-4"
        >
          {/* ZONA KIRI: Brand Lockup & Pencarian Desktop (xl+) */}
          <Logo className="min-w-0 shrink-0" />

          <SearchExperience
            events={topEventsContent.events}
            mode="desktop"
          />

          {/* ZONA KANAN: Navigasi Konten + Pemisah + Utilitas & Identitas Akun */}
          <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* 1. Menu Navigasi Konten Desktop (md+) — stabil, tidak bergeser saat login */}
            <ul className="hidden shrink-0 items-center md:flex">
              {mainNavLinks.map((link) => {
                const isActive =
                  pathname === link.href ||
                  pathname.startsWith(`${link.href}/`)

                return (
                  <li key={link.href} className="mx-2 shrink-0 lg:mx-3 xl:mx-3.5">
                    <Link
                      href={link.href}
                      aria-current={isActive ? "page" : undefined}
                      className="group/navlink block outline-none"
                    >
                      <HeaderNavLabel label={link.label} isActive={isActive} />
                    </Link>
                  </li>
                )
              })}
            </ul>

            {/* 2. Pemicu Pencarian Mobile / Tablet (< xl) */}
            <SearchExperience
              events={topEventsContent.events}
              mode="mobile"
              isMenuOpen={mobileMenuOpen}
              onOpen={() => setMobileMenuOpen(false)}
            />

            {/* 3. Pemisah Vertikal Zona Navigasi & Zona Aksi (md+) */}
            <span
              aria-hidden="true"
              className="mx-1 hidden h-4 w-px shrink-0 bg-border/85 md:inline-block lg:mx-1.5"
            />

            {/* 4. Utilitas Sekunder: Unduh / Buka App (md+) */}
            <button
              type="button"
              onClick={promptInstall}
              className="hidden h-9 shrink-0 items-center gap-1.5 rounded-full border border-border/85 bg-background/75 px-3.5 text-label-13 font-medium whitespace-nowrap text-foreground/85 shadow-2xs backdrop-blur-sm transition-all duration-150 hover:border-foreground/25 hover:bg-muted/70 hover:text-foreground active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex cursor-pointer"
            >
              <Smartphone
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <span>{isInstalled ? "Buka App" : downloadAppLink.label}</span>
            </button>

            {/* 5. Slot Identitas Akun — Jangkar Paling Kanan di Desktop & Pintasan Langsung di Mobile */}
            {isPending ? (
              <>
                <PublicAuthSkeleton variant="desktop" />
                <PublicAuthSkeleton variant="mobile" />
              </>
            ) : isAuthenticated && user ? (
              <>
                <PublicUserMenu
                  user={user}
                  isProfileLoading={isProfileLoading}
                  variant="desktop"
                />
                <PublicUserMenu
                  user={user}
                  isProfileLoading={isProfileLoading}
                  variant="mobile"
                />
              </>
            ) : (
              <>
                {/* Desktop: Primary Pill CTA "Masuk" */}
                <Link
                  href={authNavLink.href}
                  className="hidden h-9 shrink-0 items-center gap-1.5 rounded-full bg-foreground px-4 text-label-13 font-medium whitespace-nowrap text-background shadow-xs transition-all duration-150 hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:inline-flex animate-in fade-in zoom-in-95"
                >
                  <span>{authNavLink.label}</span>
                  <ArrowRight
                    className="size-3.5 shrink-0 opacity-80"
                    aria-hidden="true"
                  />
                </Link>

                {/* Mobile: Tombol Masuk Ringkas Sebelah Hamburger */}
                <Link
                  href={authNavLink.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="android-pressable inline-flex h-8.5 shrink-0 items-center justify-center rounded-xl bg-foreground px-3 text-xs font-medium whitespace-nowrap text-background shadow-2xs transition-all duration-150 hover:opacity-90 active:scale-[0.98] md:hidden animate-in fade-in zoom-in-95"
                >
                  {authNavLink.label}
                </Link>
              </>
            )}

            {/* 6. Hamburger Menu (< md) */}
            <MobileMenu
              open={mobileMenuOpen}
              onOpenChange={setMobileMenuOpen}
              isAuthenticated={isAuthenticated}
              isPending={isPending}
              isProfileLoading={isProfileLoading}
              user={user}
            />
          </div>
        </nav>
      </div>
    </AutoHideHeader>
  )
}
