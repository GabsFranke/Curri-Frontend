import { NextRequest, NextResponse } from "next/server";
import { auth0 } from "./lib/auth0";

const publicPaths = [
  "/",
  "/pricing",
  "/features",
  "/invite",
  "/terms",
  "/privacy",
  "/refund",
];

// Public sections matched on a path boundary: "/jobs" and "/jobs/..." are
// public, "/jobs-x" is not (a plain startsWith would expose it). "/blog"
// covers its posts (its images skip the proxy, see the matcher), "/templates"
// each template's page. "/dev" (the /dev/ui component gallery) is public in
// development only; the page itself 404s everywhere else.
const publicSections = [
  "/jobs",
  "/blog",
  "/templates",
  ...(process.env.NODE_ENV === "development" ? ["/dev"] : []),
];

/** True when `pathname` can be served without a session. */
export function isPublicPath(pathname: string): boolean {
  if (
    publicSections.some(
      (section) => pathname === section || pathname.startsWith(`${section}/`)
    )
  ) {
    return true;
  }
  // Exact match for root, startsWith for others
  return publicPaths.some((path) => {
    if (path === "/") {
      return pathname === "/";
    }
    return pathname.startsWith(path);
  });
}

export async function proxy(request: NextRequest) {
  const authRes = await auth0.middleware(request);

  // authentication routes: let the middleware handle it
  if (request.nextUrl.pathname.startsWith("/auth")) {
    return authRes;
  }

  // public routes: no need to check for session
  if (isPublicPath(request.nextUrl.pathname)) {
    return authRes;
  }

  const { origin } = new URL(request.url);
  const session = await auth0.getSession(request);

  // user does not have a session: redirect to login
  if (!session) {
    return NextResponse.redirect(`${origin}/auth/login`);
  }

  return authRes;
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
     */
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|og-image.png|logo.png|iframe-controller[.]js$|scene-host[.]js$|.*\\.xml|api|videos|images|landing-sample/|blog/images/|features/professional-templates/images/).*)",
  ],
};
