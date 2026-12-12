import { Skeleton } from "@/components/ui/skeleton"

export default function DocsRouteLoading() {
  return (
    <div
      aria-busy="true"
      className="page-loading-delay mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8"
    >
      <span role="status" className="sr-only">
        Memuat dokumentasi
      </span>

      <div className="space-y-2.5 border-b border-border/60 pb-6">
        <Skeleton className="h-4 w-28 rounded-full" />
        <Skeleton className="h-8 w-80 max-w-full rounded-lg" />
        <Skeleton className="h-4 w-112 max-w-full rounded-md" />
      </div>

      <div className="space-y-4">
        <Skeleton className="h-28 w-full rounded-xl" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      </div>
    </div>
  )
}
