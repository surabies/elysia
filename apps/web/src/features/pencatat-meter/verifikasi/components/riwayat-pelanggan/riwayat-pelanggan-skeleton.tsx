"use client"

import { Skeleton } from "@/components/ui/skeleton"
import { Separator } from "@/components/ui/separator"

export function RiwayatPelangganSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex w-full min-w-0 flex-col gap-4 p-3"
    >
      <span role="status" className="sr-only">
        Memuat riwayat pelanggan
      </span>

      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-3.5 w-32" />
        </div>
        <div className="flex items-center gap-1.5">
          <Skeleton className="h-5 w-14 rounded-md" />
          <Skeleton className="h-5 w-12 rounded-md" />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 3 }, (_, idx) => (
          <div
            key={idx}
            className="space-y-1.5 rounded-md border border-border p-2.5"
          >
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-5 w-12" />
          </div>
        ))}
      </div>

      <Skeleton className="h-[88px] w-full rounded-md" />

      <Separator />

      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: 6 }, (_, idx) => (
          <div key={idx} className="space-y-1">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-4 w-28" />
          </div>
        ))}
      </div>

      <div className="space-y-2 pt-1">
        {Array.from({ length: 4 }, (_, idx) => (
          <Skeleton key={idx} className="h-7 w-full rounded-md" />
        ))}
      </div>
    </div>
  )
}
