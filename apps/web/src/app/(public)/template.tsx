import type { ReactNode } from "react"

export default function PublicTemplate({ children }: { children: ReactNode }) {
  return (
    <div className="page-transition-enter flex flex-1 flex-col">
      {children}
    </div>
  )
}
