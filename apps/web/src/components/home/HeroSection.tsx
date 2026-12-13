'use client'

import * as React from 'react'
import { motion, useScroll, useTransform } from 'motion/react'

import { HlsVideo } from '@/components/shared/HlsVideo'
import { SwipeHeading } from '@/components/shared/SwipeHeading'
import { HeroCommandHub } from '@/components/home/HeroCommandHub'
import type { HeroContent } from '@/types/home'

interface HeroSectionProps {
  content: HeroContent
}

export function HeroSection({ content }: HeroSectionProps) {
  const sectionRef = React.useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  })

  // Subtle scroll parallax & scale effect on the video column
  const videoY = useTransform(scrollYProgress, [0, 1], [0, 36])
  const videoScale = useTransform(scrollYProgress, [0, 1], [1, 0.97])

  return (
    <section
      ref={sectionRef}
      className="section-white relative isolate w-full overflow-hidden bg-transparent text-foreground"
    >
      {/* ====================================================================
          HERO ARCHITECTURAL GRID & SUBTLE TOP DEPTH
          ==================================================================== */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,currentColor_1px,transparent_1px),linear-gradient(to_bottom,currentColor_1px,transparent_1px)] bg-[size:64px_64px] text-foreground/[0.035] dark:text-foreground/[0.045] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_15%,#000_10%,transparent_75%)] [-webkit-mask-image:radial-gradient(ellipse_60%_50%_at_50%_15%,#000_10%,transparent_75%)]"
        />
      </div>

      {/* Main Content Container */}
      <div className="mx-auto w-full max-w-360 px-4 lg:px-12 pt-3 md:pt-6 pb-7 md:pb-16 lg:pb-20">
        <div className="flex flex-col gap-4 md:grid md:grid-cols-2 md:grid-rows-[1fr] md:gap-x-12 items-center">
          {/* Kolom Teks & Fast Command Hub (Selaras dengan Desktop, Lega & Proporsional di Mobile) */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="w-full flex flex-col justify-center gap-3 sm:gap-4 md:gap-6 max-md:order-2 py-0.5 md:py-2"
          >
            <div className="w-full max-w-full">
              <SwipeHeading
                text={content.title}
                mobileText={"URUSAN AIR DALAM\nGENGGAMAN"}
              />
            </div>

            <p className="w-full max-w-xl text-[13px] sm:text-copy-15 md:text-copy-17 text-muted-foreground leading-relaxed font-normal">
              {content.description}
            </p>

            {/* Interactive Fast Command Hub */}
            <div className="w-full pt-0.5">
              <HeroCommandHub />
            </div>
          </motion.div>

          {/* Kolom Video: Rasio penuh 4:5, tetap responsif untuk layar mobile */}
          <motion.div
            style={{ y: videoY, scale: videoScale }}
            className="relative flex w-full justify-center max-md:order-1 md:justify-end"
          >
            <div className="relative aspect-4/5 w-full overflow-hidden rounded-2xl bg-neutral-950 shadow-[0_12px_36px_-12px_rgba(0,0,0,0.16)] ring-1 ring-border/80 md:max-h-220 md:rounded-3xl">
              <HlsVideo
                src={content.videoSrc}
                className="h-full w-full object-cover"
              />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}
