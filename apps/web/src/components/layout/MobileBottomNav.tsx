"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Home, ReceiptText, Camera, MessageSquareWarning } from "lucide-react"

import { cn } from "@/lib/utils"

const NAV_ITEMS = [
  {
    href: "/",
    label: "Beranda",
    icon: Home,
    exact: true,
  },
  {
    href: "/cek-tagihan",
    label: "Tagihan",
    icon: ReceiptText,
    exact: false,
  },
  {
    href: "/lapor-meter",
    label: "Lapor Meter",
    icon: Camera,
    exact: false,
  },
  {
    href: "/pengaduan-air",
    label: "Pengaduan",
    icon: MessageSquareWarning,
    exact: false,
  },
] as const

export function MobileBottomNav() {
  const pathname = usePathname() ?? "/"

  return (
    <nav
      aria-label="Navigasi Utama Mobile"
      className="fixed inset-x-0 bottom-0 z-40 md:hidden border-t border-border/80 bg-background/92 backdrop-blur-2xl shadow-[0_-4px_24px_-6px_rgba(0,0,0,0.08)] pb-[env(safe-area-inset-bottom)] select-none"
    >
      {/* Top Specular Hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-[#0070f3]/30 to-transparent"
      />

      <ul className="mx-auto grid h-15 max-w-lg grid-cols-4 items-center px-1.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const isActive = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`)

          return (
            <li key={item.href} className="flex h-full items-center justify-center">
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "group relative flex w-full flex-col items-center justify-center gap-0.5 py-1 outline-none transition-transform duration-150 active:scale-95 touch-manipulation",
                  isActive
                    ? "text-[#0070f3] dark:text-sky-400"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {/* Android Material 3 Active Pill Indicator */}
                <span
                  className={cn(
                    "relative flex h-7 w-13 items-center justify-center rounded-full transition-all duration-200",
                    isActive
                      ? "bg-[#0070f3]/12 dark:bg-sky-400/15 shadow-2xs"
                      : "bg-transparent group-hover:bg-muted/60"
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4.5 transition-transform duration-200",
                      isActive ? "stroke-[2.4] scale-105" : "stroke-[1.9]"
                    )}
                    aria-hidden="true"
                  />
                </span>

                <span
                  className={cn(
                    "max-w-full truncate px-1 text-[10.5px] leading-tight tracking-tight transition-colors",
                    isActive ? "font-bold" : "font-medium"
                  )}
                >
                  {item.label}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
