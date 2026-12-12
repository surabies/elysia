import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn(
        "relative overflow-hidden rounded-md bg-muted/65 dark:bg-muted/40",
        "before:pointer-events-none before:absolute before:inset-0 before:-translate-x-full",
        "before:bg-linear-to-r before:from-transparent before:via-foreground/[0.045] before:to-transparent",
        "before:animate-[skeleton-shimmer_2s_cubic-bezier(0.4,0,0.2,1)_infinite] motion-reduce:before:animate-none",
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
