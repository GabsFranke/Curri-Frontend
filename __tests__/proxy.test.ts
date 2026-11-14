import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { auth0 } from "../lib/auth0";
import { config, isPrivatePath, proxy } from "../proxy";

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

describe("isPrivatePath", () => {
  it.each(["/dashboard", "/dashboard/", "/dashboard/applications", "/dashboard/jobs-for-you"])(
    "treats %s as private",
    (pathname) => {
      expect(isPrivatePath(pathname)).toBe(true);
    }
  );

  it.each([
    "/",
    "/pricing",
    "/features/resume-builder",
    "/jobs/jsearch/abc%2Fdef%3D%3D",
    "/blog/tailor-your-cv",
    "/templates/term-sheet",
    "/dashboard-x",
    "/dashboardx",
    "/apple-touch-icon.png",
    "/nope",
  ])("serves %s without a session", (pathname) => {
    expect(isPrivatePath(pathname)).toBe(false);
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

  it("lets an unknown URL through to the 404 page for a visitor without a session", async () => {
    const response = await proxy(requestFor("http://localhost:3000/nope"));

    expect(response).toBe(authResponse);
    expect(mockGetSession).not.toHaveBeenCalled();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("redirects /dashboard to login with the page to come back to when there is no session", async () => {
    const response = await proxy(
      requestFor("http://localhost:3000/dashboard/applications?view=board&q=a%20b")
    );
    const target = `http://localhost:3000/auth/login?returnTo=${encodeURIComponent(
      "/dashboard/applications?view=board&q=a%20b"
    )}`;

    expect(mockGetSession).toHaveBeenCalledTimes(1);
    expect(mockRedirect).toHaveBeenCalledWith(target);
    expect(response).toEqual({ redirectedTo: target });
  });

  it("serves /dashboard to a visitor with a session", async () => {
    mockGetSession.mockResolvedValue({ user: { sub: "u1" } });

    const response = await proxy(requestFor("http://localhost:3000/dashboard"));

    expect(response).toBe(authResponse);
    expect(mockRedirect).not.toHaveBeenCalled();
  });
});
