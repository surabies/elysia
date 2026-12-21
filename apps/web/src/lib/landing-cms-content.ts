import {
  benefitsContent,
  featureSections,
  ticketingContent,
} from "@/data/home"
import type {
  BenefitItem,
  BenefitsContent,
  FeatureMedia,
  FeatureSectionContent,
  ImageAsset,
  LandingImageOverrides,
  LandingSectionsCMS,
  TicketingContent,
} from "@/types/home"

export const DEFAULT_LANDING_CMS: LandingSectionsCMS = {
  ticketing: ticketingContent,
  benefits: benefitsContent,
  features: featureSections,
}

export class InvalidLandingImageOverridesError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "InvalidLandingImageOverridesError"
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function imageAsset(value: unknown): ImageAsset | undefined {
  if (!isRecord(value) || typeof value.src !== "string" || !value.src.trim()) {
    return undefined
  }

  const alt = typeof value.alt === "string" ? value.alt : ""
  return {
    src: value.src,
    alt,
    ...(typeof value.publicId === "string" ? { publicId: value.publicId } : {}),
  }
}

function featureMedia(value: unknown): FeatureMedia | undefined {
  if (!isRecord(value)) return undefined

  if (
    value.type === "image" &&
    typeof value.src === "string" &&
    typeof value.alt === "string" &&
    typeof value.width === "number" &&
    typeof value.height === "number"
  ) {
    return {
      type: "image",
      src: value.src,
      alt: value.alt,
      width: value.width,
      height: value.height,
    }
  }

  if (value.type === "video" && typeof value.src === "string") {
    return { type: "video", src: value.src }
  }

  if (
    value.type === "mockup" &&
    (value.name === "lapor-meter" || value.name === "pengaduan")
  ) {
    return { type: "mockup", name: value.name }
  }

  return undefined
}

function mergeTicketingContent(value: unknown): TicketingContent {
  const saved = isRecord(value) ? value : {}
  const savedItems = Array.isArray(saved.items) ? saved.items : []
  const defaultItems = DEFAULT_LANDING_CMS.ticketing.items
  const itemCount = Math.max(savedItems.length, defaultItems.length)

  return {
    title:
      typeof saved.title === "string"
        ? saved.title
        : DEFAULT_LANDING_CMS.ticketing.title,
    subtitle:
      typeof saved.subtitle === "string"
        ? saved.subtitle
        : DEFAULT_LANDING_CMS.ticketing.subtitle,
    items: Array.from({ length: itemCount }, (_, index) => {
      const defaultItem = defaultItems[index]
      const item = isRecord(savedItems[index]) ? savedItems[index] : {}
      return {
        ...(defaultItem ?? {}),
        ...(typeof item.title === "string" ? { title: item.title } : {}),
        ...(typeof item.badge === "string" ? { badge: item.badge } : {}),
        description:
          typeof item.description === "string"
            ? item.description
            : defaultItem?.description ?? "",
        ...(typeof item.href === "string" ? { href: item.href } : {}),
        ...(typeof item.ctaLabel === "string"
          ? { ctaLabel: item.ctaLabel }
          : {}),
        image: imageAsset(item.image) ?? defaultItem?.image,
      }
    }),
  }
}

function mergeBenefitItem(defaultItem: BenefitItem, savedValue: unknown): BenefitItem {
  const saved = isRecord(savedValue) ? savedValue : {}
  const icon = imageAsset(saved.icon)
  const image = imageAsset(saved.image)
  const imageOverride = imageAsset(saved.imageOverride)

  return {
    id: defaultItem.id,
    title: typeof saved.title === "string" ? saved.title : defaultItem.title,
    description:
      typeof saved.description === "string"
        ? saved.description
        : defaultItem.description,
    metric: typeof saved.metric === "string" ? saved.metric : defaultItem.metric,
    icon: icon ?? defaultItem.icon,
    image: image ?? defaultItem.image,
    ...(imageOverride ? { imageOverride } : {}),
  }
}

