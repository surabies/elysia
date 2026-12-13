import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function HalamanInfo({
  judul,
  deskripsi,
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
      {/* Editorial Header — Menyatu penuh dengan kanvas LandingShell tanpa garis pemotong */}
      <section className="relative">
        <div className="mx-auto w-full max-w-360 px-4 pt-4 pb-2 sm:px-6 sm:pt-8 sm:pb-4 lg:px-12 lg:pt-11 lg:pb-6">
          <div className="flex flex-col gap-3.5 md:flex-row md:items-end md:justify-between">
            <div className="max-w-3xl">
              <h1 className="fluid-page-title font-bold tracking-tight text-balance text-foreground">
                {judul}
              </h1>
              <p className="fluid-body mt-1.5 max-w-2xl text-muted-foreground sm:mt-2.5">
                {deskripsi}
              </p>
            </div>

            {actions ? (
              <div className="flex shrink-0 flex-wrap items-center gap-2 pt-0.5 md:pt-0">
                {actions}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* Main Content Area — Geometri dan ritme selaras dengan HalamanPublik & Landing */}
      <div className="mx-auto w-full max-w-360 space-y-6 px-3.5 pt-2 pb-7 sm:space-y-8 sm:px-6 sm:pt-3 sm:pb-12 lg:space-y-10 lg:px-12 lg:pt-4 lg:pb-16">
        {children}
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
    <section className={cn("space-y-3.5 sm:space-y-4", className)}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="max-w-2xl">
          <h2 className="text-base font-bold tracking-tight text-foreground sm:text-xl">
            {judul}
          </h2>
          {subjudul ? (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground sm:text-sm">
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
