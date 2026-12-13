import { User } from "@/components/ui/hugeicons-compat"
import type { HasilCekTagihan } from "../../lib/api"

export function HasilTagihanHeader({ hasil }: { hasil: HasilCekTagihan }) {
  const { pelanggan } = hasil

  return (
    <div className="border-b border-border/75 bg-muted/25 px-4 py-3.5 sm:px-6 sm:py-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5 sm:space-y-1">
          <span className="block text-[10px] font-semibold tracking-widest text-muted-foreground uppercase">
            No. Langganan
          </span>

          <p className="truncate font-mono text-base font-bold tracking-tight text-foreground min-[380px]:text-lg sm:text-xl">
            {pelanggan.nomorLangganan}
          </p>

          <div className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-muted-foreground sm:text-sm">
            <User className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate text-foreground/90">{pelanggan.nama}</span>
          </div>
        </div>

        {pelanggan.tarifGolongan && (
          <div className="max-w-[44%] shrink-0 rounded-xl border border-border/80 bg-card px-2.5 py-1.5 text-right shadow-2xs sm:px-3.5 sm:py-2">
            <p className="text-[9.5px] font-semibold tracking-wider text-muted-foreground uppercase sm:text-[10px]">
              Golongan
            </p>
            <p className="truncate font-mono text-xs font-bold text-foreground">
              {pelanggan.tarifGolongan.kodeAsli}
            </p>
            <p className="truncate text-[10px] text-muted-foreground sm:text-[11px]">
              {pelanggan.tarifGolongan.kategori}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
