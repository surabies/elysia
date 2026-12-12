import { Skeleton } from "@/components/ui/skeleton"

export default function AuthRouteLoading() {
  return (
    <div
      aria-busy="true"
      className="page-loading-delay w-full rounded-2xl border border-border/75 bg-card/85 p-6 shadow-xs backdrop-blur-sm"
    >
      <span role="status" className="sr-only">
        Memuat halaman autentikasi
      </span>

      <div className="space-y-2">
        <Skeleton className="h-6 w-36 rounded-md" />
        <Skeleton className="h-3.5 w-56 max-w-full rounded-md" />
      </div>

      <div className="mt-6 space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-28 rounded" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-20 rounded" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
        <Skeleton className="mt-2 h-10 w-full rounded-lg" />
      </div>
    </div>
  )
}
