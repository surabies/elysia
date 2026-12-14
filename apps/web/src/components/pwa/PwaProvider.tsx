'use client'

import * as React from 'react'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  PlusSquare,
  Share2,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { useIsMobile } from '@/hooks/use-mobile'
import { cn } from '@/lib/utils'

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed'
    platform: string
  }>
  prompt(): Promise<void>
}

interface PwaContextValue {
  isInstallable: boolean
  isInstalled: boolean
  isInstalling: boolean
  isIos: boolean
  promptInstall: () => Promise<void>
}

const PwaContext = React.createContext<PwaContextValue>({
  isInstallable: false,
  isInstalled: false,
  isInstalling: false,
  isIos: false,
  promptInstall: async () => {},
})

export function usePwa() {
  return React.useContext(PwaContext)
}

const RUTE_PUBLIK_PWA = [
  '/cek-tagihan',
  '/lapor-meter',
  '/pengaduan-air',
  '/info-gangguan',
  '/tarif-air',
  '/cara-pembayaran',
  '/pasang-baru',
  '/faq',
  '/profil',
  '/berita',
  '/kontak',
]

const RUTE_DENGAN_BOTTOM_DOCK = RUTE_PUBLIK_PWA

function isRutePublikPwa(pathname: string): boolean {
  return (
    pathname === '/' ||
    RUTE_PUBLIK_PWA.some(
      (r) => pathname === r || pathname.startsWith(`${r}/`)
    )
  )
}

function isRuteDenganBottomDock(pathname: string): boolean {
  return (
    pathname === '/' ||
    RUTE_DENGAN_BOTTOM_DOCK.some(
      (r) => pathname === r || pathname.startsWith(`${r}/`)
    )
  )
}

