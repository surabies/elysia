"use client"

import * as React from "react"

/**
 * InteractiveWaterBackdrop
 * Pencahayaan latar ultra-halus dan netral:
 * - Tidak ada bercak warna-warni di sepanjang halaman agar kanvas atas-ke-bawah 100% senada.
 * - Hanya memberikan pendaran optik sangat samar di puncak hero dan sorotan mikro mengikuti kursor di desktop.
 */
export function InteractiveWaterBackdrop() {
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const [mouseActive, setMouseActive] = React.useState(false)

  React.useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let rafId: number | null = null

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return
      if (rafId) cancelAnimationFrame(rafId)
      rafId = requestAnimationFrame(() => {
        const rect = container.getBoundingClientRect()
        const x = e.clientX - rect.left
        const y = e.clientY - rect.top
        container.style.setProperty("--mouse-x", `${x}px`)
        container.style.setProperty("--mouse-y", `${y}px`)
        setMouseActive(true)
      })
    }

    const handlePointerLeave = () => {
      setMouseActive(false)
    }

    window.addEventListener("pointermove", handlePointerMove, { passive: true })
    document.addEventListener("mouseleave", handlePointerLeave)

    return () => {
      if (rafId) cancelAnimationFrame(rafId)
      window.removeEventListener("pointermove", handlePointerMove)
      document.removeEventListener("mouseleave", handlePointerLeave)
    }
  }, [])

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      style={
        {
          "--mouse-x": "-1000px",
          "--mouse-y": "-1000px",
        } as React.CSSProperties
      }
    >
      {/* Sorotan optik tipis hanya di puncak kanvas, memudar penuh ke warna dasar murni */}
      <div
        className="absolute inset-x-0 top-0 h-112"
        style={{
          background:
            "radial-gradient(70% 60% at 50% 0%, rgba(0, 112, 243, 0.03) 0%, transparent 100%)",
        }}
      />

      {/* Pendaran kursor super lembut khusus desktop */}
      <div
        className={`pointer-events-none absolute inset-0 hidden transition-opacity duration-500 md:block ${
          mouseActive ? "opacity-100" : "opacity-0"
        }`}
        style={{
          background:
            "radial-gradient(420px circle at var(--mouse-x) var(--mouse-y), rgba(0, 112, 243, 0.025) 0%, transparent 70%)",
        }}
      />
    </div>
  )
}