function mergeFeature(
  defaultSection: FeatureSectionContent,
  savedValue: unknown
): FeatureSectionContent {
  const saved = isRecord(savedValue) ? savedValue : {}
  const imageOverride = imageAsset(saved.imageOverride)
  const media = featureMedia(saved.media)
  const cta = isRecord(saved.cta) &&
    typeof saved.cta.label === "string" &&
    typeof saved.cta.href === "string"
    ? { label: saved.cta.label, href: saved.cta.href }
    : defaultSection.cta

  return {
    ...defaultSection,
    ...(typeof saved.badge === "string" ? { badge: saved.badge } : {}),
    title: typeof saved.title === "string" ? saved.title : defaultSection.title,
    description:
      typeof saved.description === "string"
        ? saved.description
        : defaultSection.description,
    highlights: Array.isArray(saved.highlights)
      ? saved.highlights.filter((item): item is string => typeof item === "string")
      : defaultSection.highlights,
    stats: Array.isArray(saved.stats)
      ? saved.stats.filter(
          (item): item is { label: string; value: string } =>
            isRecord(item) &&
            typeof item.label === "string" &&
            typeof item.value === "string"
        )
      : defaultSection.stats,
    media: media ?? defaultSection.media,
    mediaPosition:
      saved.mediaPosition === "left" || saved.mediaPosition === "right"
        ? saved.mediaPosition
        : defaultSection.mediaPosition,
    cta,
    ...(imageOverride ? { imageOverride } : {}),
  }
}

export function mergeLandingCMSContent(value: unknown): LandingSectionsCMS {
  const saved = isRecord(value) ? value : {}
  const savedBenefits = isRecord(saved.benefits) ? saved.benefits : {}
  const savedBenefitItems = Array.isArray(savedBenefits.items)
    ? savedBenefits.items
    : []
  const savedFeatures = Array.isArray(saved.features) ? saved.features : []

  const consumedBenefitIndexes = new Set<number>()
  const benefitItems = DEFAULT_LANDING_CMS.benefits.items.map(
    (defaultItem, index) => {
      let savedIndex = savedBenefitItems.findIndex(
        (item) => isRecord(item) && item.id === defaultItem.id
      )
      const savedItemAtDefaultIndex = savedBenefitItems[index]
      if (
        savedIndex < 0 &&
        isRecord(savedItemAtDefaultIndex) &&
        typeof savedItemAtDefaultIndex.id !== "string"
      ) {
        savedIndex = index
      }
      if (savedIndex >= 0) consumedBenefitIndexes.add(savedIndex)
      return mergeBenefitItem(
        defaultItem,
        savedIndex >= 0 ? savedBenefitItems[savedIndex] : undefined
      )
    }
  )
  const knownBenefitIds = new Set(benefitItems.map((item) => item.id))
  for (const [index, savedItem] of savedBenefitItems.entries()) {
    if (consumedBenefitIndexes.has(index)) continue
    if (!isRecord(savedItem)) continue
    const candidateId =
      typeof savedItem.id === "string" && savedItem.id.trim()
        ? savedItem.id
        : `custom-benefit-${index + 1}`
    const id = knownBenefitIds.has(candidateId)
      ? `custom-benefit-${index + 1}`
      : candidateId
    knownBenefitIds.add(id)
    benefitItems.push(
      mergeBenefitItem(
        { ...DEFAULT_LANDING_CMS.benefits.items[0]!, id },
        savedItem
      )
    )
  }

  const benefits: BenefitsContent = {
    title:
      typeof savedBenefits.title === "string"
        ? savedBenefits.title
        : DEFAULT_LANDING_CMS.benefits.title,
    subtitle:
      typeof savedBenefits.subtitle === "string"
        ? savedBenefits.subtitle
        : DEFAULT_LANDING_CMS.benefits.subtitle,
    items: benefitItems,
  }

  const consumedFeatureIndexes = new Set<number>()
  const features = DEFAULT_LANDING_CMS.features.map((defaultSection) => {
    const savedIndex = savedFeatures.findIndex(
      (item) => isRecord(item) && item.id === defaultSection.id
    )
    if (savedIndex >= 0) consumedFeatureIndexes.add(savedIndex)
    return mergeFeature(
      defaultSection,
      savedIndex >= 0 ? savedFeatures[savedIndex] : undefined
    )
  })
  const knownFeatureIds = new Set(features.map((section) => section.id))
  for (const [index, savedSection] of savedFeatures.entries()) {
    if (consumedFeatureIndexes.has(index)) continue
    if (
      !isRecord(savedSection) ||
      typeof savedSection.id !== "string" ||
      !savedSection.id.trim() ||
      knownFeatureIds.has(savedSection.id) ||
      typeof savedSection.title !== "string" ||
      typeof savedSection.description !== "string"
    ) {
      continue
    }
    const media = featureMedia(savedSection.media)
    if (!media) continue

    const id = savedSection.id
    knownFeatureIds.add(id)
    features.push(
      mergeFeature(
        {
          ...DEFAULT_LANDING_CMS.features[0]!,
          id,
          title: savedSection.title,
          description: savedSection.description,
          media,
        },
        savedSection
      )
    )
  }

  return {
    ticketing: mergeTicketingContent(saved.ticketing),
    benefits,
    features,
  }
}

