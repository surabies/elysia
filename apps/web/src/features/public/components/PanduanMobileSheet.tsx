"use client"

import * as React from "react"
import { BookOpen, X } from "lucide-react"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"

export function PanduanMobileSheet({
  eyebrow,
  children,
}: {
  eyebrow: string
  children: React.ReactNode
}) {
  return (
    <Drawer>
      <DrawerTrigger asChild>
        <button
          type="button"
          className="android-pressable inline-flex items-center gap-1.5 rounded-full border border-[#0070f3]/25 bg-[#0070f3]/10 dark:border-sky-400/30 dark:bg-sky-400/12 px-2.5 py-1 text-[11px] font-semibold text-[#0070f3] dark:text-sky-300 shadow-2xs cursor-pointer lg:hidden shrink-0"
        >
          <BookOpen className="size-3" />
          <span>Panduan</span>
        </button>
      </DrawerTrigger>
      <DrawerContent className="max-h-[85dvh] rounded-t-3xl border-t border-border bg-background text-foreground lg:hidden">
        <div className="mx-auto flex w-full max-w-lg flex-col overflow-hidden">
          <DrawerHeader className="flex flex-row items-center justify-between border-b border-border/70 px-4 py-3 text-left">
            <div className="min-w-0">
              <DrawerTitle className="text-sm font-bold tracking-tight text-foreground">
                Panduan &amp; Informasi Layanan
              </DrawerTitle>
              <DrawerDescription className="text-[11px] text-muted-foreground truncate">
                {eyebrow}
              </DrawerDescription>
            </div>
            <DrawerClose asChild>
              <button
                type="button"
                aria-label="Tutup panduan"
                className="android-pressable flex size-7 shrink-0 items-center justify-center rounded-full border border-border bg-muted/60 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            </DrawerClose>
          </DrawerHeader>
          <div className="overflow-y-auto px-4 py-3.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-3">
            {children}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}
