"use client"

import { LayoutDashboard, LogOut, Menu, X } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"

import { PillButton } from "@/components/shared/PillButton"
import { usePwa } from "@/components/pwa/PwaProvider"
import { Badge } from "@/components/ui/badge"
import { GeistAvatar } from "@/components/layout/navigation/sidebar/lib/GeistAvatar"
import type { PublicUserInfo } from "@/components/layout/PublicUserMenu"
import { downloadAppLink, mainNavLinks } from "@/config/site"
import { signOut } from "@/lib/auth-client"
import { cn } from "@/lib/utils"

interface MobileMenuProps {
  open?: boolean
  onOpenChange?: (open: boolean) => void
  isAuthenticated?: boolean
  user?: PublicUserInfo | null
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email
  const parts = source.split(/[\s@.]+/).filter(Boolean)
  return (parts[0]?.[0] ?? "U").concat(parts[1]?.[0] ?? "").toUpperCase()
}

/**
 * Menu layar kecil (< md): panel putih jatuh dari header dengan latar gelap.
 * Dirender di dalam <header> (fixed), sehingga panel & overlay mengikuti header.
 */
export function MobileMenu({
  open: controlledOpen,
  onOpenChange,
  isAuthenticated = false,
  user = null,
}: MobileMenuProps = {}) {
  const router = useRouter()
  const [signingOut, setSigningOut] = useState(false)
  const visibleLinks = isAuthenticated
    ? mainNavLinks.filter(
        (link) => link.href !== "/login" && link.href !== "/daftar"
      )
    : mainNavLinks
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
          "android-pressable flex size-8.5 items-center justify-center rounded-xl border transition-all duration-200 outline-none md:hidden cursor-pointer",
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
            className="animate-content-fade-up absolute inset-x-3 top-[calc(100%+0.5rem)] z-40 rounded-2xl border border-border/90 bg-card/98 p-3 text-foreground shadow-2xl backdrop-blur-xl md:hidden"
          >
            {isAuthenticated && user ? (
              <div className="mb-2 flex items-center gap-3 border-b border-border pb-3">
                <GeistAvatar
                  src={user.image}
                  alt={user.name}
                  initials={getInitials(user.name, user.email)}
                  size={36}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {user.name}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {user.email}
                  </p>
                  {user.isInternal ? (
                    <Badge variant="secondary" className="mt-1 text-[10px]">
                      {user.role.replace(/_/g, " ")}
                    </Badge>
                  ) : user.nolg ? (
                    <Badge
                      variant="outline"
                      className="mt-1 text-[10px] font-mono"
                    >
                      No. Pelanggan: {user.nolg}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="mt-1 text-[10px]">
                      Pelanggan
                    </Badge>
                  )}
                </div>
              </div>
            ) : null}

            <ul>
              {isAuthenticated && user?.isInternal ? (
                <li className="border-b border-border">
                  <Link
                    href="/dashboard"
                    onClick={close}
                    className="flex items-center gap-2 py-3 text-label-14 font-medium text-foreground hover:text-primary transition-colors"
                  >
                    <LayoutDashboard className="size-4" />
                    <span>Dashboard Operasional</span>
                  </Link>
                </li>
              ) : null}

              {visibleLinks.map((link) => (
                <li
                  key={link.href}
                  className="border-b border-border last:border-b-0"
                >
                  <Link
                    href={link.href}
                    onClick={close}
                    className="block py-3 text-label-14 font-medium text-foreground hover:text-primary transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}

              {isAuthenticated && user ? (
                <li className="border-t border-border">
                  <button
                    type="button"
                    disabled={signingOut}
                    onClick={async () => {
                      if (signingOut) return
                      setSigningOut(true)
                      try {
                        await signOut()
                        close()
                        router.push("/")
                        router.refresh()
                      } finally {
                        setSigningOut(false)
                      }
                    }}
                    className="flex w-full items-center gap-2 py-3 text-left text-label-14 font-medium text-destructive hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    <LogOut className="size-4" />
                    <span>{signingOut ? "Keluar…" : "Keluar"}</span>
                  </button>
                </li>
              ) : null}
            </ul>

            <PillButton
              type="button"
              onClick={() => {
                close()
                promptInstall()
              }}
              className="mt-3 h-9 w-full cursor-pointer"
            >
              {isInstalled ? "BUKA APP" : downloadAppLink.label}
            </PillButton>
          </div>
        </>
      ) : null}
    </>
  )
}
