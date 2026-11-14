/**
 * The sitemap with two live locales (en, es): one entry per page per locale, each listing every
 * locale's URL and x-default as alternates; the legal pages and the blog (written in English only)
 * only in the default locale.
 */

import { fetchBlogSitemapEntries } from "@/lib/blog/blogServer";
import { fetchAllPublicTemplates } from "@/lib/templates/publicTemplatesServer";
import sitemap from "../sitemap";

jest.mock("@/i18n/routing", () => ({ routing: jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleRouting }));
jest.mock("@/i18n/navigation", () => jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleNavigation);
jest.mock("@/lib/blog/blogServer", () => ({ fetchBlogSitemapEntries: jest.fn() }));
jest.mock("@/lib/templates/publicTemplatesServer", () => ({ fetchAllPublicTemplates: jest.fn() }));

beforeEach(() => {
  (fetchBlogSitemapEntries as jest.Mock).mockResolvedValue([{ slug: "ats-basics", updatedAt: "2026-10-25T08:00:00.000Z" }]);
  (fetchAllPublicTemplates as jest.Mock).mockResolvedValue([{ key: "modern-one" }]);
});

describe("sitemap in two locales", () => {
  it("lists a page once per locale, each entry naming both URLs and x-default", async () => {
    const entries = await sitemap();
    const pricing = entries.filter(({ url }) => url.endsWith("/pricing"));

    expect(pricing.map(({ url }) => url)).toEqual(["https://curri-ai.com/pricing", "https://curri-ai.com/es/pricing"]);
    for (const entry of pricing) {
      expect(entry.alternates).toEqual({
        languages: {
          en: "https://curri-ai.com/pricing",
          es: "https://curri-ai.com/es/pricing",
          "x-default": "https://curri-ai.com/pricing",
        },
      });
      expect(entry).toMatchObject({ changeFrequency: "weekly", priority: 0.9 });
    }
  });

  it("lists the home page as the bare origin and /es", async () => {
    const entries = await sitemap();

    expect(entries.slice(0, 2).map(({ url }) => url)).toEqual(["https://curri-ai.com", "https://curri-ai.com/es"]);
    expect(entries[1].alternates?.languages).toEqual({
      en: "https://curri-ai.com",
      es: "https://curri-ai.com/es",
      "x-default": "https://curri-ai.com",
    });
  });

  it("lists the blog and each post in English only, with no alternates", async () => {
    const entries = await sitemap();
    const blog = entries.filter(({ url }) => url.includes("/blog"));

    expect(blog.map(({ url }) => url).sort()).toEqual(["https://curri-ai.com/blog", "https://curri-ai.com/blog/ats-basics"]);
    for (const entry of blog) expect(entry).not.toHaveProperty("alternates");
  });

  it("lists each template in every locale, with alternates", async () => {
    const entries = await sitemap();
    const template = entries.filter(({ url }) => url.endsWith("/templates/modern-one"));

    expect(template.map(({ url }) => url)).toEqual([
      "https://curri-ai.com/templates/modern-one",
      "https://curri-ai.com/es/templates/modern-one",
    ]);
    for (const entry of template) {
      expect(entry.alternates).toEqual({
        languages: {
          en: "https://curri-ai.com/templates/modern-one",
          es: "https://curri-ai.com/es/templates/modern-one",
          "x-default": "https://curri-ai.com/templates/modern-one",
        },
      });
    }
  });

  it("lists the legal pages in the default locale only, with no alternates", async () => {
    const entries = await sitemap();

    for (const page of ["terms", "privacy", "refund"]) {
      const listed = entries.filter(({ url }) => url.endsWith(`/${page}`));
      expect(listed.map(({ url }) => url)).toEqual([`https://curri-ai.com/${page}`]);
      expect(listed[0]).not.toHaveProperty("alternates");
    }
  });
});
