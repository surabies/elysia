import * as React from "react"
import { Info, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Layout arsitektural bersih untuk 3 halaman layanan utama pelanggan:
 * - Mobile-First & Task-First: langsung menampilkan judul ringkas dan kartu formulir utama di layar pertama (above-the-fold) tanpa badge dekoratif maupun garis potong latar.
 * - Satu kanal panduan terpadu: akordeon rapi di bawah formulir pada mobile (< lg), dan panel referensi sticky di kiri pada desktop (lg+).
 */
export function HalamanPublik({
  judul,
  lede,
  aside,
  children,
}: {
  eyebrow?: string
  judul: string
  lede: string
  aside: React.ReactNode
  activeService?: string
  children: React.ReactNode
}) {
  return (
    <div className="w-full bg-transparent font-sans text-foreground">
      {/* Editorial Header — Menyatu Penuh dengan Kanvas Tanpa Badge & Tanpa Sekat Garis */}
      <section className="relative">
        <div className="mx-auto w-full max-w-360 px-4 pt-4 pb-2 sm:px-6 sm:pt-8 sm:pb-4 lg:px-12 lg:pt-11 lg:pb-6">
          <h1 className="fluid-page-title max-w-3xl font-bold tracking-tight text-balance text-foreground">
            {judul}
          </h1>
          <p className="fluid-body mt-1.5 max-w-2xl text-muted-foreground sm:mt-2.5">
            {lede}
          </p>
        </div>
      </section>

      {/* Main Grid Content — Form Utama Langsung Paling Atas di Mobile */}
      <div className="mx-auto grid w-full max-w-360 grid-cols-1 gap-4 px-3.5 pt-2 pb-6 sm:gap-7 sm:px-6 sm:pt-3 sm:pb-10 lg:grid-cols-12 lg:gap-12 lg:px-12 lg:pt-4 lg:pb-14">
        {/* Kolom Formulir Utama */}
        <div className="min-w-0 lg:col-span-7 lg:col-start-6">{children}</div>

        {/* Kolom Panduan & Referensi */}
        <aside className="min-w-0 lg:order-first lg:col-span-5 lg:col-start-1 lg:row-start-1">
          {/* Mobile / Tablet (< lg): Satu Akordeon Bersih di Bawah Formulir */}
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
      className="rounded-xl border border-border/70 bg-background/70 p-3.5 transition-colors hover:border-border sm:p-4 dark:bg-muted/15"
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
