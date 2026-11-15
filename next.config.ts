import type { NextConfig } from "next";
import withBundleAnalyzer from "@next/bundle-analyzer";
import createNextIntlPlugin from "next-intl/plugin";

const bundleAnalyzer = withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

// Backend API URL from NEXT_PUBLIC_API_URL, or the local backend when it is missing or invalid.
// It is already exposed in the browser, so naming it in the CSP adds no risk.
function backendUrl(): URL {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000');
  } catch (_e) {
    console.warn('Invalid NEXT_PUBLIC_API_URL, using default');
    return new URL('http://localhost:4000');
  }
}

const nextConfig: NextConfig = {
  reactStrictMode: false,
  images: {
    // Allow loading images from backend and cloud storage
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
        port: "4000",
        pathname: "/uploads/**",
      },
      {
        protocol: "https",
        hostname: "storage.googleapis.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "*.amazonaws.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "*.blob.core.windows.net",
        pathname: "/**",
      },
    ],
  },
  // Production optimizations
  compiler: {
    removeConsole: process.env.NODE_ENV === "production" ? {
      exclude: ["error", "warn"],
    } : false,
  },
  // Optimize bundle
  experimental: {
    // app/global-not-found.tsx: the 404 page for a URL no route matches.
    globalNotFound: true,
    optimizePackageImports: [
      "@mui/material",
      "@mui/icons-material",
      "lodash",
    ],
  },
  // Enable compression
  compress: true,
  // Redirect www to non-www
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [
          {
            type: 'host',
            value: 'www.curri-ai.com',
          },
        ],
        destination: 'https://curri-ai.com/:path*',
        permanent: true,
      },
      // The changelog and roadmap pages are archived; old links land on the home page (308).
      { source: '/changelog', destination: '/', permanent: true },
      { source: '/roadmap', destination: '/', permanent: true },
      // The templates feature page became /templates. Exact source: the gallery's image rewrite below sits under the same prefix.
      { source: '/features/professional-templates', destination: '/templates', permanent: true },
    ];
  },
  // Blog and template gallery images live on the site's own URLs; the backend answers each with a redirect to the stored file
  // (Cloud Storage or the backend itself), which the CSP's img-src allows.
  async rewrites() {
    const url = backendUrl();
    // Keeps a path prefix of NEXT_PUBLIC_API_URL, without its trailing slash (prod's ends in one).
    const apiBase = `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
    return [
      {
        source: '/blog/images/:path*',
        destination: `${apiBase}/api/v1/blog/images/:path*`,
      },
      // The same for the public templates' images, which keep the path of the old feature page.
      {
        source: '/features/professional-templates/images/:path*',
        destination: `${apiBase}/api/v1/public/templates/images/:path*`,
      },
    ];
  },
  // Security and performance headers
  async headers() {
    const isDevelopment = process.env.NODE_ENV === 'development';

    // Extract the origin (protocol + hostname + port) for CSP
    const backendOrigin = backendUrl().origin;
    // The hidden frame that draws 3D pictures (lib/scenes/sceneHost.ts) is an srcdoc frame, so it
    // keeps this policy on top of its own: its blob Worker, the scene it imports from a blob, and
    // the runner and three.js the backend serves must pass here too. blob: adds nothing an
    // injected script could not already do with 'unsafe-inline' and 'unsafe-eval'.
    const backend = backendUrl();
    const sceneRuntime = `${backend.origin}${backend.pathname.replace(/\/+$/, '')}/api/v1/public/scene-runtime/`;

    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on'
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN'
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin'
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()'
          },
          // Content Security Policy (CSP)
          // Note: This is a moderate CSP. For stricter security, use nonces with middleware
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              `script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: ${sceneRuntime} https://www.googletagmanager.com https://www.google-analytics.com https://app.lemonsqueezy.com https://assets.lemonsqueezy.com`,
              "worker-src 'self' blob:",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://app.lemonsqueezy.com",
              // data: for the template fonts the backend embeds as base64 in CV previews
              "font-src 'self' https://fonts.gstatic.com data:",
              // Allow images from backend (for thumbnails, uploads) and cloud storage
              `img-src 'self' ${backendOrigin} data: https: blob:`,
              // Allow connections to backend API (from env var) and third-party services
              `connect-src 'self' ${backendOrigin} https://www.google-analytics.com https://analytics.google.com https://storage.googleapis.com https://*.amazonaws.com https://*.blob.core.windows.net https://api.lemonsqueezy.com https://app.lemonsqueezy.com`,
              "frame-src 'self' https://app.lemonsqueezy.com https://*.lemonsqueezy.com",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self' https://app.lemonsqueezy.com",
              "frame-ancestors 'self'",
              // Only upgrade insecure requests in production, and never when the API
              // itself is plain http (a production build run locally): upgrading
              // would send its requests and image redirects to https it can't serve.
              ...(isDevelopment || backendOrigin.startsWith('http:') ? [] : ["upgrade-insecure-requests"])
            ].filter(Boolean).join('; ')
          }
        ]
      }
    ]
  }
};

export default withNextIntl(bundleAnalyzer(nextConfig));
