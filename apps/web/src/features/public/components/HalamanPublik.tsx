import * as React from "react"
import { Info, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { PanduanMobileSheet } from "./PanduanMobileSheet"

export interface MobileAppHeroConfig {
  badge: string
  title: string
  subtitle: string
  panduanEyebrow?: string
}

/**
 * Layout arsitektural bersih untuk 3 halaman layanan utama pelanggan:
 * - Mendukung mode `mobileAppHero` (Fintech-Grade Native Mobile Header + Bottom Sheet Panduan)
 *   agar di layar < lg terasa 100% seperti aplikasi native iOS / Android premium,
 *   sembari mempertahankan layout 2 kolom arsitektural penuh di desktop (lg+).
 */
export function HalamanPublik({
  judul,
  lede,
  aside,
  mobileAppHero,
  children,
}: {
  eyebrow?: string
  judul: string
  lede: string
  aside: React.ReactNode
  activeService?: string
  mobileAppHero?: MobileAppHeroConfig
  children: React.ReactNode
}) {
  return (
    <div className="w-full bg-transparent font-sans text-foreground">
      {/* Mode Native Mobile App Hero (< lg) bila diaktifkan pada halaman */}
      {mobileAppHero ? (
        <section className="px-3 pt-2.5 sm:px-6 sm:pt-4 lg:hidden">
          <div className="relative overflow-hidden rounded-[26px] border border-slate-800/90 bg-linear-to-br from-[#051329] via-[#0a2348] to-[#0e366e] px-4 pt-4 pb-11 text-white shadow-[0_16px_36px_-14px_rgba(6,20,45,0.65)] ring-1 ring-white/12 ring-inset sm:px-6 sm:pt-5 sm:pb-12">
            {/* Ambient Sapphire Glow & Subtle Precision Matrix */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 -right-12 size-48 rounded-full bg-sky-400/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 -left-10 size-44 rounded-full bg-blue-500/18 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#ffffff_1px,transparent_1px)] [background-size:14px_14px]"
            />

            {/* Top Utility Bar: Status Badge & Native Drawer Trigger */}
            <div className="relative flex items-center justify-between gap-2">
              <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-white/14 bg-white/8 px-2.5 py-1 text-[10.5px] font-semibold tracking-wide text-sky-100 backdrop-blur-md">
                <span className="relative flex size-1.75 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex size-1.75 rounded-full bg-emerald-400" />
                </span>
                <span className="truncate">{mobileAppHero.badge}</span>
              </span>

              <PanduanMobileSheet
                variant="glass"
                eyebrow={mobileAppHero.panduanEyebrow ?? mobileAppHero.title}
              >
                {aside}
              </PanduanMobileSheet>
            </div>

            {/* Crisp Native App Title & Concise Subtitle */}
            <div className="relative mt-3.5 space-y-1">
              <h1 className="text-[21px] leading-tight font-bold tracking-tight text-white sm:text-2xl">
                {mobileAppHero.title}
              </h1>
              <p className="max-w-xl text-xs leading-relaxed text-sky-100/80 sm:text-[13px]">
                {mobileAppHero.subtitle}
              </p>
            </div>
          </div>
        </section>
      ) : null}

      {/* Editorial Header — Tampil di semua ukuran jika tanpa mobileAppHero, atau khusus Desktop (lg+) jika memakai mobileAppHero */}
      <section className={cn("relative", mobileAppHero && "hidden lg:block")}>
        <div className="mx-auto w-full max-w-360 px-4 pt-4 pb-2 sm:px-6 sm:pt-8 sm:pb-4 lg:px-12 lg:pt-11 lg:pb-6">
          <h1 className="fluid-page-title max-w-3xl font-bold tracking-tight text-balance text-foreground">
            {judul}
          </h1>
          <p className="fluid-body mt-1.5 max-w-2xl text-muted-foreground sm:mt-2.5">
            {lede}
          </p>
        </div>
      </section>

      {/* Main Grid Content — Form Utama Langsung Menyatu di Mobile */}
      <div
        className={cn(
          "mx-auto grid w-full max-w-360 grid-cols-1 gap-4 px-3.5 pb-6 sm:gap-7 sm:px-6 sm:pb-10 lg:grid-cols-12 lg:gap-12 lg:px-12 lg:pt-4 lg:pb-14",
          mobileAppHero
            ? "relative z-10 -mt-7 px-3 pt-0 pb-5 sm:-mt-8 sm:px-6 lg:mt-0"
            : "pt-2 sm:pt-3"
        )}
      >
        {/* Kolom Formulir Utama */}
        <div className="min-w-0 lg:col-span-7 lg:col-start-6">{children}</div>

        {/* Kolom Panduan & Referensi */}
        <aside
          className={cn(
            "min-w-0 lg:order-first lg:col-span-5 lg:col-start-1 lg:row-start-1",
            mobileAppHero && "hidden lg:block"
          )}
        >
          {/* Mobile / Tablet (< lg) fallback untuk halaman yang belum memakai mobileAppHero */}
          {!mobileAppHero ? (
            <details className="group rounded-2xl border border-border/80 bg-card shadow-2xs lg:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 outline-none [&::-webkit-details-marker]:hidden">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/80">
                    <Info className="size-3.5" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="truncate text-xs font-semibold tracking-tight text-foreground">
                      Panduan &amp; Informasi Resmi
                    </h2>
                    <p className="truncate text-[11px] text-muted-foreground">
                      Ketuk untuk membaca petunjuk pengisian lengkap
                    </p>
                  </div>
                </div>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <div className="space-y-3 border-t border-border/65 p-3.5">
                {aside}
              </div>
            </details>
          ) : null}

          {/* Desktop (lg+): Sticky Architectural Reference Panel */}
          <div className="hidden space-y-4 rounded-2xl border border-border/80 bg-card p-5 shadow-2xs lg:sticky lg:top-24 lg:block">
            <div className="flex items-center justify-between border-b border-border/65 pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex size-6.5 items-center justify-center rounded-lg border border-border/75 bg-muted/60 text-foreground/80">
                  <Info className="size-3.5" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold tracking-tight text-foreground">
                    Panduan &amp; Informasi
                  </h2>
                  <p className="text-[11px] font-normal text-muted-foreground">
                    Referensi resmi layanan pelanggan
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3">{aside}</div>
          </div>
        </aside>
      </div>
    </div>
  )
}

export function AsideBlok({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div
      aria-label={label}
      className="rounded-2xl border border-border/75 bg-card/85 p-3.5 shadow-2xs transition-colors hover:border-border sm:p-4 dark:bg-muted/20"
    >
      <h3 className="mb-2 text-xs font-semibold tracking-tight text-foreground sm:text-[13px]">
        {label}
      </h3>
      <div className="text-xs leading-relaxed text-muted-foreground">
        {children}
      </div>
    </div>
  )
}

export function LangkahList({
  langkah,
}: {
  langkah: readonly { judul: string; detail: string }[]
}) {
  return (
    <ol className="space-y-0">
      {langkah.map((langkahItem, i) => (
        <li
          key={langkahItem.judul}
          className="relative flex gap-3 pb-3.5 last:pb-0"
        >
          {i < langkah.length - 1 && (
            <span
              aria-hidden="true"
              className="absolute top-5 left-2.75 h-[calc(100%-0.9rem)] w-px bg-border/70"
            />
          )}
          <span className="flex size-5.5 shrink-0 items-center justify-center rounded-full border border-border/85 bg-card font-mono text-[10px] font-semibold text-foreground">
            {i + 1}
          </span>
          <span className="flex flex-col gap-0.5 pt-0.5">
            <span className="text-xs font-semibold tracking-tight text-foreground">
              {langkahItem.judul}
            </span>
            <span className="text-[11px] leading-relaxed text-muted-foreground">
              {langkahItem.detail}
            </span>
          </span>
        </li>
      ))}
    </ol>
  )
}

export function KartuBerbingkai({
  label,
  className,
  contentClassName,
  children,
}: {
  label?: string
  chip?: string
  className?: string
  contentClassName?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border/80 bg-card text-card-foreground shadow-2xs",
        className
      )}
    >
      {label && (
        <div className="flex flex-row items-center justify-between border-b border-border/75 px-4 py-3 sm:px-6 sm:py-3.5">
          <h2 className="text-xs font-semibold tracking-tight text-foreground sm:text-sm">
            {label}
          </h2>
        </div>
      )}
      <div className={cn("p-4 sm:p-6", contentClassName)}>{children}</div>
    </div>
  )
}
