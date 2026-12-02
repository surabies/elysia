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
        "grid w-full grid-flow-col auto-cols-fr gap-1 rounded-xl sm:rounded-2xl bg-muted/85 p-1 sm:p-1.5 border border-border/85 select-none shadow-inner",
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
        "android-pressable flex min-h-[38px] sm:min-h-[44px] min-w-0 items-center justify-center gap-1.5 sm:gap-2 rounded-lg sm:rounded-xl px-2 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-muted-foreground transition-all cursor-pointer outline-none truncate",
        "hover:text-foreground hover:bg-background/50",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
        "data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:shadow-xs",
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
      className={cn("mt-3.5 sm:mt-6 outline-none data-[state=inactive]:hidden", className)}
    >
      {children}
    </TabsPrimitive.Content>
  )
}
