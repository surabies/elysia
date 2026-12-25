import { CheckCircle2, RefreshCw, Tag } from "lucide-react"
import type { HasilCekTagihan } from "../../lib/api"
import { samarkanNamaPublik, samarkanNomorLangganan } from "../../lib/format"

export function HasilTagihanHeader({
  hasil,
  onReset,
}: {
  hasil: HasilCekTagihan
  onReset?: () => void
}) {
  const { pelanggan } = hasil

  return (
    <div className="border-b border-border/75 bg-linear-to-br from-emerald-500/[0.06] via-muted/20 to-transparent px-4 py-3.5 sm:px-6 sm:py-4 dark:border-white/8 dark:from-emerald-500/[0.1]">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="size-4.5" />
          </span>

          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-foreground sm:text-base">
              {samarkanNamaPublik(pelanggan.nama)}
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-xs font-semibold text-muted-foreground">
                {samarkanNomorLangganan(pelanggan.nomorLangganan)}
              </span>
              {pelanggan.tarifGolongan ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-card/85 px-2 py-0.2 font-mono text-[10px] font-semibold text-foreground/85 dark:bg-zinc-800/90">
                  <Tag className="size-2.5 text-muted-foreground" />
                  <span>{pelanggan.tarifGolongan.kodeAsli}</span>
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {onReset ? (
          <button
            type="button"
            onClick={onReset}
            className="android-pressable inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-border/85 bg-card px-2.5 text-[11px] font-semibold text-foreground shadow-2xs transition-colors hover:bg-muted dark:bg-zinc-800/90"
          >
            <RefreshCw className="size-3 text-muted-foreground" />
            <span>Ganti</span>
          </button>
        ) : null}
      </div>
    </div>
  )
}
