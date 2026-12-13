'use client'

import * as React from 'react'
import { motion } from 'motion/react'
import { Receipt, Camera, MapPin } from 'lucide-react'
import { Container } from '@/components/shared/Container'
import {
  OrganicCard,
  OrganicCardBand,
  OrganicCardBody,
  OrganicCardDescription,
  OrganicCardEyebrow,
  OrganicCardFooter,
  OrganicCardFooterIcon,
  OrganicCardFooterLabel,
  OrganicCardImage,
  OrganicCardTitle,
} from '@/components/ui/organic-card'
import { cn } from '@/lib/utils'
import type { TicketingContent } from '@/types/home'

interface TicketingSectionProps {
  content: TicketingContent
}

const DEFAULT_META = [
  {
    title: 'Cek Tagihan & Riwayat 12 Bulan',
    eyebrow: '01 · Layanan Keuangan',
    href: '/cek-tagihan',
    ctaLabel: 'Cek Tagihan Sekarang',
    icon: Receipt,
    hoverIconBg: 'group-hover/organic-card:bg-[#0070f3] group-hover/organic-card:text-white',
    hoverTitle: 'group-hover/organic-card:text-[#0070f3] dark:group-hover/organic-card:text-sky-400',
    hoverLabel: 'group-hover/organic-card:text-[#0070f3] dark:group-hover/organic-card:text-sky-400',
    image: '/images/layanan/tagihan.png',
  },
  {
    title: 'Lapor Stand Meter Mandiri',
    eyebrow: '02 · Pencatatan Mandiri',
    href: '/lapor-meter',
    ctaLabel: 'Kirim Foto Meter',
    icon: Camera,
    hoverIconBg: 'group-hover/organic-card:bg-[#0070f3] group-hover/organic-card:text-white',
    hoverTitle: 'group-hover/organic-card:text-[#0070f3] dark:group-hover/organic-card:text-sky-400',
    hoverLabel: 'group-hover/organic-card:text-[#0070f3] dark:group-hover/organic-card:text-sky-400',
    image: '/images/layanan/lapor.png',
  },
  {
    title: 'Lapor & Lacak Pengaduan GIS',
    eyebrow: '03 · Bantuan & Darurat',
    href: '/pengaduan-air',
    ctaLabel: 'Buat Tiket Pengaduan',
    icon: MapPin,
    hoverIconBg: 'group-hover/organic-card:bg-[#0070f3] group-hover/organic-card:text-white',
    hoverTitle: 'group-hover/organic-card:text-[#0070f3] dark:group-hover/organic-card:text-sky-400',
    hoverLabel: 'group-hover/organic-card:text-[#0070f3] dark:group-hover/organic-card:text-sky-400',
    image: '/images/layanan/peta.png',
  },
] as const