function PanduanInstalasiKonten({
  isIos,
  isInAppBrowser,
  deferredPrompt,
  isInstalling,
  onInstall,
  onClose,
}: {
  isIos: boolean
  isInAppBrowser: boolean
  deferredPrompt: BeforeInstallPromptEvent | null
  isInstalling: boolean
  onInstall: () => void
  onClose: () => void
}) {
  return (
    <div className="space-y-4">
      {/* Peringatan In-App Browser (WhatsApp / Instagram / TikTok) */}
      {isInAppBrowser ? (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
          <ExternalLink className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <p className="leading-relaxed">
            Anda sedang membuka dari browser dalam aplikasi. Ketuk menu{' '}
            <strong>⋮</strong> di pojok kanan atas lalu pilih{' '}
            <strong>&quot;Buka di Chrome / Safari&quot;</strong> agar aplikasi
            dapat dipasang ke layar HP.
          </p>
        </div>
      ) : null}

      {/* Keunggulan Ringkas */}
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          { label: '1-Ketuk', sub: 'Tanpa ketik URL' },
          { label: 'Hemat Data', sub: 'Ringan & cepat' },
          { label: 'Layar Penuh', sub: 'Seperti app asli' },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-border/80 bg-muted/35 px-2 py-2.5 dark:border-white/8 dark:bg-zinc-900/60"
          >
            <p className="text-xs font-bold text-foreground">{item.label}</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">
              {item.sub}
            </p>
          </div>
        ))}
      </div>

      {/* Langkah Pemasangan iOS vs Android/Desktop */}
      {isIos ? (
        <div className="space-y-3 rounded-2xl border border-border/80 bg-muted/25 p-4 text-xs dark:border-white/8 dark:bg-zinc-900/45">
          <p className="font-bold text-foreground">
            Langkah Pasang di iPhone / iPad (Safari):
          </p>
          <ol className="space-y-2.5 text-muted-foreground">
            <li className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#0070f3] font-mono text-[10.5px] font-bold text-white">
                1
              </span>
              <span className="leading-relaxed">
                Ketuk ikon <strong className="text-foreground">Bagikan (Share)</strong>{' '}
                <Share2 className="mx-0.5 inline size-3.5 align-text-bottom text-[#0070f3] dark:text-sky-400" />{' '}
                di bilah bawah Safari.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#0070f3] font-mono text-[10.5px] font-bold text-white">
                2
              </span>
              <span className="leading-relaxed">
                Pilih menu{' '}
                <strong className="text-foreground">
                  &quot;Tambahkan ke Layar Utama&quot;
                </strong>{' '}
                (Add to Home Screen){' '}
                <PlusSquare className="mx-0.5 inline size-3.5 align-text-bottom text-[#0070f3] dark:text-sky-400" />.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#0070f3] font-mono text-[10.5px] font-bold text-white">
                3
              </span>
              <span className="leading-relaxed">
                Ketuk <strong className="text-foreground">&quot;Tambah&quot;</strong>{' '}
                di kanan atas. Ikon Tirtawening siap dipakai!
              </span>
            </li>
          </ol>
        </div>
      ) : deferredPrompt ? (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-500/25 bg-emerald-500/8 p-3.5 text-xs text-emerald-800 dark:text-emerald-300">
          <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <p className="leading-relaxed">
            Perangkat Anda mendukung pemasangan instan 1 ketuk tanpa lewat toko
            aplikasi.
          </p>
        </div>
      ) : (
        <div className="space-y-3 rounded-2xl border border-border/80 bg-muted/25 p-4 text-xs dark:border-white/8 dark:bg-zinc-900/45">
          <p className="font-bold text-foreground">
            Langkah Pasang di Android / Browser:
          </p>
          <ol className="space-y-2.5 text-muted-foreground">
            <li className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#0070f3] font-mono text-[10.5px] font-bold text-white">
                1
              </span>
              <span className="leading-relaxed">
                Buka halaman ini menggunakan{' '}
                <strong className="text-foreground">Google Chrome</strong> atau{' '}
                <strong className="text-foreground">Microsoft Edge</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-[#0070f3] font-mono text-[10.5px] font-bold text-white">
                2
              </span>
              <span className="leading-relaxed">
                Ketuk menu titik tiga (<strong className="text-foreground">⋮</strong>)
                lalu pilih{' '}
                <strong className="text-foreground">
                  &quot;Pasang Aplikasi&quot;
                </strong>{' '}
                atau{' '}
                <strong className="text-foreground">
                  &quot;Tambahkan ke Layar Utama&quot;
                </strong>.
              </span>
            </li>
          </ol>
        </div>
      )}

      {/* Tombol Aksi */}
      <div className="flex items-center gap-2 pt-1">
        {deferredPrompt ? (
          <>
            <Button
              variant="outline"
              onClick={onClose}
              className="android-pressable h-11 rounded-xl px-4 text-xs font-semibold"
            >
              Nanti
            </Button>
            <Button
              disabled={isInstalling}
              onClick={onInstall}
              className="android-pressable h-11 flex-1 gap-2 rounded-xl bg-[#0070f3] text-xs font-semibold text-white shadow-[0_6px_16px_-4px_rgba(0,112,243,0.45)] hover:bg-[#0060df]"
            >
              {isInstalling ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              <span>{isInstalling ? 'Memasang…' : 'Pasang Sekarang'}</span>
            </Button>
          </>
        ) : (
          <Button
            variant="outline"
            onClick={onClose}
            className="android-pressable h-11 w-full rounded-xl text-xs font-semibold"
          >
            Mengerti
          </Button>
        )}
      </div>
    </div>
  )
}

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '/'
  const isMobile = useIsMobile()

  const [deferredPrompt, setDeferredPrompt] =
    React.useState<BeforeInstallPromptEvent | null>(null)
  const [isInstalled, setIsInstalled] = React.useState(false)
  const [isInstalling, setIsInstalling] = React.useState(false)
  const [isIos, setIsIos] = React.useState(false)
  const [isInAppBrowser, setIsInAppBrowser] = React.useState(false)
  const [isModalOpen, setIsModalOpen] = React.useState(false)
  const [showBottomBanner, setShowBottomBanner] = React.useState(false)

  React.useEffect(() => {
    const isLocalhost =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1' ||
        window.location.hostname === '0.0.0.0')

    const isStandaloneMode =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true ||
      document.referrer.includes('android-app://')

    const ua = window.navigator.userAgent
    const isIosDevice = /iphone|ipad|ipod/i.test(ua)
    const inApp = /FBAN|FBAV|Instagram|Line|WhatsApp|TikTok/i.test(ua)

    const frameId = window.requestAnimationFrame(() => {
      setIsInstalled(isStandaloneMode)
      setIsIos(isIosDevice)
      setIsInAppBrowser(inApp)
    })

    // Di localhost / development: matikan Service Worker agar hot-reload bersih
    if (process.env.NODE_ENV !== 'production' || isLocalhost) {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          for (const reg of registrations) {
            void reg.unregister()
          }
        })
      }
      if ('caches' in window) {
        caches.keys().then((keys) => {
          for (const key of keys) {
            void caches.delete(key)
          }
        })
      }
      return () => {
        window.cancelAnimationFrame(frameId)
      }
    }

    // Produksi: registrasi Service Worker + pantau rilis versi baru
    const registerSw = () => {
      if (!('serviceWorker' in navigator)) return
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((registration) => {
          registration.addEventListener('updatefound', () => {
            const installingWorker = registration.installing
            if (!installingWorker || !navigator.serviceWorker.controller) return
            installingWorker.addEventListener('statechange', () => {
              if (installingWorker.state === 'installed') {
                toast.message('Pembaruan aplikasi Tirtawening tersedia', {
                  description: 'Muat ulang untuk memakai tampilan terbaru.',
                  action: {
                    label: 'Muat Ulang',
                    onClick: () => window.location.reload(),
                  },
                })
              }
            })
          })
        })
        .catch((error) => {
          console.warn('[PWA] Gagal meregistrasi Service Worker:', error)
        })
    }

    if (document.readyState === 'complete') {
      registerSw()
    } else {
      window.addEventListener('load', registerSw, { once: true })
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault()
      const promptEvent = e as BeforeInstallPromptEvent
      setDeferredPrompt(promptEvent)

      let bannerDismissed = false
      try {
        bannerDismissed =
          sessionStorage.getItem('pwa_banner_dismissed') === 'true'
      } catch {
        // Abaikan
      }

      if (!isStandaloneMode && !bannerDismissed && window.innerWidth < 768) {
        setShowBottomBanner(true)
      }
    }

    const handleAppInstalled = () => {
      setDeferredPrompt(null)
      setIsInstalling(false)
      setIsInstalled(true)
      setShowBottomBanner(false)
      setIsModalOpen(false)
      toast.success('Aplikasi Tirtawening berhasil dipasang', {
        description:
          'Buka langsung dari ikon Tirtawening di layar utama HP Anda.',
      })
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    window.addEventListener('appinstalled', handleAppInstalled)

    return () => {
      window.cancelAnimationFrame(frameId)
      window.removeEventListener('load', registerSw)
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt
      )
      window.removeEventListener('appinstalled', handleAppInstalled)
    }
  }, [])

  const promptInstall = React.useCallback(async () => {
    if (isInstalling) return

    if (isInstalled) {
      toast.info('Aplikasi Tirtawening sudah terpasang di perangkat Anda.')
      return
    }

    if (deferredPrompt) {
      setIsInstalling(true)
      try {
        await deferredPrompt.prompt()
        const choice = await deferredPrompt.userChoice

        if (choice.outcome === 'accepted') {
          setDeferredPrompt(null)
          setShowBottomBanner(false)
          setIsModalOpen(false)
          toast.info('Menyiapkan aplikasi Tirtawening…', {
            description:
              'Ikon aplikasi sedang ditambahkan ke layar HP Anda.',
          })
          window.setTimeout(() => {
            setIsInstalling(false)
          }, 12000)
        } else {
          setIsInstalling(false)
        }
      } catch (err) {
        console.warn('[PWA] Error saat memicu install prompt:', err)
        setIsInstalling(false)
        setDeferredPrompt(null)
        setIsModalOpen(true)
      }
      return
    }

    setIsModalOpen(true)
  }, [deferredPrompt, isInstalled, isInstalling])

  const dismissBanner = () => {
    setShowBottomBanner(false)
    try {
      sessionStorage.setItem('pwa_banner_dismissed', 'true')
    } catch {
      // Abaikan
    }
  }

  const isInstallable = !isInstalled && (!!deferredPrompt || isIos)
  const tampilBannerPublik =
    showBottomBanner && !isInstalled && isRutePublikPwa(pathname)
  const diAtasBottomDock = isRuteDenganBottomDock(pathname)

  const headerIcon = (
    <div className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/80 bg-white p-1.5 shadow-2xs">
      <Image
        src="/icons/icon-192.png"
        alt="Tirtawening App"
        width={38}
        height={38}
        className="object-contain"
      />
    </div>
  )

  return (
    <PwaContext.Provider
      value={{
        isInstallable,
        isInstalled,
        isInstalling,
        isIos,
        promptInstall,
      }}
    >
      {children}

      {/* FLOATING INSTALL CAPSULE DI MOBILE (< md) — Diposisikan Presisi di Atas Bottom Dock */}
      {tampilBannerPublik ? (
        <div
          className={cn(
            'pointer-events-none fixed inset-x-3.5 z-40 flex justify-center animate-in fade-in slide-in-from-bottom-3 duration-300 md:hidden',
            diAtasBottomDock
              ? 'bottom-[calc(4.9rem+env(safe-area-inset-bottom))]'
              : 'bottom-[max(0.85rem,env(safe-area-inset-bottom))]'
          )}
        >
          <div className="pointer-events-auto flex w-full max-w-[392px] items-center justify-between gap-2.5 rounded-[22px] border border-black/[0.08] bg-white/92 p-2.5 shadow-[0_12px_30px_-6px_rgba(15,23,42,0.18)] backdrop-blur-2xl dark:border-white/[0.12] dark:bg-[#14161b]/94 dark:shadow-[0_16px_36px_-6px_rgba(0,0,0,0.8)]">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative flex size-9.5 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/75 bg-white p-1 shadow-2xs">
                <Image
                  src="/icons/icon-192.png"
                  alt="Tirtawening App"
                  width={32}
                  height={32}
                  className="object-contain"
                />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold tracking-tight text-foreground">
                  Pasang App Tirtawening
                </p>
                <p className="truncate text-[10.5px] text-muted-foreground">
                  Akses 1 ketuk langsung dari layar HP
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                disabled={isInstalling}
                onClick={promptInstall}
                className="android-pressable inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl bg-[#0070f3] px-3 text-[11px] font-semibold text-white shadow-xs transition-colors hover:bg-[#0060df] disabled:opacity-50"
              >
                {isInstalling ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Download className="size-3.5" />
                )}
                <span>{isInstalling ? 'Proses' : 'Pasang'}</span>
              </button>
              <button
                type="button"
                onClick={dismissBanner}
                aria-label="Tutup banner instalasi"
                className="android-pressable flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* PANDUAN INSTALASI: Native Bottom Sheet di Mobile (< md), Clean Dialog di Desktop (md+) */}
      {isMobile ? (
        <Drawer open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DrawerContent className="max-h-[88dvh] rounded-t-[28px] border-t border-border/80 bg-background/98 text-foreground shadow-2xl backdrop-blur-xl">
            <div className="mx-auto flex w-full max-w-lg flex-col overflow-hidden">
              <DrawerHeader className="flex flex-row items-center justify-between gap-3 border-b border-border/70 px-4 pt-3 pb-3.5 text-left">
                <div className="flex min-w-0 items-center gap-3">
                  {headerIcon}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <DrawerTitle className="truncate text-sm font-bold tracking-tight text-foreground">
                        Pasang Tirtawening
                      </DrawerTitle>
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[#0070f3]/25 bg-[#0070f3]/10 px-1.5 py-0.2 text-[9.5px] font-semibold text-[#0070f3] dark:text-sky-300">
                        <Sparkles className="size-2.5" />
                        <span>PWA</span>
                      </span>
                    </div>
                    <DrawerDescription className="truncate text-[11px] text-muted-foreground">
                      Aplikasi Web Resmi PERUMDA Tirtawening
                    </DrawerDescription>
                  </div>
                </div>
                <DrawerClose asChild>
                  <button
                    type="button"
                    aria-label="Tutup panduan instalasi"
                    className="android-pressable flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border/80 bg-muted/65 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-4" />
                  </button>
                </DrawerClose>
              </DrawerHeader>

              <div className="overflow-y-auto px-4 py-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
                <PanduanInstalasiKonten
                  isIos={isIos}
                  isInAppBrowser={isInAppBrowser}
                  deferredPrompt={deferredPrompt}
                  isInstalling={isInstalling}
                  onInstall={promptInstall}
                  onClose={() => setIsModalOpen(false)}
                />
              </div>
            </div>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogContent className="rounded-3xl p-6 sm:max-w-md">
            <DialogHeader>
              <div className="mb-1 flex items-center gap-3">
                {headerIcon}
                <div>
                  <DialogTitle className="flex items-center gap-1.5 text-base font-bold">
                    <span>Pasang Aplikasi Tirtawening</span>
                  </DialogTitle>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Smartphone className="size-3.5" />
                    <span>Akses Cepat &amp; Ringan di Perangkat Anda</span>
                  </p>
                </div>
              </div>
              <DialogDescription className="pt-1 text-left text-xs leading-relaxed text-muted-foreground">
                Nikmati layanan cek tagihan, lapor meter, dan pengaduan air
                langsung dari ikon aplikasi tanpa perlu mengetik alamat web.
              </DialogDescription>
            </DialogHeader>

            <PanduanInstalasiKonten
              isIos={isIos}
              isInAppBrowser={isInAppBrowser}
              deferredPrompt={deferredPrompt}
              isInstalling={isInstalling}
              onInstall={promptInstall}
              onClose={() => setIsModalOpen(false)}
            />
          </DialogContent>
        </Dialog>
      )}
    </PwaContext.Provider>
  )
}
