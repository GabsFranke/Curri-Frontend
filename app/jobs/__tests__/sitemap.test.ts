/**
 * The job sitemaps: one per page of the backend's job sitemap, each job
 * page at its last write. When the backend fails in the build there are
 * none, and a page lists no jobs: the build goes on. At run time the
 * failure is thrown, so Next keeps the sitemaps it last built.
 */

import { fetchJobSitemapCount, fetchJobSitemapUrls } from "@/lib/jobs/publicJobsServer";
import sitemap, { generateSitemaps, revalidate } from "../sitemap";

jest.mock("@/lib/jobs/publicJobsServer", () => ({
  fetchJobSitemapCount: jest.fn(),
  fetchJobSitemapUrls: jest.fn(),
}));

const mockFetchJobSitemapCount = fetchJobSitemapCount as jest.Mock;
const mockFetchJobSitemapUrls = fetchJobSitemapUrls as jest.Mock;

describe("job sitemaps", () => {
  it("are regenerated at most hourly", () => {
    expect(revalidate).toBe(3600);
  });

  it("are one per backend page, numbered from 0, failing outside the build", async () => {
    mockFetchJobSitemapCount.mockResolvedValue(3);

    await expect(generateSitemaps()).resolves.toEqual([{ id: 0 }, { id: 1 }, { id: 2 }]);
    expect(mockFetchJobSitemapCount).toHaveBeenCalledWith({ failOutsideBuild: true });
  });

  it("list each job page at its public path, encoded, at its last write", async () => {
    mockFetchJobSitemapUrls.mockResolvedValue([
      { source: "greenhouse", externalId: "acme/4012345", lastModified: "2026-11-01T08:00:00.000Z" },
      { source: "lever", externalId: "a b?c=d", lastModified: "2026-11-02T09:30:00.000Z" },
    ]);

    const entries = await sitemap({ id: Promise.resolve("1") });

    expect(mockFetchJobSitemapUrls).toHaveBeenCalledWith(1);
    expect(entries).toEqual([
      {
        url: "https://curri-ai.com/jobs/greenhouse/acme%2F4012345",
        lastModified: "2026-11-01T08:00:00.000Z",
      },
      {
        url: "https://curri-ai.com/jobs/lever/a%20b%3Fc%3Dd",
        lastModified: "2026-11-02T09:30:00.000Z",
      },
    ]);
  });

  it.each([
    ["in the build: none, and a page lists no jobs", "phase-production-build", true],
    ["at run time: the failure, so the last built sitemaps stay", undefined, false],
  ])("are, when the backend fails %s", async (_label, phase, buildGoesOn) => {
    const actual = jest.requireActual("@/lib/jobs/publicJobsServer");
    const originalFetch = global.fetch;
    const originalEnv = process.env;
    process.env = { ...originalEnv, NEXT_PUBLIC_API_URL: "https://api.curri-ai.com/", NEXT_PHASE: phase };
    global.fetch = jest.fn().mockRejectedValue(new TypeError("fetch failed"));
    mockFetchJobSitemapCount.mockImplementation(actual.fetchJobSitemapCount);
    mockFetchJobSitemapUrls.mockImplementation(actual.fetchJobSitemapUrls);
    try {
      if (buildGoesOn) {
        await expect(generateSitemaps()).resolves.toEqual([]);
        await expect(sitemap({ id: Promise.resolve("0") })).resolves.toEqual([]);
      } else {
        await expect(generateSitemaps()).rejects.toThrow("fetch failed");
        await expect(sitemap({ id: Promise.resolve("0") })).rejects.toThrow("fetch failed");
      }
      expect(global.fetch).toHaveBeenCalledTimes(2);
    } finally {
      global.fetch = originalFetch;
      process.env = originalEnv;
    }
  });
});
