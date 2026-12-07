"use client"

import * as React from "react"
import { Check, Copy, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import type { ProfilPelangganInfolang } from "./types"

function isStatusAktif(status: string | null | undefined): boolean {
  if (!status) return false
  return status.toUpperCase().includes("AKTIF")
}

export function RiwayatPelangganHeader({
  profil,
  onTutup,
}: {
  profil: ProfilPelangganInfolang
  onTutup?: () => void
}) {
  const [tersalin, setTersalin] = React.useState(false)

  const salinNolg = React.useCallback(async () => {
    try {
      await navigator.clipboard.writeText(profil.nolg)
      setTersalin(true)
    } catch {
      // Abaikan jika clipboard API diblokir
    }
  }, [profil.nolg])

  React.useEffect(() => {
    if (!tersalin) return
    const timer = setTimeout(() => setTersalin(false), 1600)
    return () => clearTimeout(timer)
  }, [tersalin])

  const aktif = isStatusAktif(profil.status)

  return (
    <header className="sticky top-0 z-20 flex flex-col gap-2 border-b border-border bg-background/95 px-3 py-2.5 backdrop-blur-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold tracking-tight text-foreground">
            {profil.nama || "Tanpa nama"}
          </h3>
          <div className="mt-0.5 flex items-center gap-1.5">
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {profil.nolg}
            </span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={salinNolg}
                  aria-label={
                    tersalin
                      ? "Nomor langganan tersalin"
                      : "Salin nomor langganan"
                  }
                  className="size-5 rounded-md text-muted-foreground hover:text-foreground"
                >
                  {tersalin ? (
                    <Check className="size-3 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {tersalin ? "Tersalin" : "Salin No. Langganan"}
              </TooltipContent>
            </Tooltip>
            {tersalin && (
              <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                Tersalin
              </span>
            )}
          </div>
        </div>

        {onTutup && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onTutup}
            aria-label="Tutup panel riwayat pelanggan"
            title="Tutup panel (Esc)"
            className="size-6 shrink-0 rounded-md text-muted-foreground hover:text-foreground"
          >
            <X className="size-3.5" />
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Badge
          variant="outline"
          className={cn(
            "rounded-md px-1.5 py-0 text-[11px] font-medium",
            aktif
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          )}
        >
          {profil.status || "—"}
        </Badge>
        {profil.tarifKode && (
          <Badge
            variant="secondary"
            className="rounded-md px-1.5 py-0 font-mono text-[11px] font-medium"
            title={profil.tarifNama ?? undefined}
          >
            {profil.tarifKode}
          </Badge>
        )}
        {profil.isMbr && (
          <Badge
            variant="outline"
            className="rounded-md px-1.5 py-0 text-[11px] font-medium text-muted-foreground"
          >
            MBR
          </Badge>
        )}
      </div>
    </header>
  )
}
