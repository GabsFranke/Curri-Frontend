import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { auth0 } from "../lib/auth0";
import { config, isPrivatePath, proxy } from "../proxy";

// jsdom has no Fetch API globals, so the request and NextResponse are stubbed.
jest.mock("next/server", () => ({
  NextResponse: { redirect: jest.fn((url: string) => ({ redirectedTo: url })) },
}));
jest.mock("../lib/auth0", () => ({
  auth0: { middleware: jest.fn(), getSession: jest.fn() },
}));
// The middleware next-intl builds from the routing: the same stub answers every request.
jest.mock("next-intl/middleware", () => {
  const handle = jest.fn();
  return { __esModule: true, default: jest.fn(() => handle) };
});

const mockMiddleware = auth0.middleware as jest.Mock;
const mockGetSession = auth0.getSession as jest.Mock;
const mockRedirect = NextResponse.redirect as jest.Mock;
const mockIntl = (createMiddleware as jest.Mock).mock.results[0].value as jest.Mock;

const requestFor = (url: string) =>
  ({ url, nextUrl: new URL(url) }) as unknown as NextRequest;

describe("isPrivatePath", () => {
  it.each([
    "/dashboard",
    "/dashboard/",
    "/dashboard/applications",
    "/dashboard/jobs-for-you",
    "/en/dashboard",
    "/en/dashboard/applications",
  ])(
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
    "/en",
    "/en/pricing",
    "/dashboard-x",
    "/dashboardx",
    "/en/dashboard-x",
    "/endashboard",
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

/** A response stub: its headers, and the Set-Cookie list Headers.getSetCookie returns. */
function responseWith(headers: Record<string, string>, cookies: string[] = []) {
  const map = new Map(Object.entries(headers));
  return {
    headers: {
      get: (name: string) => map.get(name) ?? null,
      set: (name: string, value: string) => map.set(name, value),
      append: (name: string, value: string) => {
        if (name === "set-cookie") cookies.push(value);
      },
      getSetCookie: () => cookies,
    },
    map,
    cookies,
  };
}

describe("proxy", () => {
  // Auth0's pass-through response on a page request: a rolling session's cookie in two chunks, with its cache headers.
  const authResponse = responseWith(
    { "x-middleware-next": "1", "cache-control": "private, no-store", pragma: "no-cache", expires: "0" },
    ["__session=a; Path=/", "__session__1=b; Path=/"]
  );
  let intlResponse: ReturnType<typeof responseWith>;

  beforeEach(() => {
    mockMiddleware.mockResolvedValue(authResponse);
    mockGetSession.mockResolvedValue(null);
    intlResponse = responseWith({ "x-middleware-rewrite": "http://localhost:3000/en/x" });
    mockIntl.mockReturnValue(intlResponse);
  });

  it("serves /jobs/:source/:jobId through next-intl without checking the session", async () => {
    const request = requestFor("http://localhost:3000/jobs/jsearch/abc%2Fdef%3D%3D");
    const response = await proxy(request);

    expect(response).toBe(intlResponse);
    expect(mockIntl).toHaveBeenCalledWith(request);
    expect(mockGetSession).not.toHaveBeenCalled();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("serves a blog post without checking the session", async () => {
    const response = await proxy(requestFor("http://localhost:3000/blog/tailor-your-cv"));

    expect(response).toBe(intlResponse);
    expect(mockGetSession).not.toHaveBeenCalled();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("lets an unknown URL through to the 404 page for a visitor without a session", async () => {
    const response = await proxy(requestFor("http://localhost:3000/nope"));

    expect(response).toBe(intlResponse);
    expect(mockGetSession).not.toHaveBeenCalled();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("carries Auth0's cookies and cache headers onto next-intl's response, never its middleware headers", async () => {
    await proxy(requestFor("http://localhost:3000/pricing"));

    expect(intlResponse.cookies).toEqual(["__session=a; Path=/", "__session__1=b; Path=/"]);
    expect(intlResponse.map.get("cache-control")).toBe("private, no-store");
    expect(intlResponse.map.get("pragma")).toBe("no-cache");
    expect(intlResponse.map.get("expires")).toBe("0");
    expect(intlResponse.map.has("x-middleware-next")).toBe(false);
    expect(intlResponse.map.get("x-middleware-rewrite")).toBe("http://localhost:3000/en/x");
  });

  it("adds nothing to next-intl's response when Auth0 set no cookie", async () => {
    mockMiddleware.mockResolvedValue(responseWith({ "x-middleware-next": "1" }));

    await proxy(requestFor("http://localhost:3000/pricing"));

    expect(intlResponse.cookies).toEqual([]);
    expect(intlResponse.map.has("cache-control")).toBe(false);
  });

  it("returns Auth0's own answer for /auth and for what it handled itself", async () => {
    const own = responseWith({});
    mockMiddleware.mockResolvedValue(own);

    expect(await proxy(requestFor("http://localhost:3000/auth/login"))).toBe(own);
    expect(await proxy(requestFor("http://localhost:3000/me/v1/authentication-methods"))).toBe(own);
    expect(mockIntl).not.toHaveBeenCalled();
  });

  it.each(["/dashboard/applications", "/en/dashboard/applications"])(
    "redirects %s to login with the full path to come back to when there is no session",
    async (pathname) => {
      const response = await proxy(requestFor(`http://localhost:3000${pathname}?view=board&q=a%20b`));
      const target = `http://localhost:3000/auth/login?returnTo=${encodeURIComponent(`${pathname}?view=board&q=a%20b`)}`;

      expect(mockGetSession).toHaveBeenCalledTimes(1);
      expect(mockRedirect).toHaveBeenCalledWith(target);
      expect(response).toEqual({ redirectedTo: target });
      expect(mockIntl).not.toHaveBeenCalled();
    }
  );

  it.each([
    ["/es/dashboard/applications", "es"],
    ["/pt/dashboard", "pt-BR"],
  ])("asks Auth0 for the language of %s", async (pathname, code) => {
    await proxy(requestFor(`http://localhost:3000${pathname}`));

    expect(mockRedirect).toHaveBeenCalledWith(
      `http://localhost:3000/auth/login?returnTo=${encodeURIComponent(pathname)}&ui_locales=${code}`
    );
  });

  it.each(["/dashboard", "/en/dashboard"])("serves %s to a visitor with a session", async (pathname) => {
    mockGetSession.mockResolvedValue({ user: { sub: "u1" } });

    const response = await proxy(requestFor(`http://localhost:3000${pathname}`));

    expect(response).toBe(intlResponse);
    expect(mockRedirect).not.toHaveBeenCalled();
  });
});
