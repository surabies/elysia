"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronDown,
  FileText,
  Gauge,
  LayoutDashboard,
  LogOut,
  MessageSquareWarning,
  Monitor,
  Moon,
  Phone,
  ShieldCheck,
  Sun,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { GeistAvatar } from "./navigation/sidebar/lib/GeistAvatar"
import { startNavigationProgress } from "./NavigationProgress"
import { signOut, useSession } from "@/lib/auth-client"

export interface PublicUserInfo {
  id: string
  name: string
  email: string
  image: string | null
  nolg: string | null
  role: string
  roles: string[]
  isInternal: boolean
}

let cachedPublicProfile: {
  id: string
  user: PublicUserInfo
} | null = null

export function clearPublicUserProfileCache() {
  cachedPublicProfile = null
}

const emptySubscribe = () => () => {}

function useIsHydrated(): boolean {
  return React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  )
}

export function usePublicUserSession() {
  const isHydrated = useIsHydrated()
  const { data: sessionData, isPending: isSessionPending } = useSession()
  const [profile, setProfile] = React.useState<{
    id: string
    user: PublicUserInfo
  } | null>(() => cachedPublicProfile)

  const sessionUser = sessionData?.user
  const sessionId = sessionUser?.id
  const sessionName = sessionUser?.name
  const sessionEmail = sessionUser?.email
  const sessionImage = sessionUser?.image
  const sessionNolg =
    (sessionUser as { nolg?: string | null } | undefined)?.nolg ?? null

  React.useEffect(() => {
    if (!sessionId) {
      cachedPublicProfile = null
      return
    }

    let active = true
    const controller = new AbortController()
    const fallbackUser: PublicUserInfo = {
      id: sessionId,
      name: sessionName ?? "Pengguna",
      email: sessionEmail ?? "",
      image: sessionImage ?? null,
      nolg: sessionNolg,
      role: "USER",
      roles: ["USER"],
      isInternal: false,
    }

    fetch("/api/me", {
      credentials: "include",
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Gagal memuat profil (${res.status})`)
        return res.json()
      })
      .then((json) => {
        if (!active) return
        const u = json?.data?.user
        if (u) {
          const nextProfile = {
            id: sessionId,
            user: {
              id: u.id,
              name: u.name ?? sessionName ?? "Pengguna",
              email: u.email ?? sessionEmail ?? "",
              image: u.image ?? sessionImage ?? null,
              nolg: u.nolg ?? null,
              role: u.role ?? "USER",
              roles: Array.isArray(u.roles) ? u.roles : ["USER"],
              isInternal: Boolean(u.isInternal),
            } satisfies PublicUserInfo,
          }
          cachedPublicProfile = nextProfile
          setProfile(nextProfile)
        }
      })
      .catch((error) => {
        if (!active || controller.signal.aborted) return
        console.warn("[PUBLIC_PROFILE_FETCH]", error)
        const nextProfile = { id: sessionId, user: fallbackUser }
        cachedPublicProfile = nextProfile
        setProfile(nextProfile)
      })

    return () => {
      active = false
      controller.abort()
    }
  }, [sessionId, sessionName, sessionEmail, sessionImage, sessionNolg])

  const isPending = !isHydrated || isSessionPending
  const isAuthenticated = isHydrated && Boolean(sessionId)

  const resolvedProfile =
    sessionId && profile?.id === sessionId
      ? profile
      : sessionId && cachedPublicProfile?.id === sessionId
        ? cachedPublicProfile
        : null

  const fallbackUser: PublicUserInfo | null = sessionId
    ? {
        id: sessionId,
        name: sessionName ?? "Pengguna",
        email: sessionEmail ?? "",
        image: sessionImage ?? null,
        nolg: sessionNolg,
        role: "USER",
        roles: ["USER"],
        isInternal: false,
      }
    : null

  const isProfileLoading = Boolean(sessionId) && !resolvedProfile

  return {
    isAuthenticated,
    isPending,
    isProfileLoading,
    user: resolvedProfile ? resolvedProfile.user : fallbackUser,
  }
}

export function getPublicUserInitials(name: string, email: string): string {
  const source = name.trim() || email
  const parts = source.split(/[\s@.]+/).filter(Boolean)
  return (parts[0]?.[0] ?? "U").concat(parts[1]?.[0] ?? "").toUpperCase()
}

function getShortDisplayName(name: string, email: string): string {
  const trimmed = name.trim()
  if (trimmed) {
    const firstWord = trimmed.split(/\s+/)[0] ?? trimmed
    return firstWord.length > 14 ? `${firstWord.slice(0, 13)}…` : firstWord
  }
  const emailPrefix = email.split("@")[0] ?? "Akun"
  return emailPrefix.length > 14 ? `${emailPrefix.slice(0, 13)}…` : emailPrefix
}

export function PublicAuthSkeleton({
  variant = "desktop",
}: {
  variant?: "desktop" | "mobile"
}) {
  if (variant === "mobile") {
    return (
      <div
        aria-hidden="true"
        className="flex size-8.5 shrink-0 items-center justify-center rounded-full border border-border/60 bg-muted/55 md:hidden"
      >
        <span className="size-6.5 animate-pulse rounded-full bg-foreground/10" />
      </div>
    )
  }

  return (
    <div
      aria-hidden="true"
      className="hidden h-9 shrink-0 items-center gap-2 rounded-full border border-border/65 bg-muted/45 pl-1.5 pr-3 md:inline-flex"
    >
      <span className="size-6.5 animate-pulse rounded-full bg-foreground/10" />
      <span className="hidden h-2.5 w-14 animate-pulse rounded-full bg-foreground/10 lg:inline-block" />
    </div>
  )
}

export function PublicUserMenu({
  user,
  isProfileLoading = false,
  variant = "desktop",
}: {
  user: PublicUserInfo
  isProfileLoading?: boolean
  variant?: "desktop" | "mobile"
}) {
  const router = useRouter()
  const isHydrated = useIsHydrated()
  const { theme, setTheme } = useTheme()
  const activeTheme = isHydrated ? (theme ?? "system") : "system"
  const [signingOut, setSigningOut] = React.useState(false)
  const [open, setOpen] = React.useState(false)
  const [avatarOverride, setAvatarOverride] = React.useState<{
    image: string | null
  } | null>(null)

  React.useEffect(() => {
    function handleAvatarUpdated(event: Event) {
      const customEvent = event as CustomEvent<{ image: string | null }>
      setAvatarOverride({ image: customEvent.detail.image })
    }
    window.addEventListener("user-avatar-updated", handleAvatarUpdated)
    return () =>
      window.removeEventListener("user-avatar-updated", handleAvatarUpdated)
  }, [])

  const activeImage =
    avatarOverride !== null ? avatarOverride.image : user.image
  const initials = getPublicUserInitials(user.name, user.email)
  const shortName = getShortDisplayName(user.name, user.email)

  async function handleSignOut() {
    if (signingOut) return
    setSigningOut(true)
    try {
      clearPublicUserProfileCache()
      await signOut()
      setOpen(false)
      startNavigationProgress("/")
      router.push("/")
      router.refresh()
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        {variant === "mobile" ? (
          <button
            type="button"
            aria-label={`Menu akun ${user.name}`}
            className="android-pressable relative flex size-8.5 shrink-0 items-center justify-center rounded-full border border-border/85 bg-card/90 shadow-2xs transition-all duration-150 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-primary/45 data-[state=open]:ring-2 data-[state=open]:ring-primary/15 md:hidden cursor-pointer animate-in fade-in zoom-in-95"
          >
            <GeistAvatar
              src={activeImage}
              alt={user.name}
              initials={initials}
              size={28}
            />
            <span
              aria-hidden="true"
              className="absolute right-0 bottom-0 size-2 rounded-full bg-emerald-500 ring-[1.5px] ring-background"
            />
          </button>
        ) : (
          <button
            type="button"
            aria-label={`Menu akun ${user.name}`}
            className="group/user-trigger relative hidden h-9 shrink-0 items-center gap-2 rounded-full border border-border/85 bg-card/85 pl-1.5 pr-2.5 text-left text-foreground shadow-2xs backdrop-blur-md transition-all duration-150 hover:border-foreground/25 hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-foreground/30 data-[state=open]:bg-muted/85 md:inline-flex cursor-pointer animate-in fade-in zoom-in-95"
          >
            <span className="relative flex shrink-0 items-center justify-center">
              <GeistAvatar
                src={activeImage}
                alt={user.name}
                initials={initials}
                size={26}
              />
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -bottom-0.5 size-2 rounded-full bg-emerald-500 ring-[1.5px] ring-background"
              />
            </span>

            <span className="hidden max-w-24 truncate text-label-13 font-medium leading-none text-foreground lg:inline-block xl:max-w-28">
              {shortName}
            </span>

            <ChevronDown
              aria-hidden="true"
              className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover/user-trigger:text-foreground group-data-[state=open]/user-trigger:rotate-180"
            />
          </button>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-68 min-w-68 rounded-2xl border border-border/90 bg-popover/98 p-1.5 text-sm shadow-[0_12px_36px_rgba(0,0,0,0.14)] backdrop-blur-xl dark:shadow-[0_12px_36px_rgba(0,0,0,0.6)]"
      >
        {/* Header Identitas Akun */}
        <div className="flex items-start gap-2.5 px-2.5 py-2">
          <GeistAvatar
            src={activeImage}
            alt={user.name}
            initials={initials}
            size={36}
            className="mt-0.5"
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <p className="truncate text-xs font-semibold leading-tight text-foreground">
              {user.name}
            </p>
            <p className="mt-0.5 truncate text-[11px] leading-tight text-muted-foreground">
              {user.email}
            </p>
            {isProfileLoading ? (
              <span
                aria-hidden="true"
                className="mt-1.5 h-4 w-24 animate-pulse rounded-md bg-muted"
              />
            ) : user.isInternal ? (
              <Badge
                variant="secondary"
                className="mt-1.5 h-4.5 w-fit gap-1 px-1.5 text-[10px] font-medium"
              >
                <ShieldCheck className="size-2.5 text-primary" />
                <span>{user.role.replace(/_/g, " ")}</span>
              </Badge>
            ) : user.nolg ? (
              <Badge
                variant="outline"
                className="mt-1.5 h-4.5 w-fit px-1.5 font-mono text-[10px]"
              >
                No. Pelanggan: {user.nolg}
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="mt-1.5 h-4.5 w-fit px-1.5 text-[10px]"
              >
                Pelanggan
              </Badge>
            )}
          </div>
        </div>

        <DropdownMenuSeparator className="my-1" />

        {/* Pengalih Tema (Segmented Pill Switcher selaras dengan Dashboard) */}
        <div className="flex h-8 items-center justify-between rounded-lg pl-2.5 pr-1 transition-colors hover:bg-muted/60">
          <span className="text-xs font-medium text-foreground">
            Tema Tampilan
          </span>
          <div
            role="radiogroup"
            aria-label="Pilih tema tampilan"
            className="flex h-6.5 shrink-0 items-center gap-0.5 rounded-full border border-border bg-muted/50 p-0.5"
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

        <DropdownMenuSeparator className="my-1" />

        {/* Menu Akses Sesuai Role (RBAC Defense-in-Depth) */}
        <div className="flex flex-col gap-0.5">
          {isProfileLoading ? (
            <div aria-hidden="true" className="space-y-1 px-1 py-0.5">
              <div className="h-8 animate-pulse rounded-lg bg-muted/55" />
              <div className="h-8 animate-pulse rounded-lg bg-muted/40" />
            </div>
          ) : user.isInternal ? (
            <DropdownMenuItem
              asChild
              onSelect={() => setOpen(false)}
              className="h-8.5 cursor-pointer rounded-lg pl-2.5 pr-2 font-medium"
            >
              <Link
                href="/dashboard"
                className="flex w-full items-center justify-between"
              >
                <span className="flex items-center gap-2 text-xs text-foreground">
                  <LayoutDashboard className="size-3.5 text-primary" />
                  <span>Dashboard Operasional</span>
                </span>
                <ArrowUpRight className="size-3.5 text-muted-foreground" />
              </Link>
            </DropdownMenuItem>
          ) : (
            <>
              <DropdownMenuItem
                asChild
                onSelect={() => setOpen(false)}
                className="h-8 cursor-pointer rounded-lg pl-2.5 pr-2"
              >
                <Link
                  href="/akun"
                  className="flex w-full items-center justify-between"
                >
                  <span className="text-xs text-foreground">Kontak Akun</span>
                  <Phone className="size-3.5 text-muted-foreground" />
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                asChild
                onSelect={() => setOpen(false)}
                className="h-8 cursor-pointer rounded-lg pl-2.5 pr-2"
              >
                <Link
                  href="/cek-tagihan"
                  className="flex w-full items-center justify-between"
                >
                  <span className="text-xs text-foreground">Cek Tagihan</span>
                  <FileText className="size-3.5 text-muted-foreground" />
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                asChild
                onSelect={() => setOpen(false)}
                className="h-8 cursor-pointer rounded-lg pl-2.5 pr-2"
              >
                <Link
                  href="/lapor-meter"
                  className="flex w-full items-center justify-between"
                >
                  <span className="text-xs text-foreground">
                    Lapor Angka Meter
                  </span>
                  <Gauge className="size-3.5 text-muted-foreground" />
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                asChild
                onSelect={() => setOpen(false)}
                className="h-8 cursor-pointer rounded-lg pl-2.5 pr-2"
              >
                <Link
                  href="/pengaduan-air"
                  className="flex w-full items-center justify-between"
                >
                  <span className="text-xs text-foreground">Pengaduan Air</span>
                  <MessageSquareWarning className="size-3.5 text-muted-foreground" />
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem
                asChild
                onSelect={() => setOpen(false)}
                className="h-8 cursor-pointer rounded-lg pl-2.5 pr-2"
              >
                <Link
                  href="/info-gangguan"
                  className="flex w-full items-center justify-between"
                >
                  <span className="text-xs text-foreground">Info Gangguan</span>
                  <AlertTriangle className="size-3.5 text-muted-foreground" />
                </Link>
              </DropdownMenuItem>
            </>
          )}
        </div>

        <DropdownMenuSeparator className="my-1" />

        {/* Keluar Sesi */}
        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault()
            void handleSignOut()
          }}
          disabled={signingOut}
          className="h-8 cursor-pointer rounded-lg pl-2.5 pr-2 text-destructive focus:bg-destructive/10 focus:text-destructive dark:focus:bg-destructive/20"
        >
          <div className="flex w-full items-center justify-between">
            <span className="text-xs font-medium">
              {signingOut ? "Mengakhiri sesi…" : "Keluar"}
            </span>
            <LogOut className="size-3.5 text-destructive" />
          </div>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
