/**
 * The blog's and the public templates' images live on the site's own URLs:
 * `/blog/images/...` and `/features/professional-templates/images/...` are
 * rewritten to the backend, which answers with a redirect to the stored file
 * (Cloud Storage, or the backend itself for local storage).
 */

import type { Header, Rewrite } from "next/dist/lib/load-custom-routes";
import nextConfig from "../next.config";

// The plugin only adds next-intl's build settings, and it cannot load in jsdom.
jest.mock("next-intl/plugin", () => ({ __esModule: true, default: () => (config: unknown) => config }));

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
  ])("sends the blog's and the templates' images to the backend for %s", async (_label, apiUrl, base) => {
    withApiUrl(apiUrl);

    const rewrites = (await nextConfig.rewrites!()) as Rewrite[];

    expect(rewrites).toEqual([
      { source: "/blog/images/:path*", destination: `${base}/api/v1/blog/images/:path*` },
      { source: "/features/professional-templates/images/:path*", destination: `${base}/api/v1/public/templates/images/:path*` },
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

  const cspFor = async (apiUrl: string) => {
    withApiUrl(apiUrl);
    const [{ headers }] = (await nextConfig.headers!()) as Header[];
    return headers.find(({ key }) => key === "Content-Security-Policy")?.value ?? "";
  };

  it("upgrades insecure requests when the API is served over https", async () => {
    expect(await cspFor("https://api.curri-ai.com/")).toContain("upgrade-insecure-requests");
  });

  it("does not upgrade when the API is plain http, so a local production build's image redirects still load", async () => {
    expect(await cspFor("http://localhost:3101")).not.toContain("upgrade-insecure-requests");
  });

  it("lets fonts load from data: URIs, which the backend uses to embed template fonts in CV previews", async () => {
    expect(await cspFor("https://api.curri-ai.com/")).toContain("font-src 'self' https://fonts.gstatic.com data:");
  });

  // The scene frame is an srcdoc frame, so it keeps this policy on top of its own.
  it.each([
    ["prod's URL, with its trailing slash", "https://api.curri-ai.com/", "https://api.curri-ai.com/api/v1/public/scene-runtime/"],
    ["a URL with a path prefix", "https://example.com/backend/", "https://example.com/backend/api/v1/public/scene-runtime/"],
  ])("lets the scene frame start its blob Worker and load the backend's scene runtime for %s", async (_label, apiUrl, runtime) => {
    const csp = await cspFor(apiUrl);
    const scriptSrc = csp.split("; ").find((directive) => directive.startsWith("script-src ")) ?? "";

    expect(scriptSrc.split(" ")).toEqual(expect.arrayContaining(["blob:", runtime]));
    expect(csp).toContain("worker-src 'self' blob:");
  });
});

describe("next.config redirects", () => {
  it.each(["/changelog", "/roadmap"])("sends the archived %s page to the home page with a 308", async (source) => {
    const redirects = await nextConfig.redirects!();

    // permanent: true is Next's 308.
    expect(redirects).toContainEqual({ source, destination: "/", permanent: true });
  });

  it("sends the old templates feature page to /templates with a 308", async () => {
    const redirects = await nextConfig.redirects!();

    expect(redirects).toContainEqual({ source: "/features/professional-templates", destination: "/templates", permanent: true });
  });

  // The redirect's source is the exact page path, so the images under it still reach the rewrite.
  it("matches only the exact page, not the image paths under it", async () => {
    withApiUrl("https://api.curri-ai.com/");
    const redirect = (await nextConfig.redirects!()).find(({ source }) => source === "/features/professional-templates");
    const rewrites = (await nextConfig.rewrites!()) as Rewrite[];

    expect(redirect?.source).not.toMatch(/[:*(]/);
    expect(rewrites).toContainEqual(expect.objectContaining({ source: "/features/professional-templates/images/:path*" }));
  });
});
