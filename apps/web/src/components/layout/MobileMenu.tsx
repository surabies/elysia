"use client"

import {
  ArrowRight,
  LayoutDashboard,
  LogOut,
  Menu,
  Monitor,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  X,
} from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import { useCallback, useEffect, useState, useSyncExternalStore } from "react"

import { usePwa } from "@/components/pwa/PwaProvider"
import { Badge } from "@/components/ui/badge"
import {
  clearPublicUserProfileCache,
  type PublicUserInfo,
} from "@/components/layout/PublicUserMenu"
import {
  authNavLink,
  downloadAppLink,
  mainNavLinks,
  registerNavLink,
} from "@/config/site"
import { signOut } from "@/lib/auth-client"
import { startNavigationProgress } from "@/components/layout/NavigationProgress"
import { cn } from "@/lib/utils"

interface MobileMenuProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  isAuthenticated?: boolean
  isPending?: boolean
  isProfileLoading?: boolean
  user?: PublicUserInfo | null
}

/**
 * Menu layar kecil (< md): panel melayang jatuh dari header dengan latar gelap.
 * Dirender di dalam <header> (fixed), sehingga panel & overlay mengikuti header.
 */
const emptySubscribe = () => () => {}

export function MobileMenu({
  open: controlledOpen,
  onOpenChange,
  isAuthenticated = false,
  isPending = false,
  isProfileLoading = false,
  user = null,
}: MobileMenuProps = {}) {
  const pathname = usePathname() ?? "/"
  const router = useRouter()
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
  const { theme, setTheme } = useTheme()
  const activeTheme = isHydrated ? (theme ?? "system") : "system"
  const [signingOut, setSigningOut] = useState(false)
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  const isControlled = controlledOpen !== undefined
  const open = isControlled ? controlledOpen : uncontrolledOpen
  const { promptInstall, isInstalled } = usePwa()

  const setOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const nextVal = typeof next === "function" ? next(open) : next
    if (isControlled) {
      onOpenChange?.(nextVal)
    } else {
      setUncontrolledOpen(nextVal)
    }
  }

  const close = useCallback(() => {
    if (isControlled) {
      onOpenChange?.(false)
    } else {
      setUncontrolledOpen(false)
    }
  }, [isControlled, onOpenChange])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close()
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [close, open])

  return (
    <>
      <button
        type="button"
        aria-label={open ? "Tutup menu" : "Buka menu"}
        aria-expanded={open}
        aria-controls="mobile-menu"
        data-open={open}
        onClick={() => setOpen(!open)}
        className={cn(
          "android-pressable flex size-8.5 shrink-0 items-center justify-center rounded-xl border transition-all duration-200 outline-none md:hidden cursor-pointer",
          open
            ? "border-primary/40 bg-primary/10 text-primary shadow-2xs"
            : "border-border/80 bg-muted/65 text-foreground hover:bg-muted"
        )}
      >
        {open ? (
          <X className="size-4" aria-hidden="true" />
        ) : (
          <Menu className="size-4" aria-hidden="true" />
        )}
      </button>

      {open ? (
        <>
          <div
            aria-hidden="true"
            onClick={close}
            className="fixed inset-0 top-[calc(100%+1px)] z-30 h-dvh bg-black/45 backdrop-blur-[2px] md:hidden"
          />
          <div
            id="mobile-menu"
            className="animate-content-fade-up absolute inset-x-3 top-[calc(100%+0.5rem)] z-40 rounded-2xl border border-border/90 bg-card/98 p-3.5 text-foreground shadow-2xl backdrop-blur-xl md:hidden"
          >
            {/* Header Identitas Akun Ringkas Tanpa Avatar di Mobile */}
            {isPending ? (
              <div
                aria-hidden="true"
                className="mb-2 space-y-1.5 border-b border-border/80 pb-2.5"
              >
                <div className="h-3.5 w-28 animate-pulse rounded bg-muted" />
                <div className="h-2.5 w-36 animate-pulse rounded bg-muted/70" />
              </div>
            ) : isAuthenticated && user ? (
              <div className="mb-2 flex items-center justify-between gap-2.5 border-b border-border/80 pb-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="size-1.5 shrink-0 rounded-full bg-emerald-500"
                    />
                    <p className="truncate text-xs font-semibold text-foreground">
                      {user.name}
                    </p>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {user.email}
                  </p>
                </div>
                {isProfileLoading ? (
                  <span
                    aria-hidden="true"
                    className="h-4.5 w-20 shrink-0 animate-pulse rounded-md bg-muted"
                  />
                ) : user.isInternal ? (
                  <Badge
                    variant="secondary"
                    className="shrink-0 gap-1 px-1.5 text-[10px]"
                  >
                    <ShieldCheck className="size-2.5 text-primary" />
                    <span>{user.role.replace(/_/g, " ")}</span>
                  </Badge>
                ) : user.nolg ? (
                  <Badge
                    variant="outline"
                    className="shrink-0 px-1.5 font-mono text-[10px]"
                  >
                    {user.nolg}
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="shrink-0 px-1.5 text-[10px]"
                  >
                    Pelanggan
                  </Badge>
                )}
              </div>
            ) : null}

            {/* Daftar Navigasi Utama */}
            <ul>
              {isAuthenticated && !isProfileLoading && user?.isInternal ? (
                <li className="border-b border-border/80">
                  <Link
                    href="/dashboard"
                    onClick={close}
                    className="flex items-center justify-between py-3 text-label-14 font-semibold text-foreground transition-colors hover:text-primary"
                  >
                    <span className="flex items-center gap-2">
                      <LayoutDashboard className="size-4 text-primary" />
                      <span>Dashboard Operasional</span>
                    </span>
                    <ArrowRight className="size-4 text-muted-foreground" />
                  </Link>
                </li>
              ) : null}

              {mainNavLinks.map((link) => {
                const isActive =
                  pathname === link.href ||
                  pathname.startsWith(`${link.href}/`)

                return (
                  <li
                    key={link.href}
                    className="border-b border-border/80 last:border-b-0"
                  >
                    <Link
                      href={link.href}
                      onClick={close}
                      aria-current={isActive ? "page" : undefined}
                      className={cn(
                        "flex items-center justify-between py-3 text-label-14 transition-colors",
                        isActive
                          ? "font-semibold text-[#0070f3] dark:text-sky-400"
                          : "font-medium text-foreground hover:text-primary"
                      )}
                    >
                      <span>{link.label}</span>
                      {isActive ? (
                        <span
                          aria-hidden="true"
                          className="size-1.5 rounded-full bg-current"
                        />
                      ) : null}
                    </Link>
                  </li>
                )
              })}

              {isAuthenticated && user ? (
                <li className="border-t border-border/80">
                  <button
                    type="button"
                    disabled={signingOut}
                    onClick={async () => {
                      if (signingOut) return
                      setSigningOut(true)
                      try {
                        clearPublicUserProfileCache()
                        await signOut()
                        close()
                        startNavigationProgress("/")
                        router.push("/")
                        router.refresh()
                      } finally {
                        setSigningOut(false)
                      }
                    }}
                    className="flex w-full items-center justify-between py-3 text-left text-label-14 font-medium text-destructive transition-opacity hover:opacity-80 cursor-pointer"
                  >
                    <span>{signingOut ? "Mengakhiri sesi…" : "Keluar"}</span>
                    <LogOut className="size-4" />
                  </button>
                </li>
              ) : null}
            </ul>

            {/* Zona Aksi Bawah (Tema, Autentikasi & Unduh Aplikasi) */}
            <div className="mt-2.5 flex flex-col gap-2 border-t border-border/80 pt-2.5">
              <div className="flex items-center justify-between rounded-xl border border-border/75 bg-background/70 px-3 py-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Tema Tampilan
                </span>
                <div
                  role="radiogroup"
                  aria-label="Pilih tema tampilan"
                  className="flex h-6.5 shrink-0 items-center gap-0.5 rounded-full border border-border/80 bg-muted/50 p-0.5"
                >
                  {[
                    { value: "system", label: "Sistem", Icon: Monitor },
                    { value: "light", label: "Terang", Icon: Sun },
                    { value: "dark", label: "Gelap", Icon: Moon },
                  ].map(({ value, label, Icon }) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-label={`Tema ${label.toLowerCase()}`}
                      aria-checked={activeTheme === value}
                      title={label}
                      onClick={() => setTheme(value)}
                      className={cn(
                        "inline-flex size-5.5 items-center justify-center rounded-full transition-colors cursor-pointer",
                        activeTheme === value
                          ? "bg-background text-foreground shadow-2xs ring-1 ring-border"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Icon className="size-3" />
                    </button>
                  ))}
                </div>
              </div>

              {!isPending && !isAuthenticated ? (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href={authNavLink.href}
                    onClick={close}
                    className="inline-flex h-9.5 items-center justify-center gap-1.5 rounded-full bg-foreground px-4 text-label-13 font-medium text-background shadow-xs transition-opacity hover:opacity-90"
                  >
                    <span>{authNavLink.label}</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href={registerNavLink.href}
                    onClick={close}
                    className="inline-flex h-9.5 items-center justify-center rounded-full border border-border bg-background px-4 text-label-13 font-medium text-foreground transition-colors hover:bg-muted"
                  >
                    {registerNavLink.label}
                  </Link>
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  close()
                  promptInstall()
                }}
                className="inline-flex h-9.5 w-full items-center justify-center gap-2 rounded-full border border-border/85 bg-muted/55 px-4 text-label-13 font-medium text-foreground transition-colors hover:bg-muted cursor-pointer"
              >
                <Smartphone
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
                <span>{isInstalled ? "Buka App" : downloadAppLink.label}</span>
              </button>
            </div>
          </div>
        </>
      ) : null}
    </>
  )
}
