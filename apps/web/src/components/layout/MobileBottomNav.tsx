"use client"

import Link, { useLinkStatus } from "next/link"
import { usePathname } from "next/navigation"
import { Camera, House, MessageSquareWarning, ReceiptText } from "lucide-react"
import { motion } from "motion/react"

import { cn } from "@/lib/utils"

const NAV_ITEMS = [
  {
    href: "/",
    label: "Beranda",
    icon: House,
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

type NavItem = (typeof NAV_ITEMS)[number]

function BottomNavItemContent({
  item,
  isActive,
}: {
  item: NavItem
  isActive: boolean
}) {
  const { pending } = useLinkStatus()
  const Icon = item.icon
  const highlighted = isActive || pending

  return (
    <>
      {/* Minimalist Quiet-Luxury Sliding Active Pill (tanpa aksen garis di atas ikon) */}
      {isActive ? (
        <motion.span
          layoutId="tirtawening-mobile-dock-pill"
          transition={{
            type: "spring",
            stiffness: 450,
            damping: 34,
            mass: 0.8,
          }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[19px] bg-[#0070f3]/[0.1] ring-1 ring-[#0070f3]/[0.14] ring-inset dark:bg-sky-400/[0.14] dark:ring-sky-400/[0.2]"
        />
      ) : pending ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 animate-pulse rounded-[19px] bg-[#0070f3]/[0.06] dark:bg-sky-400/[0.08]"
        />
      ) : null}

      <span className="relative z-10 flex h-5.5 items-center justify-center">
        <Icon
          className={cn(
            "size-[18.5px] transition-all duration-200",
            highlighted
              ? "scale-[1.04] stroke-[2.25] text-[#0070f3] dark:text-sky-400"
              : "stroke-[1.85] text-zinc-500 group-hover:text-zinc-900 dark:text-zinc-400 dark:group-hover:text-zinc-100"
          )}
          aria-hidden="true"
        />
      </span>

      <span
        className={cn(
          "relative z-10 max-w-full truncate px-1 text-[10.5px] leading-none tracking-[-0.01em] transition-colors duration-200",
          isActive
            ? "font-semibold text-[#0070f3] dark:text-sky-300"
            : pending
              ? "font-medium text-foreground"
              : "font-medium text-zinc-500 group-hover:text-zinc-900 dark:text-zinc-400 dark:group-hover:text-zinc-100"
        )}
      >
        {item.label}
      </span>
    </>
  )
}

export function MobileBottomNav() {
  const pathname = usePathname() ?? "/"

  return (
    <>
      {/* Ambient Bottom Fade Veil agar konten yang di-scroll melebur halus di belakang dock */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-18 bg-linear-to-t from-background/88 via-background/40 to-transparent md:hidden"
      />

      {/* Clean Floating Frosted-Glass Capsule Dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] select-none md:hidden">
        <nav
          aria-label="Navigasi Utama Mobile"
          className="pointer-events-auto relative w-full max-w-[392px] rounded-[25px] border border-black/[0.075] bg-white/86 p-1.5 shadow-[0_12px_30px_-6px_rgba(15,23,42,0.14),0_4px_10px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.9)] backdrop-blur-2xl backdrop-saturate-180 dark:border-white/[0.1] dark:bg-[#14161b]/88 dark:shadow-[0_16px_38px_-6px_rgba(0,0,0,0.8),0_4px_12px_-2px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.08)]"
        >
          <ul className="grid grid-cols-4 items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`)

              return (
                <li key={item.href} className="flex items-center justify-center">
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className="group relative flex h-[52px] w-full touch-manipulation flex-col items-center justify-center gap-1 rounded-[19px] px-1 outline-none transition-transform duration-150 active:scale-[0.95] focus-visible:ring-2 focus-visible:ring-[#0070f3]/50"
                  >
                    <BottomNavItemContent item={item} isActive={isActive} />
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>
    </>
  )
}
