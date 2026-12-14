"use client"

import * as React from "react"
import { Tabs as TabsPrimitive } from "radix-ui"
import { cn } from "@/lib/utils"

export function PillTabs({
  defaultValue,
  className,
  children,
}: {
  defaultValue: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <TabsPrimitive.Root
      defaultValue={defaultValue}
      className={cn("flex w-full flex-col", className)}
    >
      {children}
    </TabsPrimitive.Root>
  )
}

export function PillTabsList({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <TabsPrimitive.List
      className={cn(
        "grid w-full auto-cols-fr grid-flow-col gap-1 rounded-2xl border border-border/75 bg-muted/75 p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] select-none dark:border-white/8 dark:bg-zinc-900/85",
        className
      )}
    >
      {children}
    </TabsPrimitive.List>
  )
}

export function PillTabsTrigger({
  value,
  className,
  children,
}: {
  value: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <TabsPrimitive.Trigger
      value={value}
      className={cn(
        "android-pressable flex min-h-[40px] min-w-0 cursor-pointer items-center justify-center gap-1.5 truncate rounded-xl px-2.5 py-2 text-xs font-medium text-muted-foreground transition-all outline-none sm:min-h-[44px] sm:gap-2 sm:px-4 sm:text-sm",
        "hover:bg-background/45 hover:text-foreground",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
        "data-[state=active]:bg-card data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-[0_2px_8px_-2px_rgba(0,0,0,0.08),0_1px_2px_rgba(0,0,0,0.04)] data-[state=active]:ring-1 data-[state=active]:ring-black/[0.04] dark:data-[state=active]:bg-zinc-800/95 dark:data-[state=active]:ring-white/10",
        "data-[state=active]:[&_svg]:text-[#0070f3] dark:data-[state=active]:[&_svg]:text-sky-400",
        className
      )}
    >
      {children}
    </TabsPrimitive.Trigger>
  )
}

export function PillTabsContent({
  value,
  forceMount,
  className,
  children,
}: {
  value: string
  forceMount?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <TabsPrimitive.Content
      value={value}
      forceMount={forceMount ? true : undefined}
      className={cn(
        "mt-4 outline-none data-[state=inactive]:hidden sm:mt-5",
        className
      )}
    >
      {children}
    </TabsPrimitive.Content>
  )
}
