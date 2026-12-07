import type { ReactNode } from "react";

export default function DashboardTemplate({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="dashboard-page-enter flex min-h-0 min-w-0 flex-1 flex-col">
      {children}
    </div>
  );
}
