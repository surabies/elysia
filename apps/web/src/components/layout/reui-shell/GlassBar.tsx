"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface GlassBarProps {
  children: React.ReactNode;
  variant?: "top" | "bottom";
  className?: string;
}

export function GlassBar({
  children,
  variant = "top",
  className,
}: GlassBarProps) {
  return (
    <div
      data-tinted="true"
      className={cn(
        "flex w-full min-w-0 flex-wrap items-center justify-between gap-2 rounded-[18px] bg-(--shell-tint) text-(--shell-ink) backdrop-blur-sm",
        variant === "top" ? "min-h-9 px-3 py-2" : "min-h-8 px-3 py-1.5",
        className,
      )}
    >
      {children}
    </div>
  );
}