export function TicketingSection({ content: initialContent }: TicketingSectionProps) {
  const [content, setContent] = React.useState<TicketingContent>(initialContent)
  const [activeMobileIdx, setActiveMobileIdx] = React.useState(0)
  const [isMobilePaused, setIsMobilePaused] = React.useState(false)
  const scrollContainerRef = React.useRef<HTMLDivElement>(null)

  const handleMobileScroll = () => {
    const el = scrollContainerRef.current
    if (!el) return
    const scrollLeft = el.scrollLeft
    const card = el.firstElementChild as HTMLElement | null
    const cardWidth = card ? card.offsetWidth : el.clientWidth
    const idx = Math.round(scrollLeft / (cardWidth + 16))
    setActiveMobileIdx(Math.max(0, Math.min(idx, content.items.length - 1)))
  }

  // Auto-cycle bergerak otomatis setiap 4 detik pada tampilan mobile (seperti iklan)
  React.useEffect(() => {
    if (isMobilePaused || content.items.length <= 1) return

    const timer = setInterval(() => {
      if (typeof window !== 'undefined' && window.innerWidth >= 768) return

      setActiveMobileIdx((prev) => {
        const nextIdx = (prev + 1) % content.items.length
        const el = scrollContainerRef.current
        if (el) {
          const card = el.firstElementChild as HTMLElement | null
          const cardWidth = card ? card.offsetWidth : el.clientWidth
          el.scrollTo({ left: nextIdx * (cardWidth + 16), behavior: 'smooth' })
        }
        return nextIdx
      })
    }, 4000)

    return () => clearInterval(timer)
  }, [isMobilePaused, content.items.length])

  // Sinkronisasi dinamis dengan backend & dashboard (/broadcast)
  React.useEffect(() => {
    fetch('/api/broadcast/landing-sections')
      .then((r) => r.json())
      .then((json) => {
        if (json.success && json.data?.ticketing) {
          setContent(json.data.ticketing)
          try {
            localStorage.setItem('elysia_landing_cms', JSON.stringify(json.data))
          } catch (error) {
            console.warn('[LANDING_TICKETING_CACHE_WRITE]', error)
          }
        }
      })
      .catch((error) => console.warn('[LANDING_TICKETING_FETCH]', error))

    function handleCmsUpdate() {
      try {
        const cached = localStorage.getItem('elysia_landing_cms')
        if (cached) {
          const parsed = JSON.parse(cached)
          if (parsed?.ticketing) setContent(parsed.ticketing)
        }
      } catch (error) {
        console.warn('[LANDING_TICKETING_CACHE_SYNC]', error)
      }
    }

    window.addEventListener('storage', handleCmsUpdate)
    window.addEventListener('elysia:landing-cms-updated', handleCmsUpdate)
    return () => {
      window.removeEventListener('storage', handleCmsUpdate)
      window.removeEventListener('elysia:landing-cms-updated', handleCmsUpdate)
    }
  }, [])

  return (
    <section
      id="layanan-mandiri"
      aria-labelledby="ticketing-title"
      className="section-white relative bg-transparent py-7 sm:py-14 md:py-18 text-foreground"
    >
      <Container className="max-w-360 px-4 lg:px-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-50px' }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="mb-5 md:mb-10"
        >
          <h2
            id="ticketing-title"
            className="text-xl sm:text-heading-28 md:text-heading-32 font-bold tracking-tight text-foreground"
          >
            {content.title}
          </h2>
          {content.subtitle && (
            <p className="mt-1.5 sm:mt-2 text-xs sm:text-copy-15 max-w-2xl text-muted-foreground leading-relaxed">
              {content.subtitle}
            </p>
          )}
        </motion.div>

        {/* Carousel OrganicCard Proporsional di Mobile, Grid 3 Kolom di Desktop */}
        <div
          ref={scrollContainerRef}
          onScroll={handleMobileScroll}
          onMouseEnter={() => setIsMobilePaused(true)}
          onMouseLeave={() => setIsMobilePaused(false)}
          onTouchStart={() => setIsMobilePaused(true)}
          onTouchEnd={() => setIsMobilePaused(false)}
          className="flex md:grid md:grid-cols-3 gap-4 md:gap-6 lg:gap-8 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar pb-2 md:pb-0"
        >
          {content.items.map((item, idx) => {
            const fallback = DEFAULT_META[idx % DEFAULT_META.length]
            const title = item.title || fallback.title
            const eyebrow = fallback.eyebrow
            const href = item.href || fallback.href
            const ctaLabel = item.ctaLabel || fallback.ctaLabel
            const imageSrc = item.image?.src || fallback.image
            const imageAlt = item.image?.alt || title

            return (
              <div
                key={`${title}-${idx}`}
                className="flex w-full min-w-full shrink-0 snap-center flex-col md:w-auto md:min-w-0 md:shrink"
              >
                <OrganicCard
                  href={href}
                  backgroundColor="var(--card)"
                  className="flex h-full w-full max-w-none flex-col justify-between drop-shadow-[0_0_0_1px_rgba(0,0,0,0.07)] transition-all duration-200 hover:drop-shadow-[0_0_0_1px_rgba(0,0,0,0.16)] dark:drop-shadow-[0_0_0_1px_rgba(255,255,255,0.09)] dark:hover:drop-shadow-[0_0_0_1px_rgba(255,255,255,0.2)]"
                >
                  <OrganicCardBody className="relative overflow-hidden bg-card p-4 sm:p-6">
                    <div className="relative z-10">
                      <div className="relative mb-4 overflow-hidden rounded-xl border border-border/60 bg-muted/40">
                        <OrganicCardImage
                          src={imageSrc}
                          alt={imageAlt}
                          width={670}
                          height={280}
                          className="mb-0 h-[172px] w-full object-cover transition-transform duration-500 group-hover/calloutCard:scale-103 sm:h-[216px]"
                        />
                      </div>

                      <OrganicCardEyebrow>
                        {eyebrow}
                      </OrganicCardEyebrow>

                      <OrganicCardTitle className={cn("line-clamp-2 text-base sm:text-xl", fallback.hoverTitle)}>
                        {title}
                      </OrganicCardTitle>

                      <OrganicCardDescription className="line-clamp-3 text-xs sm:text-[15px]">
                        {item.description}
                      </OrganicCardDescription>
                    </div>
                  </OrganicCardBody>

                  <OrganicCardBand />

                  <OrganicCardFooter className="px-4 sm:px-5">
                    <OrganicCardFooterLabel className={cn("text-xs sm:text-base", fallback.hoverLabel)}>
                      {ctaLabel}
                    </OrganicCardFooterLabel>
                    <OrganicCardFooterIcon className={fallback.hoverIconBg} />
                  </OrganicCardFooter>
                </OrganicCard>
              </div>
            )
          })}
        </div>

        {/* Indikator Titik Carousel Khusus Mobile */}
        {content.items.length > 1 && (
          <div className="flex md:hidden items-center justify-center gap-1.5 pt-3 pb-1">
            {content.items.map((_, dotIdx) => (
              <button
                key={dotIdx}
                type="button"
                onClick={() => {
                  const el = scrollContainerRef.current
                  if (!el) return
                  const card = el.firstElementChild as HTMLElement | null
                  const cardWidth = card ? card.offsetWidth : el.clientWidth
                  el.scrollTo({ left: dotIdx * (cardWidth + 16), behavior: 'smooth' })
                }}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300 cursor-pointer",
                  dotIdx === activeMobileIdx
                    ? "w-5 bg-foreground"
                    : "w-1.5 bg-foreground/20 hover:bg-foreground/40"
                )}
                aria-label={`Lihat layanan ${dotIdx + 1}`}
              />
            ))}
          </div>
        )}
      </Container>
    </section>
  )
}
