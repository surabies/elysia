"use client"

import { ChevronDown } from "lucide-react"
import Link from "next/link"
import { useState } from "react"

import { useMediaQuery } from "@/hooks/use-media-query"
import { getLinkProps } from "@/lib/links"
import type { FooterNavGroup } from "@/types/site"

interface FooterNavColumnProps {
  group: FooterNavGroup
}

/** Akordeon di mobile, selalu terbuka di desktop (≥ 992px). */
export function FooterNavColumn({ group }: FooterNavColumnProps) {
  const [open, setOpen] = useState(false)
  const isDesktop = useMediaQuery("(min-width: 62rem)")

  return (
    <details open={isDesktop || open} className="group border-b border-border/60 py-2.5 last:border-b-0 lg:border-b-0 lg:py-0 lg:ml-6 lg:w-50">
      <summary
        onClick={(event) => {
          event.preventDefault()
          setOpen((current) => !current)
        }}
        className="relative flex h-7 cursor-pointer list-none items-center justify-between text-xs sm:text-label-13 font-semibold text-foreground uppercase tracking-wider outline-none lg:pointer-events-none lg:mb-5 lg:h-6 lg:p-0 [&::-webkit-details-marker]:hidden"
      >
        <span>{group.title}</span>
        <ChevronDown
          size={16}
          className="shrink-0 text-muted-foreground transition-transform duration-150 ease-in group-open:rotate-180 lg:hidden"
          aria-hidden="true"
        />
      </summary>

      <nav aria-label={group.title} className="pt-1.5 pb-1 lg:pt-0 lg:pb-0">
        {group.links.map((link) => (
          <div key={link.label} className="my-2 lg:my-2.5">
            <Link
              href={link.href}
              {...getLinkProps(link)}
              className="text-xs sm:text-copy-13 text-muted-foreground hover:text-foreground transition-colors block py-0.5 lg:py-0"
            >
              {link.label}
            </Link>
          </div>
        ))}
      </nav>
    </details>
  )
}
