/**
 * The blog's images live on the site's own URLs: `/blog/images/...` is
 * rewritten to the backend, which answers with a redirect to the stored file
 * (Cloud Storage, or the backend itself for local storage).
 */

import type { Header, Rewrite } from "next/dist/lib/load-custom-routes";
import nextConfig from "../next.config";

const ORIGINAL_ENV = process.env;

afterEach(() => {
  process.env = ORIGINAL_ENV;
});

const withApiUrl = (apiUrl: string | undefined) => {
  process.env = { ...ORIGINAL_ENV, NEXT_PUBLIC_API_URL: apiUrl };
};

describe("next.config rewrites", () => {
  it.each([
    ["prod's URL, with its trailing slash", "https://api.curri-ai.com/", "https://api.curri-ai.com"],
    ["a local backend", "http://localhost:4000", "http://localhost:4000"],
    ["a URL with a path prefix", "https://example.com/backend/", "https://example.com/backend"],
    ["no URL (the local default)", undefined, "http://localhost:4000"],
  ])("sends /blog/images/* to the backend's blog images for %s", async (_label, apiUrl, base) => {
    withApiUrl(apiUrl);

    const rewrites = (await nextConfig.rewrites!()) as Rewrite[];

    expect(rewrites).toEqual([
      { source: "/blog/images/:path*", destination: `${base}/api/v1/blog/images/:path*` },
    ]);
  });
});

describe("next.config CSP", () => {
  it("lets images load from the site, the backend and any https origin (the redirect's Cloud Storage)", async () => {
    withApiUrl("https://api.curri-ai.com/");

    const [{ headers }] = (await nextConfig.headers!()) as Header[];
    const csp = headers.find(({ key }) => key === "Content-Security-Policy")?.value ?? "";

    expect(csp).toContain("img-src 'self' https://api.curri-ai.com data: https: blob:");
  });
});
