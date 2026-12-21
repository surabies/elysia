"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { motion } from "motion/react"
import { Check } from "lucide-react"

import { Container } from "@/components/shared/Container"
import { PillButton } from "@/components/shared/PillButton"
import { SwipeRevealMedia } from "@/components/shared/SwipeRevealMedia"
import { cn } from "@/lib/utils"
import type { FeatureMedia, FeatureSectionContent } from "@/types/home"
import { MockupLaporMeter } from "./MockupLaporMeter"
import { MockupPengaduan } from "./MockupPengaduan"

interface FeatureSectionProps {
  section: FeatureSectionContent
}

function FeatureMediaView({
  media,
  imageOverride,
}: {
  media: FeatureMedia
  imageOverride?: FeatureSectionContent["imageOverride"]
}) {
  if (imageOverride) {
    return (
      <div className="group relative aspect-16/10 sm:aspect-4/5 overflow-hidden rounded-lg border border-border/80 bg-neutral-950 shadow-none">
        <Image
          src={imageOverride.src}
          alt={imageOverride.alt}
          fill
          unoptimized
          sizes="(min-width: 1280px) 516px, (min-width: 768px) 50vw, 100vw"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-103"
        />
      </div>
    )
  }

  if (media.type === "mockup") {
    if (media.name === "lapor-meter") {
      return <MockupLaporMeter />
    }
    return <MockupPengaduan />
  }

  if (media.type === "image") {
    return (
      <div className="group relative aspect-16/10 sm:aspect-4/5 overflow-hidden rounded-lg border border-border/80 bg-neutral-950 shadow-none">
        <Image
          src={media.src}
          alt={media.alt}
          width={media.width}
          height={media.height}
          unoptimized
          sizes="(min-width: 1280px) 516px, (min-width: 768px) 50vw, 100vw"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-103"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-3 py-2.5 sm:p-4 text-white flex items-center justify-between gap-2">
          <span className="text-[11px] sm:text-xs font-mono font-medium text-white/90 truncate">
            Jaringan Distribusi Aktif
          </span>
          <span className="text-[10px] sm:text-[11px] font-mono text-neutral-300 shrink-0">
            Kota Bandung
          </span>
        </div>
      </div>
    )
  }

  if (media.type === "video") {
    return (
      <video
        src={media.src}
        autoPlay
        loop
        muted
        playsInline
        aria-hidden="true"
        className="aspect-4/5 h-auto w-full rounded-md border border-border/80 object-cover shadow-none"
      />
    )
  }

  return null
}

export function FeatureSection({ section: initialSection }: FeatureSectionProps) {
  const [section, setSection] = React.useState<FeatureSectionContent>(initialSection)

  // Sinkronisasi dinamis dengan backend & dashboard (/broadcast)
  React.useEffect(() => {
    function applyFromData(featuresList?: FeatureSectionContent[]) {
      if (!Array.isArray(featuresList)) return
      const found = featuresList.find((f) => f.id === initialSection.id)
      if (found) setSection(found)
    }

    try {
      const cached = localStorage.getItem("elysia_landing_cms")
      if (cached) {
        const parsed = JSON.parse(cached)
        applyFromData(parsed?.features)
      }
    } catch (error) {
      console.warn("[LANDING_FEATURES_CACHE_READ]", error)
    }

    fetch("/api/broadcast/landing-sections")
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data?.features) {
          applyFromData(json.data.features)
        }
      })
      .catch((error) => console.warn("[LANDING_FEATURES_FETCH]", error))

    function handleCmsUpdate() {
      try {
        const cached = localStorage.getItem("elysia_landing_cms")
        if (cached) {
          const parsed = JSON.parse(cached)
          applyFromData(parsed?.features)
        }
      } catch (error) {
        console.warn("[LANDING_FEATURES_CACHE_SYNC]", error)
      }
    }

    window.addEventListener("storage", handleCmsUpdate)
    window.addEventListener("elysia:landing-cms-updated", handleCmsUpdate)
    return () => {
      window.removeEventListener("storage", handleCmsUpdate)
      window.removeEventListener("elysia:landing-cms-updated", handleCmsUpdate)
    }
  }, [initialSection.id])

  const { id, title, description, highlights, stats, media, mediaPosition, cta } = section
  const titleId = `${id}-title`

  return (
    <section
      aria-labelledby={titleId}
      className="section-white relative bg-transparent py-4 sm:py-10 lg:py-14 text-foreground"
    >
      <Container className="max-w-360 px-4 lg:px-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className={cn(
            "flex flex-col gap-4 sm:gap-8 rounded-2xl lg:rounded-xl border border-border/80 bg-card p-4 sm:p-7 lg:p-10 shadow-2xs lg:shadow-none transition-all hover:border-foreground/20 hover:shadow-xs md:items-center lg:gap-12",
            mediaPosition === "right" ? "md:flex-row-reverse" : "md:flex-row"
          )}
        >
          {/* Kolom Media */}
          <div className="w-full md:w-5/12 lg:w-5/12 shrink-0 overflow-hidden rounded-xl lg:rounded-lg">
            <SwipeRevealMedia>
              <FeatureMediaView media={media} imageOverride={section.imageOverride} />
            </SwipeRevealMedia>
          </div>

          {/* Kolom Konten Interaktif */}
          <div className="flex flex-1 min-w-0 flex-col justify-center space-y-3.5 sm:space-y-5">
            <div className="space-y-1.5 sm:space-y-3">
              <h2
                id={titleId}
                className="text-lg sm:text-2xl lg:text-[2rem] font-bold tracking-tight text-foreground leading-snug sm:leading-tight"
              >
                {title}
              </h2>

              <p className="text-[13px] sm:text-sm md:text-base text-muted-foreground leading-relaxed font-normal">
                {description}
              </p>
            </div>

            {/* Daftar Poin Keunggulan */}
            {highlights && highlights.length > 0 && (
              <ul className="space-y-1.5 sm:space-y-2 pt-0.5">
                {highlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-foreground/90 font-normal">
                    <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      <Check className="size-2.5 stroke-[2.5]" />
                    </span>
                    <span className="leading-snug">{item}</span>
                  </li>
                ))}
              </ul>
            )}

            {/* Baris Statistik — Adaptif: Baris Lega di Layar Sempit (< 420px), 3 Kolom di Layar Lebar */}
            {stats && stats.length > 0 && (
              <div className="grid grid-cols-1 min-[420px]:grid-cols-3 divide-y min-[420px]:divide-y-0 min-[420px]:divide-x divide-border/80 rounded-xl lg:rounded-lg border border-border/80 bg-muted/30 overflow-hidden">
                {stats.map((st, idx) => (
                  <div
                    key={idx}
                    className="flex min-[420px]:block items-center justify-between gap-2 px-3 py-2 sm:px-3.5 sm:py-3 min-w-0"
                  >
                    <p className="min-[420px]:order-2 text-xs min-[420px]:text-[10.5px] sm:text-[11px] text-muted-foreground min-[420px]:mt-0.5 leading-snug">
                      {st.label}
                    </p>
                    <p className="min-[420px]:order-1 font-mono text-xs sm:text-sm md:text-base font-bold text-foreground">
                      {st.value}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {cta ? (
              <div className="pt-1 sm:pt-2">
                <PillButton asChild className="w-full sm:w-auto text-center justify-center">
                  <Link href={cta.href}>
                    {cta.label}
                  </Link>
                </PillButton>
              </div>
            ) : null}
          </div>
        </motion.div>
      </Container>
    </section>
  )
}
