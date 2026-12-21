"use client"

import * as React from "react"
import Image from "next/image"
import { motion } from "motion/react"

import { Container } from "@/components/shared/Container"
import { ImageFrame } from "@/components/shared/ImageFrame"
import { cn } from "@/lib/utils"
import type { BenefitsContent } from "@/types/home"

interface BenefitsSectionProps {
  content: BenefitsContent
}

const DEFAULT_DESCRIPTIONS = [
  "Setiap blok progresif pemakaian air (m³), beban tetap, dan pemeliharaan meter dirinci secara terbuka sesuai golongan tarif resmi.",
  "Setiap foto stand meter yang dikirim warga diperiksa secara berjenjang oleh verifikator sebelum disahkan menjadi dasar tagihan.",
  "Koordinat GPS laporan Anda diteruskan langsung ke regu teknisi terdekat lengkap dengan estimasi SLA dan bukti foto penyelesaian.",
]

const DEFAULT_METRICS = ["100% Transparan", "Verifikasi 3 Lapis", "Siaga < 6 Jam"]

export function BenefitsSection({ content: initialContent }: BenefitsSectionProps) {
  const [content, setContent] = React.useState<BenefitsContent>(initialContent)
  const [activeIndex, setActiveIndex] = React.useState(0)
  const [isPaused, setIsPaused] = React.useState(false)
  const touchStartXRef = React.useRef<number | null>(null)

  // Sinkronisasi dinamis dengan backend & dashboard (/broadcast)
  React.useEffect(() => {
    fetch("/api/broadcast/landing-sections")
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data?.benefits) {
          setContent(json.data.benefits)
        }
      })
      .catch((error) => console.warn("[LANDING_BENEFITS_FETCH]", error))

    function handleCmsUpdate() {
      try {
        const cached = localStorage.getItem("elysia_landing_cms")
        if (cached) {
          const parsed = JSON.parse(cached)
          if (parsed?.benefits) setContent(parsed.benefits)
        }
      } catch (error) {
        console.warn("[LANDING_BENEFITS_CACHE_SYNC]", error)
      }
    }

    window.addEventListener("storage", handleCmsUpdate)
    window.addEventListener("elysia:landing-cms-updated", handleCmsUpdate)
    return () => {
      window.removeEventListener("storage", handleCmsUpdate)
      window.removeEventListener("elysia:landing-cms-updated", handleCmsUpdate)
    }
  }, [])

  // Auto-cycle bergerak otomatis setiap 4 detik seperti iklan jika tidak sedang di-hover/di-touch
  React.useEffect(() => {
    if (isPaused || content.items.length <= 1) return
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % content.items.length)
    }, 4000)
    return () => clearInterval(timer)
  }, [isPaused, content.items.length])

  return (
    <section
      aria-labelledby="benefits-title"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="section-white relative bg-transparent py-7 sm:py-14 md:py-18 text-foreground"
    >
      <Container className="max-w-360 px-4 lg:px-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-50px" }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        >
          {/* Header Seksi */}
          <div className="mb-5 sm:mb-8 md:mb-10">
            <h2
              id="benefits-title"
              className="text-xl sm:text-3xl lg:text-[2rem] font-bold tracking-tight text-foreground leading-tight"
            >
              {content.title}
            </h2>
            {content.subtitle && (
              <p className="mt-1.5 sm:mt-2 text-xs sm:text-base max-w-2xl text-muted-foreground leading-relaxed font-normal">
                {content.subtitle}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:gap-8 lg:grid-cols-12 lg:items-center">
            {/* Visual Showcase Interaktif (Proporsional 4:3 di Mobile, 4:5 di Desktop) */}
            <div className="lg:col-span-5">
              <div
                onTouchStart={(e) => {
                  setIsPaused(true)
                  touchStartXRef.current = e.touches[0].clientX
                }}
                onTouchEnd={(e) => {
                  setIsPaused(false)
                  if (touchStartXRef.current === null) return
                  const diff = touchStartXRef.current - e.changedTouches[0].clientX
                  if (Math.abs(diff) > 40) {
                    if (diff > 0) {
                      setActiveIndex((prev) => (prev + 1) % content.items.length)
                    } else {
                      setActiveIndex((prev) => (prev > 0 ? prev - 1 : content.items.length - 1))
                    }
                  }
                  touchStartXRef.current = null
                }}
                className="relative overflow-hidden rounded-2xl lg:rounded-lg border border-border/80 bg-card p-2 shadow-none select-none"
              >
                <div className="relative grid aspect-4/3 sm:aspect-4/5 overflow-hidden rounded-xl lg:rounded-md bg-neutral-950">
                  {content.items.map((item, index) => (
                    <div
                      key={`${item.title}-${index}`}
                      className={cn(
                        "col-start-1 row-start-1 h-full w-full transition-all duration-700 ease-out",
                        index === activeIndex
                          ? "opacity-100 scale-100 z-10"
                          : "opacity-0 scale-103 pointer-events-none z-0"
                      )}
                    >
                      <ImageFrame
                        image={item.imageOverride ?? item.image}
                        sizes="(min-width: 1280px) 480px, 100vw"
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 via-black/45 to-transparent p-4 text-white sm:p-5">
                        <span className="font-mono text-[10.5px] font-medium tracking-wider text-white/75 uppercase sm:text-[11px]">
                          {item.metric || DEFAULT_METRICS[index % DEFAULT_METRICS.length]}
                        </span>
                        <p className="mt-1 line-clamp-2 text-sm leading-snug font-semibold text-white/95 sm:text-lg">
                          {item.title}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Kolom Kanan: Interactive Feature Selector Cards (Tampil Seragam & Rapi di Mobile maupun Desktop) */}
            <div className="flex lg:col-span-7 flex-col gap-2.5 sm:gap-3">
              {content.items.map((item, index) => {
                const isActive = index === activeIndex
                const desc =
                  item.description || DEFAULT_DESCRIPTIONS[index % DEFAULT_DESCRIPTIONS.length]
                const metric =
                  item.metric || DEFAULT_METRICS[index % DEFAULT_METRICS.length]

                return (
                  <button
                    key={`${item.title}-${index}`}
                    type="button"
                    onClick={() => setActiveIndex(index)}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={cn(
                      "android-pressable group relative w-full cursor-pointer overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200 outline-none sm:p-5 lg:rounded-xl",
                      isActive
                        ? "border-foreground/25 bg-card shadow-xs"
                        : "border-border/75 bg-card/55 hover:border-foreground/15 hover:bg-card"
                    )}
                  >
                    <div className="relative z-10 flex items-start gap-3 sm:gap-4">
                      <div
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-xl border transition-colors sm:size-10 lg:rounded-lg",
                          isActive
                            ? "border-foreground/20 bg-muted/60"
                            : "border-border/75 bg-background"
                        )}
                      >
                        <Image
                          src={item.icon.src}
                          alt={item.icon.alt}
                          width={24}
                          height={24}
                          unoptimized
                          className="size-4.5 sm:size-5 dark:invert"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[10.5px] font-medium tracking-wider text-muted-foreground uppercase sm:text-[11px]">
                            0{index + 1}
                          </span>
                          <span
                            className={cn(
                              "font-mono text-[10.5px] transition-colors sm:text-[11px]",
                              isActive
                                ? "font-semibold text-foreground"
                                : "font-medium text-muted-foreground"
                            )}
                          >
                            {metric}
                          </span>
                        </div>

                        <h3 className="text-sm leading-snug font-bold tracking-tight text-foreground sm:text-lg">
                          {item.title}
                        </h3>

                        <p
                          className={cn(
                            "mt-1 text-xs leading-relaxed font-normal text-muted-foreground sm:text-sm",
                            isActive ? "line-clamp-3 sm:line-clamp-2" : "hidden sm:line-clamp-2"
                          )}
                        >
                          {desc}
                        </p>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </motion.div>
      </Container>
    </section>
  )
}
