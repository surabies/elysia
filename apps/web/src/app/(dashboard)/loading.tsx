import { Skeleton } from "@/components/ui/skeleton";

const ROW_WIDTHS = [
  { primary: "w-44", secondary: "w-28", meta: "w-20" },
  { primary: "w-56", secondary: "w-36", meta: "w-16" },
  { primary: "w-40", secondary: "w-32", meta: "w-24" },
  { primary: "w-52", secondary: "w-24", meta: "w-20" },
  { primary: "w-48", secondary: "w-36", meta: "w-16" },
  { primary: "w-36", secondary: "w-28", meta: "w-24" },
] as const;

export default function DashboardLoading() {
  return (
    <div
      aria-busy="true"
      className="dashboard-loading-delay mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-5 p-4 md:p-6"
    >
      <span role="status" className="sr-only">
        Memuat ruang kerja
      </span>

      {/* Header Ruang Kerja Minimalis */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-6 w-44 rounded-md" />
          <Skeleton className="h-3.5 w-68 max-w-[75vw] rounded-md" />
        </div>
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-24 rounded-lg" />
          <Skeleton className="h-8 w-28 rounded-lg" />
        </div>
      </div>

      {/* Bingkai Permukaan Utama (Netral & Proporsional untuk Tabel, Analitik, maupun Form) */}
      <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-border/70 bg-card/55">
        {/* Strip Kontrol / Filter Halus */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-52 max-w-[55vw] rounded-lg" />
            <Skeleton className="hidden h-8 w-24 rounded-lg sm:block" />
          </div>
          <Skeleton className="h-7 w-20 rounded-md" />
        </div>

        {/* Baris Arsitektural Tenang Tanpa Avatar Palsu */}
        <div className="divide-y divide-border/45 px-4">
          {ROW_WIDTHS.map((row, index) => (
            <div
              key={index}
              className="flex items-center justify-between gap-4 py-3.5"
            >
              <div className="flex min-w-0 items-center gap-4">
                <Skeleton className="h-3.5 w-14 shrink-0 rounded" />
                <Skeleton
                  className={`h-3.5 ${row.primary} max-w-[42vw] rounded`}
                />
                <Skeleton
                  className={`hidden h-3 ${row.secondary} rounded md:block`}
                />
              </div>
              <Skeleton className={`h-3.5 ${row.meta} shrink-0 rounded`} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