function validateImageOverride(
  id: string,
  value: ImageAsset | null
): ImageAsset | null {
  if (value === null) return null

  if (
    !value ||
    typeof value.src !== "string" ||
    typeof value.alt !== "string" ||
    typeof value.publicId !== "string" ||
    !value.publicId.trim() ||
    value.src.length > 2048 ||
    value.alt.trim().length === 0 ||
    value.alt.length > 300
  ) {
    throw new InvalidLandingImageOverridesError(
      `Data gambar untuk '${id}' tidak valid.`
    )
  }

  let url: URL
  try {
    url = new URL(value.src)
  } catch {
    throw new InvalidLandingImageOverridesError(
      `URL gambar untuk '${id}' tidak valid.`
    )
  }
  if (url.protocol !== "https:") {
    throw new InvalidLandingImageOverridesError(
      `URL gambar untuk '${id}' harus menggunakan HTTPS.`
    )
  }

  return {
    src: value.src,
    alt: value.alt.trim(),
    publicId: value.publicId.trim(),
  }
}

function applyOverrides<T extends { id: string; imageOverride?: ImageAsset }>(
  items: T[],
  overrides: Record<string, ImageAsset | null>,
  sectionName: string
): T[] {
  const allowedIds = new Set(items.map((item) => item.id))
  for (const id of Object.keys(overrides)) {
    if (!allowedIds.has(id)) {
      throw new InvalidLandingImageOverridesError(
        `Bagian gambar '${sectionName}/${id}' tidak dikenal.`
      )
    }
  }

  return items.map((item) => {
    if (!Object.prototype.hasOwnProperty.call(overrides, item.id)) return item

    const imageOverride = validateImageOverride(item.id, overrides[item.id])
    if (imageOverride) return { ...item, imageOverride }

    const itemWithoutOverride: T = { ...item }
    delete itemWithoutOverride.imageOverride
    return itemWithoutOverride
  })
}

export function applyLandingImageOverrides(
  cms: LandingSectionsCMS,
  updates: LandingImageOverrides
): LandingSectionsCMS {
  if (!isRecord(updates) || !isRecord(updates.benefits) || !isRecord(updates.features)) {
    throw new InvalidLandingImageOverridesError(
      "Format pembaruan gambar landing tidak valid."
    )
  }

  return {
    ...cms,
    benefits: {
      ...cms.benefits,
      items: applyOverrides(
        cms.benefits.items,
        updates.benefits,
        "benefits"
      ),
    },
    features: applyOverrides(cms.features, updates.features, "features"),
  }
}
