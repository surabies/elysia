import { Skeleton } from "@/components/ui/skeleton"

export default function PublicRouteLoading() {
  return (
    <div
      aria-busy="true"
      className="page-loading-delay w-full bg-transparent font-sans text-foreground"
    >
      <span role="status" className="sr-only">
        Memuat halaman layanan
      </span>

      {/* Editorial Header Placeholder selaras geometri HalamanPublik tanpa badge */}
      <section className="relative">
        <div className="mx-auto w-full max-w-360 px-4 pt-4 pb-2 sm:px-6 sm:pt-8 sm:pb-4 lg:px-12 lg:pt-11 lg:pb-6">
          <div className="max-w-2xl space-y-2.5">
            <Skeleton className="h-7 w-[80%] rounded-lg sm:h-9" />
            <Skeleton className="h-7 w-[52%] rounded-lg sm:h-9" />
          </div>

          <div className="mt-2.5 max-w-xl space-y-2">
            <Skeleton className="h-4 w-full rounded-md" />
            <Skeleton className="hidden h-4 w-4/5 rounded-md sm:block" />
          </div>
        </div>
      </section>

      {/* Main Content Grid Placeholder */}
      <div className="mx-auto grid w-full max-w-360 grid-cols-1 gap-4 px-3.5 pt-2 pb-6 sm:gap-7 sm:px-6 sm:pt-3 sm:pb-10 lg:grid-cols-12 lg:gap-12 lg:px-12 lg:pt-4 lg:pb-14">
        {/* Primary Surface Card */}
        <div className="min-w-0 lg:col-span-7 lg:col-start-6">
          <div className="space-y-5 rounded-2xl border border-border/75 bg-card p-4 shadow-2xs sm:p-6">
            <div className="space-y-2">
              <Skeleton className="h-4 w-40 rounded-md" />
              <Skeleton className="h-3.5 w-64 max-w-full rounded-md" />
            </div>

            <div className="space-y-3">
              <Skeleton className="h-11 w-full rounded-xl" />
              <div className="grid grid-cols-2 gap-3 pt-1">
                <Skeleton className="h-10 w-full rounded-xl" />
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
            </div>

            <div className="border-t border-border/55 pt-4">
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
          </div>
        </div>

        {/* Aside / Reference Surface */}
        <aside className="min-w-0 lg:order-first lg:col-span-5 lg:col-start-1 lg:row-start-1">
          <div className="flex items-center justify-between rounded-2xl border border-border/75 bg-card px-4 py-3.5 shadow-2xs lg:hidden">
            <div className="flex items-center gap-3">
              <Skeleton className="size-7 rounded-lg" />
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-36 rounded" />
                <Skeleton className="h-2.5 w-48 rounded" />
              </div>
            </div>
            <Skeleton className="size-4 rounded" />
          </div>

          <div className="hidden space-y-4 rounded-2xl border border-border/75 bg-card p-5 shadow-2xs lg:block">
            <div className="flex items-center gap-2.5 border-b border-border/60 pb-3.5">
              <Skeleton className="size-6.5 rounded-lg" />
              <div className="space-y-1">
                <Skeleton className="h-3.5 w-32 rounded" />
                <Skeleton className="h-2.5 w-24 rounded" />
              </div>
            </div>

            <div className="space-y-3">
              <div className="space-y-2 rounded-xl border border-border/65 bg-background/70 p-4">
                <Skeleton className="h-3.5 w-40 rounded" />
                <Skeleton className="h-3 w-full rounded" />
                <Skeleton className="h-3 w-4/5 rounded" />
              </div>
              <div className="space-y-2 rounded-xl border border-border/65 bg-background/70 p-4">
                <Skeleton className="h-3.5 w-36 rounded" />
                <Skeleton className="h-3 w-full rounded" />
                <Skeleton className="h-3 w-3/4 rounded" />
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
