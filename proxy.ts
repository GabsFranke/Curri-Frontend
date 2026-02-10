import { NextRequest, NextResponse } from "next/server";
import { auth0 } from "./lib/auth0";

const publicPaths = [
  "/",
  "/pricing",
  "/features",
  "/changelog",
  "/roadmap",
  "/invite",
  "/terms",
  "/privacy",
  "/refund",
];

export async function proxy(request: NextRequest) {
  const authRes = await auth0.middleware(request);

  // authentication routes — let the middleware handle it
  if (request.nextUrl.pathname.startsWith("/auth")) {
    return authRes;
  }

  // public routes — no need to check for session
  // Exact match for root, startsWith for others
  const isPublicPath = publicPaths.some(path => {
    if (path === "/") {
      return request.nextUrl.pathname === "/";
    }
    return request.nextUrl.pathname.startsWith(path);
  });

  if (isPublicPath) {
    return authRes;
  }

  const { origin } = new URL(request.url);
  const session = await auth0.getSession(request);

  // user does not have a session — redirect to login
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
     * - *.xml (sitemap files)
     * - api (API routes)
     * - videos, images (public assets)
     */
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|og-image.png|logo.png|.*\\.xml|api|videos|images).*)",
  ],
};
