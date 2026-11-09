/**
 * The robots rules: a crawler follows only its most specific group, so a
 * named Googlebot group must disallow everything the `*` group does. The
 * sitemaps: the page sitemap, then every job sitemap; the page sitemap
 * alone when the backend fails.
 */

import { fetchJobSitemapCount } from "@/lib/jobs/publicJobsServer";
import robots, { revalidate } from "../robots";

jest.mock("@/lib/jobs/publicJobsServer", () => ({ fetchJobSitemapCount: jest.fn() }));

const mockFetchJobSitemapCount = fetchJobSitemapCount as jest.Mock;

type Rule = { userAgent?: string | string[]; allow?: string | string[]; disallow?: string | string[] };

const asList = (value: string | string[] | undefined) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

describe("robots rules", () => {
  let rules: Rule[];
  const groupFor = (userAgent: string) => rules.find((rule) => rule.userAgent === userAgent);

  beforeAll(async () => {
    mockFetchJobSitemapCount.mockResolvedValue(0);
    rules = (await robots()).rules as Rule[];
  });

  it.each(["/dashboard/", "/api/", "/auth/", "/test-auth-backend", "/dev/"])(
    "Googlebot disallows %s",
    (disallowed) => {
      expect(asList(groupFor("Googlebot")?.disallow)).toContain(disallowed);
    }
  );

  it("Googlebot disallows everything the * group does", () => {
    expect(asList(groupFor("Googlebot")?.disallow)).toEqual(expect.arrayContaining(asList(groupFor("*")?.disallow)));
  });

  it("keeps the Googlebot-Image group crawling the whole site", () => {
    expect(groupFor("Googlebot-Image")).toEqual({ userAgent: "Googlebot-Image", allow: "/" });
  });

  it("keeps the job pages crawlable for every crawler", () => {
    for (const rule of rules) {
      expect(asList(rule.disallow).some((path) => "/jobs/".startsWith(path) || path.startsWith("/jobs"))).toBe(false);
    }
  });
});

describe("robots sitemaps", () => {
  it("is rebuilt at most hourly", () => {
    expect(revalidate).toBe(3600);
  });

  it("lists the page sitemap first, then each job sitemap: the home page plays no videos", async () => {
    mockFetchJobSitemapCount.mockResolvedValue(3);

    await expect(robots()).resolves.toMatchObject({
      sitemap: [
        "https://curri-ai.com/sitemap.xml",
        "https://curri-ai.com/jobs/sitemap/0.xml",
        "https://curri-ai.com/jobs/sitemap/1.xml",
        "https://curri-ai.com/jobs/sitemap/2.xml",
      ],
    });
  });

  it("lists only the page sitemap when the backend fails", async () => {
    const originalFetch = global.fetch;
    const originalEnv = process.env;
    process.env = { ...originalEnv, NEXT_PUBLIC_API_URL: "https://api.curri-ai.com/" };
    global.fetch = jest.fn().mockRejectedValue(new TypeError("fetch failed"));
    mockFetchJobSitemapCount.mockImplementation(
      jest.requireActual("@/lib/jobs/publicJobsServer").fetchJobSitemapCount
    );
    try {
      const { sitemap } = await robots();

      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(sitemap).toEqual(["https://curri-ai.com/sitemap.xml"]);
    } finally {
      global.fetch = originalFetch;
      process.env = originalEnv;
    }
  });
});
