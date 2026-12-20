import { describe, expect, it } from "bun:test";
import { filterPublishedNews } from "./publikasi";

describe("filterPublishedNews", () => {
  it("hides drafts while preserving published and legacy items without status", () => {
    const news = [
      { slug: "published", aktif: true },
      { slug: "draft", aktif: false },
      { slug: "legacy" },
    ];

    expect(filterPublishedNews(news).map((item) => item.slug)).toEqual([
      "published",
      "legacy",
    ]);
  });
});
