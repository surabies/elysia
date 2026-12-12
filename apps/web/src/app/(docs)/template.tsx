import type { ReactNode } from "react"

export default function DocsTemplate({ children }: { children: ReactNode }) {
  return <div className="page-transition-enter w-full">{children}</div>
}
