"use client"

import { cn } from "@/lib/utils"

/**
 * Visualisasi Odometer Meter Air Analog Fisik yang tersinkron langsung (live)
 * dengan angka yang diketik warga.
 * - 5 slot kiri (Hitam · Satuan m³) menyala sesuai digit yang diketik.
 * - 2 slot kanan (Merah · Satuan Liter/Desimal) dikunci redup sebagai pengingat visual
 *   agar warga tidak ikut mengetik angka merah.
 */
export function OdometerMeterDigital({
  nilaiStand,
  className,
}: {
  nilaiStand: string
  className?: string
}) {
  const bersih = nilaiStand.replace(/\D/g, "").slice(0, 6)
  const jumlahSlot = Math.max(5, bersih.length)
  const terformat = bersih.padStart(jumlahSlot, "0")
  const indeksMulaiAktif = jumlahSlot - bersih.length

  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative overflow-hidden rounded-2xl border border-zinc-800/90 bg-linear-to-b from-zinc-900 via-zinc-950 to-black p-3.5 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_8px_20px_-8px_rgba(0,0,0,0.45)]",
        className
      )}
    >
      {/* Subtle Top Glass Specular Sheen */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-sky-400/40 to-transparent" />

      {/* Header Label Bezel */}
      <div className="flex items-center justify-between gap-2 pb-2.5 text-[10px] font-semibold tracking-wider uppercase">
        <span className="inline-flex items-center gap-1.5 font-mono text-emerald-400">
          <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
          <span>Angka Hitam (m³) · Dilaporkan</span>
        </span>
        <span className="font-mono text-red-400/85">Merah · Abaikan</span>
      </div>

      {/* Mechanical Drum Roll Chambers */}
      <div className="flex items-center justify-center gap-1 sm:gap-1.5">
        {terformat.split("").map((digit, idx) => {
          const sudahDiketik = bersih.length > 0 && idx >= indeksMulaiAktif
          return (
            <div
              key={idx}
              className={cn(
                "relative flex h-10 w-8 items-center justify-center overflow-hidden rounded-lg border font-mono text-lg font-bold tabular-nums transition-all duration-150 sm:h-11 sm:w-9 sm:text-xl",
                sudahDiketik
                  ? "border-sky-400/45 bg-linear-to-b from-zinc-800 via-zinc-900 to-zinc-950 text-white shadow-[0_0_14px_-3px_rgba(56,189,248,0.35),inset_0_1px_0_rgba(255,255,255,0.15)]"
                  : "border-zinc-800 bg-linear-to-b from-zinc-900 via-zinc-950 to-zinc-900 text-zinc-600"
              )}
            >
              {/* Drum Curvature Top/Bottom Shadow */}
              <span className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-linear-to-b from-black/55 to-transparent" />
              <span className="pointer-events-none absolute inset-x-0 bottom-0 h-2 bg-linear-to-t from-black/55 to-transparent" />
              <span className="relative">{digit}</span>
            </div>
          )
        })}

        <span className="mx-0.5 self-end pb-1.5 font-mono text-lg font-bold text-zinc-500">
          ,
        </span>

        {/* 2 Locked Red Decimal Wheels */}
        {["0", "0"].map((d, idx) => (
          <div
            key={`red-${idx}`}
            className="relative flex h-10 w-7.5 items-center justify-center overflow-hidden rounded-lg border border-red-900/55 bg-linear-to-b from-red-950/90 via-red-950/60 to-red-950/90 font-mono text-base font-bold text-red-400/45 line-through decoration-red-400/60 sm:h-11 sm:w-8.5 sm:text-lg"
          >
            <span className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-linear-to-b from-black/50 to-transparent" />
            <span className="pointer-events-none absolute inset-x-0 bottom-0 h-2 bg-linear-to-t from-black/50 to-transparent" />
            <span>{d}</span>
          </div>
        ))}
      </div>

      {/* Live Readout Caption */}
      <div className="mt-2.5 flex items-center justify-between border-t border-white/6 pt-2 font-mono text-[10.5px] text-zinc-400">
        <span>Pratinjau dial meter</span>
        <span>
          Terbaca:{" "}
          <strong className="text-white">
            {bersih.length > 0
              ? `${Number(bersih).toLocaleString("id-ID")} m³`
              : "— m³"}
          </strong>
        </span>
      </div>
    </div>
  )
}
