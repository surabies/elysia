import Link from "next/link"

import { appStoreLinks } from "@/config/site"
import { getLinkProps } from "@/lib/links"
import { cn } from "@/lib/utils"

interface AppStoreButtonsProps {
  className?: string
  buttonClassName?: string
}

function GooglePlayGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn("size-3.5 shrink-0", className)}
    >
      <path d="M3.61 1.814 13.793 12 3.61 22.186a1.52 1.52 0 0 1-.428-1.06V2.874c0-.4.154-.778.428-1.06Zm10.89 10.893 2.716 2.716-11.27 6.404 8.554-9.12Zm3.65-1.825 2.345 1.333c.79.449.79 1.184 0 1.633l-2.345 1.332-2.948-2.149 2.948-2.15ZM5.946 2.112l11.27 6.404-2.716 2.716-8.554-9.12Z" />
    </svg>
  )
}

function AppleGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={cn("size-3.5 shrink-0", className)}
    >
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
    </svg>
  )
}

export function AppStoreButtons({
  className,
  buttonClassName,
}: AppStoreButtonsProps) {
  return (
    <div className={cn("flex flex-wrap items-center gap-2.5", className)}>
      {appStoreLinks.map((store) => {
        const isApple = store.label.toLowerCase().includes("apple") || store.label.toLowerCase().includes("app store")

        return (
          <Link
            key={store.label}
            href={store.href}
            {...getLinkProps(store)}
            className={cn(
              "android-pressable inline-flex h-9.5 items-center justify-center gap-2 rounded-full border border-border/85 bg-card px-4 text-xs sm:text-label-13 font-medium normal-case tracking-normal text-foreground shadow-2xs transition-all duration-150 hover:border-foreground/30 hover:bg-muted/70 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              buttonClassName
            )}
          >
            {isApple ? (
              <AppleGlyph className="-mt-0.5 text-foreground/85" />
            ) : (
              <GooglePlayGlyph className="text-foreground/85" />
            )}
            <span>{store.label}</span>
          </Link>
        )
      })}
    </div>
  )
}
