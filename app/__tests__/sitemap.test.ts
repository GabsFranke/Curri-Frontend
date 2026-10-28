/**
 * The sitemap: the site's static pages, then the blog and each of its posts.
 * When the blog's backend fails, the static pages and the blog stay.
 */

import { fetchBlogSitemapEntries } from "@/lib/blog/blogServer";
import sitemap, { revalidate } from "../sitemap";

jest.mock("@/lib/blog/blogServer", () => ({ fetchBlogSitemapEntries: jest.fn() }));

const mockFetchBlogSitemapEntries = fetchBlogSitemapEntries as jest.Mock;

const STATIC_URLS = [
  "https://curri-ai.com",
  "https://curri-ai.com/pricing",
  "https://curri-ai.com/features",
  "https://curri-ai.com/features/resume-builder",
  "https://curri-ai.com/features/ats-optimization",
  "https://curri-ai.com/features/professional-templates",
  "https://curri-ai.com/features/career-coaching",
  "https://curri-ai.com/jobs",
  "https://curri-ai.com/terms",
  "https://curri-ai.com/privacy",
  "https://curri-ai.com/refund",
];

describe("sitemap", () => {
  it("is regenerated at most hourly", () => {
    expect(revalidate).toBe(3600);
  });

  it("lists the blog and every post after the static pages, each post at its last update", async () => {
    mockFetchBlogSitemapEntries.mockResolvedValue([
      { slug: "tailor-your-cv", updatedAt: "2026-10-21T09:30:00.000Z" },
      { slug: "ats-basics", updatedAt: "2026-10-25T08:00:00.000Z" },
    ]);

    const entries = await sitemap();

    expect(entries.map(({ url }) => url)).toEqual([
      ...STATIC_URLS,
      "https://curri-ai.com/blog",
      "https://curri-ai.com/blog/tailor-your-cv",
      "https://curri-ai.com/blog/ats-basics",
    ]);
    expect(entries.at(-3)).toEqual({
      url: "https://curri-ai.com/blog",
      lastModified: new Date("2026-10-25T08:00:00.000Z"),
      changeFrequency: "daily",
      priority: 0.8,
    });
    expect(entries.at(-2)).toEqual({
      url: "https://curri-ai.com/blog/tailor-your-cv",
      lastModified: new Date("2026-10-21T09:30:00.000Z"),
      changeFrequency: "monthly",
      priority: 0.7,
    });
  });

  it("keeps the static pages and the blog when the backend fails", async () => {
    const originalFetch = global.fetch;
    const originalEnv = process.env;
    process.env = { ...originalEnv, NEXT_PUBLIC_API_URL: "https://api.curri-ai.com/" };
    global.fetch = jest.fn().mockRejectedValue(new TypeError("fetch failed"));
    mockFetchBlogSitemapEntries.mockImplementation(
      jest.requireActual("@/lib/blog/blogServer").fetchBlogSitemapEntries
    );
    try {
      const entries = await sitemap();

      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(entries.map(({ url }) => url)).toEqual([...STATIC_URLS, "https://curri-ai.com/blog"]);
      expect(entries.at(-1)?.lastModified).toBeInstanceOf(Date);
    } finally {
      global.fetch = originalFetch;
      process.env = originalEnv;
    }
  });
});
