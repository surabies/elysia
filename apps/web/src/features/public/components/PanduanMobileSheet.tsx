"use client"

import * as React from "react"
import { BookOpen, Sparkles, X } from "lucide-react"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"
import { cn } from "@/lib/utils"

export function PanduanMobileSheet({
  eyebrow,
  label = "Panduan",
  variant = "default",
  children,
}: {
  eyebrow: string
  label?: string
  variant?: "default" | "glass"
  children: React.ReactNode
}) {
  return (
    <Drawer>
      <DrawerTrigger asChild>
        <button
          type="button"
          className={cn(
            "android-pressable inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all lg:hidden",
            variant === "glass"
              ? "border border-white/18 bg-white/10 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] backdrop-blur-md hover:bg-white/16 active:bg-white/20"
              : "border border-[#0070f3]/25 bg-[#0070f3]/10 text-[#0070f3] shadow-2xs dark:border-sky-400/30 dark:bg-sky-400/12 dark:text-sky-300"
          )}
        >
          <BookOpen className="size-3.5 opacity-90" />
          <span>{label}</span>
        </button>
      </DrawerTrigger>
      <DrawerContent className="max-h-[86dvh] rounded-t-[28px] border-t border-border/80 bg-background/98 text-foreground shadow-2xl backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex w-full max-w-lg flex-col overflow-hidden">
          <DrawerHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/70 px-4 pt-3 pb-3.5 text-left">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-[#0070f3]/20 bg-[#0070f3]/10 text-[#0070f3] dark:border-sky-400/25 dark:bg-sky-400/12 dark:text-sky-400">
                <Sparkles className="size-4" />
              </span>
              <div className="min-w-0">
                <DrawerTitle className="text-sm font-bold tracking-tight text-foreground">
                  Panduan &amp; Standar Layanan
                </DrawerTitle>
                <DrawerDescription className="truncate text-[11px] text-muted-foreground">
                  {eyebrow}
                </DrawerDescription>
              </div>
            </div>
            <DrawerClose asChild>
              <button
                type="button"
                aria-label="Tutup panduan"
                className="android-pressable flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border/80 bg-muted/65 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </DrawerClose>
          </DrawerHeader>
          <div className="space-y-3 overflow-y-auto px-4 py-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            {children}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
