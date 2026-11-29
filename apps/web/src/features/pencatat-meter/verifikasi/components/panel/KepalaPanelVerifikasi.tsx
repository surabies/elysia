import { ChevronUp } from "lucide-react"
import { Badge, StatusDot } from "@cater/ui"
import { cn } from "@/lib/utils"

export function KepalaPanelVerifikasi({
  konteks,
  label,
  judul,
  deskripsi,
  terbuka,
  onToggle,
}: {
  konteks: string
  label: string
  judul: string
  deskripsi: string
  terbuka: boolean
  onToggle: () => void
}) {
  return (
    <>
      <div
        className={cn(
          "@container/header relative group/header grid min-w-0 w-full shrink-0",
          "transition-[grid-template-rows,margin] duration-200 ease-out motion-reduce:transition-none",
          terbuka ? "grid-rows-[1fr]" : "-mb-3 grid-rows-[0fr] pointer-events-none"
        )}
      >
        <div
          aria-hidden={!terbuka}
          className={cn("min-h-0 min-w-0", !terbuka && "overflow-hidden")}
        >
          <header className="relative overflow-hidden rounded-lg border border-border bg-card/70 p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)] backdrop-blur-xl dark:bg-card/40 dark:shadow-none">
            <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-foreground/20 to-transparent" />
            <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-gradient-to-br from-blue-500/12 via-cyan-500/6 to-transparent blur-3xl dark:from-blue-500/18 dark:via-cyan-500/10" />
            <div className="pointer-events-none absolute -bottom-20 -left-20 h-52 w-52 rounded-full bg-gradient-to-tr from-cyan-500/6 via-teal-500/6 to-transparent blur-3xl dark:from-cyan-500/12 dark:via-teal-500/6" />
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.03] dark:opacity-[0.06]"
              style={{
                backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)",
                backgroundSize: "20px 20px",
              }}
            />

            <div className="relative z-10 flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2.5 border-b border-border pb-3">
                <div className="flex items-center gap-2.5">
                  <StatusDot state="ready" size="sm" showPulse />
                  <span className="font-mono text-[11px] font-semibold tracking-wider text-foreground uppercase">
                    PDAM Tirtawening
                  </span>
                  <span className="text-muted-foreground/30">•</span>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {konteks}
                  </span>
                </div>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Badge
                    variant="gray-subtle"
                    size="sm"
                    className="font-mono uppercase"
                  >
                    {label}
                  </Badge>
                  <span className="text-label-12 text-muted-foreground">
                    Verifikasi Pembacaan
                  </span>
                </div>
                <h1 className="mt-1.5 text-heading-20 font-semibold tracking-tight text-foreground">
                  {judul}
                </h1>
                <p className="mt-0.5 max-w-3xl text-copy-13 text-muted-foreground">
                  {deskripsi}
                </p>
              </div>
            </div>

          </header>
        </div>
        {terbuka && (
          <button
            type="button"
            aria-label="Sembunyikan panel judul"
            title="Sembunyikan panel judul"
            onClick={onToggle}
            className={cn(
              "absolute -bottom-3 left-1/2 -translate-x-1/2 z-30",
              "size-6 rounded-full border border-border bg-card",
              "grid place-content-center cursor-pointer transition-opacity duration-150",
              "opacity-0 pointer-events-none group-hover/header:opacity-100 group-hover/header:pointer-events-auto focus-visible:opacity-100 focus-visible:pointer-events-auto shadow-xs",
              "hover:bg-neutral-100 hover:border-neutral-400 dark:hover:bg-neutral-800"
            )}
          >
            <ChevronUp className="size-3.5 text-muted-foreground" />
          </button>
        )}
      </div>
    </>
  )
}
