import { NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { auth0 } from "./lib/auth0";
import { routing } from "./i18n/routing";
import { authUiLocalesQuery } from "./lib/i18n/authLocale";

const handleI18nRouting = createMiddleware(routing);

// The only pages that need a session. Everything else is served to anyone, so
// an unknown URL reaches the 404 page instead of the login screen. A new
// private route goes in this list. Matched on a path boundary: "/dashboard" and
// "/dashboard/..." are private, "/dashboard-x" is not.
const privateSections = ["/dashboard"];

/** `pathname` without its locale prefix: "/es/dashboard" is "/dashboard". */
function withoutLocale(pathname: string): string {
  for (const locale of routing.locales) {
    if (pathname === `/${locale}`) return "/";
    if (pathname.startsWith(`/${locale}/`)) return pathname.slice(locale.length + 1);
  }
  return pathname;
}

/** The locale prefix of `pathname`: "/es/dashboard" is "es"; no prefix is the default locale. */
function localeOf(pathname: string): string {
  const prefix = routing.locales.find(
    (locale) => pathname === `/${locale}` || pathname.startsWith(`/${locale}/`)
  );
  return prefix ?? routing.defaultLocale;
}

/** True when `pathname` needs a session, with or without a locale prefix. */
export function isPrivatePath(pathname: string): boolean {
  const path = withoutLocale(pathname);
  return privateSections.some(
    (section) => path === section || path.startsWith(`${section}/`)
  );
}

/**
 * Puts the cookies Auth0 set (a rolling session's cookie, in several headers when it is chunked) on
 * next-intl's response, with the cache headers Auth0 sets beside them so a response carrying a
 * session is never cached.
 */
function withAuthCookies(response: NextResponse, authRes: NextResponse): NextResponse {
  const cookies = authRes.headers.getSetCookie();
  if (cookies.length === 0) return response;
  cookies.forEach((cookie) => response.headers.append("set-cookie", cookie));
  for (const name of ["cache-control", "pragma", "expires"]) {
    const value = authRes.headers.get(name);
    if (value) response.headers.set(name, value);
  }
  return response;
}

export async function proxy(request: NextRequest) {
  const authRes = await auth0.middleware(request);

  // authentication routes: let the middleware handle it
  if (request.nextUrl.pathname.startsWith("/auth")) {
    return authRes;
  }

  // Auth0 answered the request itself (its /me/ and /my-org/ proxies): that is the response.
  if (!authRes.headers.get("x-middleware-next")) {
    return authRes;
  }

  // private routes: a user without a session goes to login, then back to this page
  if (isPrivatePath(request.nextUrl.pathname)) {
    const { origin } = new URL(request.url);
    const session = await auth0.getSession(request);

    if (!session) {
      const returnTo = request.nextUrl.pathname + request.nextUrl.search;
      // Auth0's login screen opens in the language of the page asked for.
      const uiLocales = authUiLocalesQuery(localeOf(request.nextUrl.pathname));
      return NextResponse.redirect(
        `${origin}/auth/login?returnTo=${encodeURIComponent(returnTo)}${uiLocales}`
      );
    }
  }

  // The locale of the URL (the rewrite to /en/... or the redirect off /en/...) is next-intl's;
  // Auth0's pass-through response only carries its cookies over to it.
  return withAuthCookies(handleI18nRouting(request), authRes);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, robots.txt, og-image.png, logo.png (metadata files)
     * - iframe-controller.js (the CV preview script) and scene-host.js (the script
     *   of the hidden frame that draws 3D pictures): each sandboxed frame has an
     *   opaque origin and sends no session cookie, so they must not need one.
     *   Anchored with $ so only those exact files are open)
     * - *.xml (sitemap files)
     * - api (API routes)
     * - videos, images (public assets)
     * - landing-sample/ (the home page's sample session files: static, public, read by the page)
     * - blog/images/ and features/professional-templates/images/ (rewritten to
     *   the backend's public image redirects). Auth0 re-sets a rolling session's
     *   cookie on every request it sees, and Next forwards a cookie set here
     *   with the rewritten request on top of the original, which doubles the
     *   headers: a signed-in visitor's image request then passed the backend's
     *   16 KB header limit and got a 431, so the image stayed blank.
     * - .../opengraph-image (share images): Next names them by their route, /en/features/opengraph-image
     *   for an English page, and next-intl would redirect that URL off its /en prefix.
     */
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|og-image.png|logo.png|iframe-controller[.]js$|scene-host[.]js$|.*\\.xml|api|videos|images|landing-sample/|blog/images/|features/professional-templates/images/|.*/opengraph-image).*)",
  ],
};
