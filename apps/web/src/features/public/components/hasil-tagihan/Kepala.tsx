import { CheckCircle2, User } from "@/components/ui/hugeicons-compat"
import type { HasilCekTagihan } from "../../lib/api"

export function HasilTagihanHeader({ hasil }: { hasil: HasilCekTagihan }) {
  const { pelanggan } = hasil

  return (
    <div className="border-b border-border/80 bg-gradient-to-r from-blue-500/6 via-card to-sky-500/6 px-3.5 py-3.5 sm:px-6 sm:py-5">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1 space-y-0.5 sm:space-y-1">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="text-[9.5px] sm:text-[10px] font-semibold tracking-widest text-muted-foreground uppercase">
              No. Langganan
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 text-[9.5px] sm:text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="size-2.5 sm:size-3 text-emerald-600 dark:text-emerald-400" /> Aktif
            </span>
          </div>

          <p className="font-mono text-base min-[380px]:text-lg sm:text-xl font-bold tracking-tight text-foreground truncate">
            {pelanggan.nomorLangganan}
          </p>

          <div className="flex items-center gap-1.5 text-xs sm:text-sm text-muted-foreground font-medium min-w-0">
            <User className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate text-foreground/90">{pelanggan.nama}</span>
          </div>
        </div>

        {pelanggan.tarifGolongan && (
          <div className="shrink-0 rounded-xl border border-border/80 bg-card px-2.5 py-1.5 sm:px-3.5 sm:py-2 shadow-2xs text-right max-w-[44%]">
            <p className="text-[9.5px] sm:text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
              Golongan
            </p>
            <p className="font-mono text-xs font-bold text-blue-600 dark:text-sky-400 truncate">
              {pelanggan.tarifGolongan.kodeAsli}
            </p>
            <p className="text-[10px] sm:text-[11px] text-muted-foreground truncate">
              {pelanggan.tarifGolongan.kategori}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
