/**
 * The sitemap: the site's static pages, then the blog and each of its posts,
 * then each public template's page. When the backend fails, the static pages
 * and the blog stay.
 */

import { fetchBlogSitemapEntries } from "@/lib/blog/blogServer";
import { fetchAllPublicTemplates } from "@/lib/templates/publicTemplatesServer";
import sitemap, { revalidate } from "../sitemap";

// One live locale, whatever i18n/routing.ts lists: this file is about the single-language case.
jest.mock("@/i18n/routing", () => ({
  routing: { ...jest.requireActual("@/i18n/routing").routing, locales: ["en"] },
}));

jest.mock("@/lib/blog/blogServer", () => ({ fetchBlogSitemapEntries: jest.fn() }));
jest.mock("@/lib/templates/publicTemplatesServer", () => ({ fetchAllPublicTemplates: jest.fn() }));

const mockFetchBlogSitemapEntries = fetchBlogSitemapEntries as jest.Mock;
const mockFetchAllPublicTemplates = fetchAllPublicTemplates as jest.Mock;

beforeEach(() => mockFetchAllPublicTemplates.mockResolvedValue(null));

const STATIC_URLS = [
  "https://curri-ai.com",
  "https://curri-ai.com/pricing",
  "https://curri-ai.com/features",
  "https://curri-ai.com/features/resume-builder",
  "https://curri-ai.com/features/ats-optimization",
  "https://curri-ai.com/features/career-coaching",
  "https://curri-ai.com/features/job-search",
  "https://curri-ai.com/features/application-tracker",
  "https://curri-ai.com/templates",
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

  it("lists the templates page after the feature pages and each template's page after the posts", async () => {
    mockFetchBlogSitemapEntries.mockResolvedValue([{ slug: "ats-basics", updatedAt: "2026-10-25T08:00:00.000Z" }]);
    mockFetchAllPublicTemplates.mockResolvedValue([{ key: "modern-one" }, { key: "classic-two" }]);

    const entries = await sitemap();

    expect(entries.map(({ url }) => url)).toEqual([
      ...STATIC_URLS,
      "https://curri-ai.com/blog",
      "https://curri-ai.com/blog/ats-basics",
      "https://curri-ai.com/templates/modern-one",
      "https://curri-ai.com/templates/classic-two",
    ]);
    expect(entries.find(({ url }) => url === "https://curri-ai.com/templates")).toMatchObject({
      changeFrequency: "weekly",
      priority: 0.8,
    });
    expect(entries.at(-1)).toMatchObject({ changeFrequency: "monthly", priority: 0.6 });
  });

  it("lists no template pages when they cannot be read, keeping the static pages", async () => {
    mockFetchBlogSitemapEntries.mockResolvedValue([]);
    mockFetchAllPublicTemplates.mockResolvedValue(null);

    const entries = await sitemap();

    expect(entries.map(({ url }) => url)).toEqual([...STATIC_URLS, "https://curri-ai.com/blog"]);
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
