"use client"

import * as React from "react"
import { Box, Map as MapIcon, Satellite } from "lucide-react"
import { cn } from "@/lib/utils"
import type { MapViewMode } from "@/lib/mapbox"

export interface MapViewModeSwitcherProps {
  value: MapViewMode
  onChange: (mode: MapViewMode) => void
  className?: string
  compact?: boolean
}

const MODES: Array<{
  value: MapViewMode
  label: string
  icon: React.ComponentType<{ className?: string }>
}> = [
  { value: "2d", label: "2D", icon: MapIcon },
  { value: "3d", label: "3D", icon: Box },
  { value: "satellite", label: "Satelit", icon: Satellite },
]

export function MapViewModeSwitcher({
  value,
  onChange,
  className,
  compact = false,
}: MapViewModeSwitcherProps) {
  return (
    <div
      role="group"
      aria-label="Mode tampilan peta"
      className={cn(
        "pointer-events-auto inline-flex w-fit items-center gap-0.5 rounded-lg border border-border bg-card/95 p-1 text-label-12 shadow-sm backdrop-blur-xs",
        className
      )}
    >
      {MODES.map((item) => {
        const Icon = item.icon
        const active = value === item.value
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-md font-medium transition-colors",
              compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-label-12",
              active
                ? "bg-foreground text-background shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className={compact ? "size-3" : "size-3.5"} />
            <span>{item.label}</span>
          </button>
        )
      })}
    </div>
  )
}
