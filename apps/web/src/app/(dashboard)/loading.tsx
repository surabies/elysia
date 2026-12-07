import { Skeleton } from "@/components/ui/skeleton";

function Placeholder({ className }: { className: string }) {
  return <Skeleton className={`motion-reduce:animate-none ${className}`} />;
}

export default function DashboardLoading() {
  return (
    <div
      aria-busy="true"
      className="dashboard-loading-delay mx-auto w-full max-w-[1600px] space-y-6 p-4 md:p-6"
    >
      <span role="status" className="sr-only">
        Memuat halaman
      </span>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <Placeholder className="h-7 w-48" />
          <Placeholder className="h-4 w-72 max-w-[80vw]" />
        </div>
        <div className="flex gap-2">
          <Placeholder className="h-9 w-24" />
          <Placeholder className="h-9 w-9" />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="space-y-3 rounded-lg border border-border p-4"
          >
            <Placeholder className="h-4 w-28" />
            <Placeholder className="h-7 w-20" />
            <Placeholder className="h-3 w-36 max-w-full" />
          </div>
        ))}
      </div>

      <div className="space-y-4 rounded-lg border border-border p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-2">
            <Placeholder className="h-5 w-40" />
            <Placeholder className="h-3 w-56 max-w-[70vw]" />
          </div>
          <Placeholder className="h-9 w-32" />
        </div>

        <div className="space-y-3 pt-2">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-3">
              <Placeholder className="size-8 shrink-0 rounded-full" />
              <Placeholder className="h-4 w-1/3" />
              <Placeholder className="ml-auto h-4 w-20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
