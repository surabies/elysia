"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import Link from "next/link"

import { AppStoreButtons } from "@/components/layout/AppStoreButtons"
import { FooterNavColumn } from "@/components/layout/FooterNavColumn"
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher"
import {
  InstagramIcon,
  LinkedinIcon,
  TiktokIcon,
} from "@/components/icons/SocialIcons"
import {
  footerNavGroups,
  legalLinks,
  siteConfig,
  socialLinks,
} from "@/config/site"
import type { SocialLink } from "@/types/site"

import { cn } from "@/lib/utils"

const socialIcons = {
  instagram: InstagramIcon,
  tiktok: TiktokIcon,
  linkedin: LinkedinIcon,
} satisfies Record<SocialLink["platform"], typeof InstagramIcon>

export function SiteFooter({ compactMobile = false }: { compactMobile?: boolean } = {}) {
  const { footerLogo } = siteConfig

  const [infoKontak, setInfoKontak] = useState({
    alamat: "Jl. Badaksinga No. 10, Kel. Lebak Siliwangi, Kec. Coblong, Kota Bandung 40132",
    callCenter: "(022) 2509030 / (022) 2509032",
    whatsapp: "0811-200-0020",
  })

  useEffect(() => {
    let aktif = true
    fetch("/api/public/pengaturan?key=profil_perusahaan")
      .then((res) => res.json())
      .then((json) => {
        if (aktif && json.success && json.data) {
          setInfoKontak((prev) => ({
            alamat: json.data.alamatPusat || prev.alamat,
            callCenter: json.data.callCenter || prev.callCenter,
            whatsapp: json.data.whatsapp || prev.whatsapp,
          }))
        }
      })
      .catch(() => {})
    return () => {
      aktif = false
    }
  }, [])

  return (
    <footer
      className={cn(
        "relative overflow-hidden border-t border-border/80 bg-linear-to-br from-sky-50 via-card to-emerald-50/80 dark:from-slate-900 dark:via-card dark:to-sky-950/70 text-foreground lg:pt-16 lg:pb-8",
        compactMobile ? "pt-7 pb-6" : "pt-12 pb-8"
      )}
    >
      {/* Soft Gradient Blur Orbs (selaras dengan Card Total Estimasi) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -right-24 size-96 rounded-full bg-sky-400/20 dark:bg-sky-500/18 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-24 size-96 rounded-full bg-emerald-400/18 dark:bg-emerald-500/14 blur-3xl"
      />

      {/* Footer utama (Selebar Navbar max-w-360 px-4 lg:px-12) */}
      <div className="relative z-10 mx-auto flex w-full max-w-360 flex-wrap px-4 pb-2 lg:px-12 lg:pb-8">
        <div className="mb-5 lg:mb-15 w-full lg:w-auto">
          <Link href="/" className="block max-w-[220px]">
            <div className="flex items-center gap-2.5 lg:gap-3">
              <div className="relative size-9 lg:size-12 shrink-0">
                <Image
                  src={footerLogo.src}
                  alt={footerLogo.alt}
                  fill
                  unoptimized
                  className="object-contain"
                />
              </div>
              <div>
                <p className="font-extrabold text-sm lg:text-heading-16 tracking-tight leading-tight text-foreground">
                  PERUMDA
                  <br />
                  TIRTAWENING
                </p>
                <p className="text-[10px] lg:text-label-11-mono font-mono text-muted-foreground uppercase tracking-wider">
                  Kota Bandung
                </p>
              </div>
            </div>
          </Link>
          <div className="mt-3 lg:mt-4 max-w-xs text-xs lg:text-copy-13 text-muted-foreground leading-relaxed">
            <p className="font-semibold text-foreground">Kantor Pusat:</p>
            <p>{infoKontak.alamat}</p>
            <p className="mt-1">Call Center: {infoKontak.callCenter}</p>
            <p>WhatsApp: {infoKontak.whatsapp}</p>
          </div>
        </div>

        <div className="flex w-full flex-col justify-end rounded-xl max-lg:border max-lg:border-border/60 max-lg:bg-card/60 max-lg:px-3.5 max-lg:py-1 lg:mb-11 lg:w-auto lg:flex-1 lg:flex-row lg:pb-7.5">
          {footerNavGroups.map((group) => (
            <FooterNavColumn key={group.title} group={group} />
          ))}
        </div>

        <AppStoreButtons
          className="hidden w-full lg:flex"
          buttonClassName="normal-case"
        />
      </div>

      {/* Footer sekunder (Selebar Navbar max-w-360 px-4 lg:px-12) */}
      <div className="relative z-10 mx-auto flex w-full max-w-360 flex-col border-t border-border/80 px-4 pt-5 lg:flex-row lg:flex-wrap lg:items-center lg:px-12 lg:pt-6">
        <LanguageSwitcher className="lg:mr-8" />

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 lg:mt-0 lg:flex-1 lg:flex-row lg:items-center lg:justify-end">
          {legalLinks.map((link) => (
            <div key={link.href} className="lg:mr-6">
              <Link href={link.href} className="text-xs lg:text-copy-13 text-muted-foreground hover:text-foreground transition-colors">
                {link.label}
              </Link>
            </div>
          ))}
          <div className="flex gap-2.5 ml-auto lg:ml-0">
            {socialLinks.map((social) => {
              const Icon = socialIcons[social.platform]
              return (
                <a
                  key={social.platform}
                  href={social.href}
                  title={social.label}
                  aria-label={social.label}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-foreground/70 hover:text-foreground transition-colors"
                >
                  <Icon className="block size-5 lg:size-6" />
                </a>
              )
            })}
          </div>
        </div>

        <AppStoreButtons
          className={cn("my-5 lg:hidden", compactMobile && "hidden")}
          buttonClassName="uppercase"
        />

        <span className="mt-4 mb-1 block text-xs lg:text-copy-13 lg:order-first lg:m-0 font-medium text-foreground">
          {siteConfig.copyright}
        </span>
        <span className="block w-full text-[11px] lg:text-copy-12 text-muted-foreground lg:mt-7">
          {siteConfig.trademark}
        </span>
      </div>
    </footer>
  )
}
