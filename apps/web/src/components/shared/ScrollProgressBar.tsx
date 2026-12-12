'use client'

import { motion, useScroll, useSpring } from 'motion/react'

export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 32,
    restDelta: 0.001,
  })

  return (
    <motion.div
      style={{ scaleX }}
      className="pointer-events-none fixed inset-x-0 top-0 z-60 h-[2px] origin-left bg-linear-to-r from-[#0070f3]/75 via-[#0070f3] to-sky-400 transition-opacity duration-150 [[data-navigating=true]_&]:opacity-0"
      aria-hidden="true"
    />
  )
}
