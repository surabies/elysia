import { describe, expect, it } from "bun:test";
import {
  applyLandingImageOverrides,
  DEFAULT_LANDING_CMS,
  mergeLandingCMSContent,
} from "./landing-cms-content";

describe("landing CMS image overrides", () => {
  it("keeps local benefit images and feature mockups when CMS content is empty", () => {
    const cms = mergeLandingCMSContent(null);

    expect(cms.benefits.items.map((item) => item.image?.src)).toEqual(
      DEFAULT_LANDING_CMS.benefits.items.map((item) => item.image?.src)
    );
    expect(cms.features[0].media).toEqual(DEFAULT_LANDING_CMS.features[0].media);
    expect(cms.features[1].media).toEqual({
      type: "mockup",
      name: "lapor-meter",
    });
    expect(cms.features[2].media).toEqual({
      type: "mockup",
      name: "pengaduan",
    });
  });

  it("preserves fallbacks when saved CMS content predates image overrides", () => {
    const cms = mergeLandingCMSContent({
      benefits: {
        items: [
          {
            title: "Judul manfaat yang sudah disunting",
          },
        ],
      },
      features: [
        {
          id: "jaringan-cakupan",
          title: "Judul fitur yang sudah disunting",
        },
      ],
    });

    expect(cms.benefits.items[0].title).toBe("Judul manfaat yang sudah disunting");
    expect(cms.benefits.items[0].image?.src).toBe(
      DEFAULT_LANDING_CMS.benefits.items[0].image?.src
    );
    expect(cms.features[0].title).toBe("Judul fitur yang sudah disunting");
    expect(cms.features[0].media).toEqual(DEFAULT_LANDING_CMS.features[0].media);
    expect(cms.features[1].media).toEqual(DEFAULT_LANDING_CMS.features[1].media);
  });

  it("preserves existing custom CMS items while adding default image fallbacks", () => {
    const cms = mergeLandingCMSContent({
      ticketing: {
        ...DEFAULT_LANDING_CMS.ticketing,
        items: [
          ...DEFAULT_LANDING_CMS.ticketing.items,
          {
            title: "Layanan khusus",
            description: "Konten tambahan yang sudah disimpan.",
          },
        ],
      },
      benefits: {
        ...DEFAULT_LANDING_CMS.benefits,
        items: [
          ...DEFAULT_LANDING_CMS.benefits.items,
          {
            ...DEFAULT_LANDING_CMS.benefits.items[0],
            id: "custom-benefit",
            title: "Manfaat khusus",
          },
        ],
      },
      features: [
        ...DEFAULT_LANDING_CMS.features,
        {
          ...DEFAULT_LANDING_CMS.features[0],
          id: "custom-feature",
          title: "Fitur khusus",
        },
      ],
    });

    expect(cms.ticketing.items).toHaveLength(4);
    expect(cms.ticketing.items[3]?.title).toBe("Layanan khusus");
    expect(cms.benefits.items).toHaveLength(4);
    expect(cms.benefits.items[3]?.id).toBe("custom-benefit");
    expect(cms.features).toHaveLength(4);
    expect(cms.features[3]?.id).toBe("custom-feature");
  });

  it("applies uploaded images and clears overrides without losing fallback media", () => {
    const cms = mergeLandingCMSContent(null);
    const updated = applyLandingImageOverrides(cms, {
      benefits: {
        "transparansi-tarif": {
          src: "https://res.cloudinary.com/demo/image/upload/benefit.webp",
          alt: "Gambar transparansi tarif",
          publicId: "tirtawening/landing/benefit",
        },
      },
      features: {
        "lapor-meter-mandiri": {
          src: "https://res.cloudinary.com/demo/image/upload/meter.webp",
          alt: "Laporan stand meter",
          publicId: "tirtawening/landing/meter",
        },
      },
    });

    expect(updated.benefits.items[0].imageOverride?.src).toContain(
      "cloudinary.com"
    );
    expect(updated.features[1].imageOverride?.src).toContain("cloudinary.com");

    const reset = applyLandingImageOverrides(updated, {
      benefits: { "transparansi-tarif": null },
      features: { "lapor-meter-mandiri": null },
    });
    expect(reset.benefits.items[0].imageOverride).toBeUndefined();
    expect(reset.features[1].imageOverride).toBeUndefined();
    expect(reset.features[1].media).toEqual({ type: "mockup", name: "lapor-meter" });
  });

  it("rejects unknown sections and non-HTTPS uploaded image URLs", () => {
    const cms = mergeLandingCMSContent(null);

    expect(() =>
      applyLandingImageOverrides(cms, {
        benefits: { "unknown-benefit": null },
        features: {},
      })
    ).toThrow(/tidak dikenal/);

    expect(() =>
      applyLandingImageOverrides(cms, {
        benefits: {},
        features: {
          "jaringan-cakupan": {
            src: "http://example.com/image.jpg",
            alt: "Jaringan pipa",
            publicId: "landing/jaringan",
          },
        },
      })
    ).toThrow(/HTTPS/);
  });
});
