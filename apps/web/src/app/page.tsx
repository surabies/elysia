import {
  BenefitsSection,
  DokumentasiKegiatanSection,
  FeatureSection,
  HeroSection,
  PromoBannerSpotlight,
  SimulasiTarifSection,
  TicketingSection,
  TopEventsSection,
} from '@/components/home'
import { MobileHomeHub } from '@/components/home/MobileHomeHub'
import { ScrollProgressBar } from '@/components/shared/ScrollProgressBar'
import '@/styles/public.css'
import {
  benefitsContent,
  featureSections,
  heroContent,
  ticketingContent,
  topEventsContent,
} from '@/data/home'
export default function HomePage() {
  return (
    <>
      {/* 0. Top Scroll Progress Indicator */}
      <ScrollProgressBar />

      {/* Mobile (< md): Super-App Home Hub — layar pertama saat PWA dibuka */}
      <MobileHomeHub />

      {/* 1. Hero + Command Hub — khusus tablet & desktop (md+); di mobile digantikan Home Hub */}
      <div className="max-md:hidden">
        <HeroSection content={heroContent} />
      </div>

      {/* 2. Featured Promo / Iklan Spotlight Banner (Gebyar Sambungan Baru & Event PDAM) */}
      <PromoBannerSpotlight />

      {/* 3. Featured Services Ribbon Carousel — di mobile sudah terwakili grid Layanan Utama */}
      <div className="max-md:hidden">
        <TopEventsSection content={topEventsContent} />
      </div>

      {/* 4. Dokumentasi kegiatan operasional dari sumber siaran */}
      <DokumentasiKegiatanSection />

      {/* 5. Interactive Tariff & Consumption Simulator */}
      <SimulasiTarifSection />

      {/* 5. Key Benefits Grid */}
      <TicketingSection content={ticketingContent} />

      {/* 6. Mengapa Layanan Digital Tirtawening? */}
      <BenefitsSection content={benefitsContent} />

      {/* 7. Feature Deep-dives */}
      {featureSections.map((section) => (
        <FeatureSection key={section.id} section={section} />
      ))}
    </>
  )
}
