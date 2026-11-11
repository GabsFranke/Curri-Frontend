import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { auth0 } from "../lib/auth0";
import { config, isPublicPath, proxy } from "../proxy";

// jsdom has no Fetch API globals, so the request and NextResponse are stubbed.
jest.mock("next/server", () => ({
  NextResponse: { redirect: jest.fn((url: string) => ({ redirectedTo: url })) },
}));
jest.mock("../lib/auth0", () => ({
  auth0: { middleware: jest.fn(), getSession: jest.fn() },
}));

const mockMiddleware = auth0.middleware as jest.Mock;
const mockGetSession = auth0.getSession as jest.Mock;
const mockRedirect = NextResponse.redirect as jest.Mock;

const requestFor = (url: string) =>
  ({ url, nextUrl: new URL(url) }) as unknown as NextRequest;

describe("isPublicPath", () => {
  it.each(["/jobs", "/jobs/", "/jobs/jsearch/abc%2Fdef%3D%3D", "/jobs/fixture/fx-1"])(
    "treats %s as public",
    (pathname) => {
      expect(isPublicPath(pathname)).toBe(true);
    }
  );

  it.each(["/blog", "/blog/", "/blog/tailor-your-cv", "/blog/images/tailor-your-cv/cover.webp"])(
    "treats the blog's %s as public",
    (pathname) => {
      expect(isPublicPath(pathname)).toBe(true);
    }
  );

  it.each(["/templates", "/templates/", "/templates/term-sheet"])(
    "treats the template pages' %s as public",
    (pathname) => {
      expect(isPublicPath(pathname)).toBe(true);
    }
  );

  it.each(["/jobs-x", "/jobsx", "/jobs-board/1", "/dashboard/jobs-for-you", "/blogx", "/blog-admin", "/templatesx", "/dashboard/cv-templates"])(
    "keeps %s protected",
    (pathname) => {
      expect(isPublicPath(pathname)).toBe(false);
    }
  );

  it("keeps the existing rules: exact root, prefix for marketing pages", () => {
    expect(isPublicPath("/")).toBe(true);
    expect(isPublicPath("/pricing")).toBe(true);
    expect(isPublicPath("/features/resume-builder")).toBe(true);
    expect(isPublicPath("/dashboard")).toBe(false);
  });

  it.each(["/changelog", "/roadmap"])("no longer serves the archived %s page publicly", (path) => {
    expect(isPublicPath(path)).toBe(false);
  });
});

describe("matcher", () => {
  // Next compiles the matcher into an anchored regex; the source is one too.
  const matcher = new RegExp(`^${config.matcher[0]}$`);

  it.each(["/iframe-controller.js", "/scene-host.js"])(
    "leaves %s out, so the cookieless sandboxed frame can load it",
    (pathname) => {
      expect(matcher.test(pathname)).toBe(false);
    }
  );

  it.each([
    "/iframe-controller.js.evil",
    "/iframe-controller.jsx",
    "/iframe-controllerxjs",
    "/iframe-controller.js/x",
    "/x/iframe-controller.js",
    "/scene-host.js.evil",
    "/scene-hostxjs",
    "/scene-host.js/x",
    "/x/scene-host.js",
    "/dashboard",
  ])("still runs the proxy for %s", (pathname) => {
    expect(matcher.test(pathname)).toBe(true);
  });

  it("leaves the home page's sample files out, so a visitor without a session can read them", () => {
    expect(matcher.test("/landing-sample/arjun-mehta.json")).toBe(false);
    expect(matcher.test("/landing-sample/arjun-mehta/ats-corporate.webp")).toBe(false);
    expect(matcher.test("/landing-sample")).toBe(true);
  });

  it("keeps the other exclusions", () => {
    expect(matcher.test("/logo.png")).toBe(false);
    expect(matcher.test("/_next/static/chunk.js")).toBe(false);
  });

  // A cookie the proxy sets is forwarded with the rewritten request on top of
  // the original, which took signed-in visitors' image requests past the
  // backend's header limit (431, blank images).
  it.each([
    "/blog/images/post-cover.webp",
    "/features/professional-templates/images/sideline/card.webp",
    "/features/professional-templates/images/index-tab/page-2.webp",
  ])("leaves the image rewrite %s out", (pathname) => {
    expect(matcher.test(pathname)).toBe(false);
  });

  it.each(["/blog", "/blog/some-post", "/features/professional-templates", "/features/professional-templates/x"])(
    "still runs the proxy for the page %s",
    (pathname) => {
      expect(matcher.test(pathname)).toBe(true);
    }
  );
});

describe("proxy", () => {
  const authResponse = { kind: "auth0-response" };

  beforeEach(() => {
    mockMiddleware.mockResolvedValue(authResponse);
    mockGetSession.mockResolvedValue(null);
  });

  it("serves /jobs/:source/:jobId without checking the session", async () => {
    const response = await proxy(requestFor("http://localhost:3000/jobs/jsearch/abc%2Fdef%3D%3D"));

    expect(response).toBe(authResponse);
    expect(mockGetSession).not.toHaveBeenCalled();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("serves a blog post without checking the session", async () => {
    const response = await proxy(requestFor("http://localhost:3000/blog/tailor-your-cv"));

    expect(response).toBe(authResponse);
    expect(mockGetSession).not.toHaveBeenCalled();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("redirects /jobs-x to login when there is no session", async () => {
    const response = await proxy(requestFor("http://localhost:3000/jobs-x"));

    expect(mockGetSession).toHaveBeenCalledTimes(1);
    expect(mockRedirect).toHaveBeenCalledWith("http://localhost:3000/auth/login");
    expect(response).toEqual({ redirectedTo: "http://localhost:3000/auth/login" });
  });
});
