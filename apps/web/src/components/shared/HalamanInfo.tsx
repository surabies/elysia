import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { TombolKembaliMobile } from "./TombolKembaliMobile"

export function HalamanInfo({
  judul,
  deskripsi,
  badge = "Informasi Resmi",
  actions,
  children,
  className,
}: {
  judul: string
  deskripsi: string
  badge?: string
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "w-full bg-transparent font-sans text-foreground",
        className
      )}
    >
      {/* Mobile & Tablet (< lg): Native Fintech Secondary App Header */}
      <section className="px-3 pt-2.5 sm:px-6 sm:pt-4 lg:hidden">
        <div className="relative overflow-hidden rounded-[26px] border border-slate-800/90 bg-linear-to-br from-[#051329] via-[#0a2348] to-[#0e366e] px-4 pt-4 pb-10 text-white shadow-[0_16px_36px_-14px_rgba(6,20,45,0.65)] ring-1 ring-white/12 ring-inset sm:px-6 sm:pt-5 sm:pb-11">
          {/* Ambient Sapphire Glow & Precision Micro-Matrix */}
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

          {/* Top Bar: Native Back Pill + Category Badge */}
          <div className="relative flex items-center justify-between gap-2">
            <TombolKembaliMobile />

            <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-white/14 bg-white/8 px-2.5 py-1 text-[10.5px] font-semibold tracking-wide text-sky-100 backdrop-blur-md">
              <span className="size-1.5 shrink-0 rounded-full bg-sky-300" />
              <span className="truncate">{badge}</span>
            </span>
          </div>

          {/* Title, Subtitle & Adaptive Action Buttons */}
          <div className="relative mt-3.5 space-y-1">
            <h1 className="text-[20px] leading-tight font-bold tracking-tight text-white sm:text-2xl">
              {judul}
            </h1>
            <p className="max-w-xl text-xs leading-relaxed text-sky-100/80 sm:text-[13px]">
              {deskripsi}
            </p>
          </div>

          {actions ? (
            <div className="relative mt-3.5 flex flex-wrap items-center gap-2 [--background:#061833] [--border:rgba(255,255,255,0.22)] [--card:rgba(255,255,255,0.11)] [--foreground:#ffffff] [--muted-foreground:#bae6fd] [--muted:rgba(255,255,255,0.18)]">
              {actions}
            </div>
          ) : null}
        </div>
      </section>

      {/* Desktop (lg+): Editorial Header Utuh */}
      <section className="relative hidden lg:block">
        <div className="mx-auto w-full max-w-360 px-12 pt-11 pb-6">
          <div className="flex flex-row items-end justify-between gap-4">
            <div className="max-w-3xl">
              <h1 className="fluid-page-title font-bold tracking-tight text-balance text-foreground">
                {judul}
              </h1>
              <p className="fluid-body mt-2.5 max-w-2xl text-muted-foreground">
                {deskripsi}
              </p>
            </div>

            {actions ? (
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {actions}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Main Content Area: Layered Sheet Canvas di Mobile (< lg), Grid Arsitektural Utuh di Desktop (lg+) */}
      <div className="relative z-10 -mt-6 mx-auto w-full max-w-360 px-3 pb-6 sm:-mt-7 sm:px-6 sm:pb-10 lg:mt-0 lg:px-12 lg:pt-4 lg:pb-16">
        <div className="space-y-5 rounded-[24px] border border-border/80 bg-background/98 p-3.5 shadow-[0_14px_34px_-12px_rgba(0,0,0,0.08)] sm:space-y-7 sm:rounded-3xl sm:p-5 lg:space-y-10 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none dark:border-white/10 dark:bg-[#0d0e12]/98 dark:shadow-[0_18px_40px_-12px_rgba(0,0,0,0.68)] lg:dark:bg-transparent lg:dark:shadow-none">
          {children}
        </div>
      </div>
    </div>
  )
}

export function Bagian({
  judul,
  subjudul,
  actions,
  className,
  children,
}: {
  judul: string
  subjudul?: string
  actions?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section className={cn("space-y-3 sm:space-y-4", className)}>
      <div className="flex flex-wrap items-end justify-between gap-2 px-0.5">
        <div className="max-w-2xl">
          <h2 className="text-[15px] font-bold tracking-tight text-foreground sm:text-xl">
            {judul}
          </h2>
          {subjudul ? (
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground sm:mt-1 sm:text-sm">
              {subjudul}
            </p>
          ) : null}
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </div>
      <div>{children}</div>
    </section>
  )
}

export function KontenContoh({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-border/80 bg-card/75 p-4 text-xs text-muted-foreground sm:text-sm">
      {children}
    </div>
  )
}
