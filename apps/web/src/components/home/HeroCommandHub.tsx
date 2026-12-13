'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Search, ArrowRight, X } from 'lucide-react'
import { startNavigationProgress } from '@/components/layout/NavigationProgress'

export function HeroCommandHub() {
  const router = useRouter()
  const [inputVal, setInputVal] = React.useState('')
  const [tabTujuan, setTabTujuan] = React.useState<'tagihan' | 'lapor' | 'aduan'>('tagihan')

  const handleCari = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = inputVal.trim()
    if (!clean) return

    // Deteksi jika berupa kode tiket aduan (misal ADU-... atau BP...)
    let destination: string
    if (
      clean.toUpperCase().startsWith('ADU') ||
      clean.toUpperCase().startsWith('BP') ||
      clean.includes('-')
    ) {
      destination = `/pengaduan-air?tab=lacak&nomor=${encodeURIComponent(clean)}`
    } else if (tabTujuan === 'tagihan') {
      destination = `/cek-tagihan?nomor=${encodeURIComponent(clean)}`
    } else if (tabTujuan === 'lapor') {
      destination = `/lapor-meter?tab=lapor&nomor=${encodeURIComponent(clean)}`
    } else {
      destination = `/pengaduan-air?tab=lacak&nomor=${encodeURIComponent(clean)}`
    }

    startNavigationProgress(destination)
    router.push(destination)
  }

  return (
    <div className="w-full max-w-xl space-y-2.5">
      {/* Sub Tabs Pilihan Layanan — Proporsional di Mobile & Identik Desktop di sm+ */}
      <div className="flex items-center gap-1 p-1 bg-muted/60 rounded-xl sm:rounded-lg w-full sm:w-fit border border-border/80">
        <button
          type="button"
          onClick={() => setTabTujuan('tagihan')}
          className={`android-pressable flex-1 sm:flex-none px-2.5 sm:px-3 py-1.5 sm:py-1 rounded-lg sm:rounded-md text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            tabTujuan === 'tagihan'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Cek Tagihan
        </button>
        <button
          type="button"
          onClick={() => setTabTujuan('lapor')}
          className={`android-pressable flex-1 sm:flex-none px-2.5 sm:px-3 py-1.5 sm:py-1 rounded-lg sm:rounded-md text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            tabTujuan === 'lapor'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Lapor Meter
        </button>
        <button
          type="button"
          onClick={() => setTabTujuan('aduan')}
          className={`android-pressable flex-1 sm:flex-none px-2.5 sm:px-3 py-1.5 sm:py-1 rounded-lg sm:rounded-md text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            tabTujuan === 'aduan'
              ? 'bg-card text-foreground shadow-xs'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Lacak Aduan
        </button>
      </div>

      {/* Main Command Input Bar (Lega & Presisi di Mobile maupun Desktop) */}
      <form onSubmit={handleCari} className="relative w-full group">
        <div className="h-11 sm:h-12 flex items-center rounded-xl sm:rounded-lg bg-card border border-border/80 shadow-none transition-all focus-within:border-foreground/30 focus-within:ring-1 focus-within:ring-ring/20">
          <div className="pl-3.5 text-muted-foreground group-focus-within:text-foreground shrink-0 transition-colors">
            <Search className="size-4" />
          </div>

          <input
            type="text"
            inputMode={tabTujuan === 'aduan' ? 'text' : 'numeric'}
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder={
              tabTujuan === 'aduan'
                ? 'Nomor tiket aduan (cth: BP0126...)...'
                : '11 digit nomor langganan...'
            }
            className="w-full min-w-0 bg-transparent px-2.5 sm:px-3 text-base sm:text-sm font-medium text-foreground placeholder:text-xs sm:placeholder:text-sm placeholder:text-muted-foreground focus:outline-none"
          />

          {inputVal && (
            <button
              type="button"
              onClick={() => setInputVal('')}
              aria-label="Hapus teks"
              className="p-1 mr-1 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          )}

          {/* Submit Action Button */}
          <div className="pr-1.5 shrink-0">
            <button
              type="submit"
              disabled={!inputVal.trim()}
              className="android-pressable inline-flex items-center justify-center gap-1 sm:gap-1.5 h-8.5 sm:h-9 px-3 sm:px-3.5 rounded-lg bg-foreground text-background text-xs font-semibold shadow-xs hover:opacity-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <span className="hidden sm:inline">Cek Layanan</span>
              <span className="sm:hidden">Cek</span>
              <ArrowRight className="size-3.5" />
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}
