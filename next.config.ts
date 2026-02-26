import type { NextConfig } from "next";
import withBundleAnalyzer from "@next/bundle-analyzer";

const bundleAnalyzer = withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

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
    ];
  },
  // Security and performance headers
  async headers() {
    const isDevelopment = process.env.NODE_ENV === 'development';
    
    // Get backend API URL from environment variable
    // This is already exposed in the browser via NEXT_PUBLIC_API_URL, so including it in CSP doesn't add risk
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    
    // Extract the origin (protocol + hostname + port) for CSP
    let backendOrigin = '';
    try {
      const url = new URL(backendUrl);
      backendOrigin = url.origin;
    } catch (_e) {
      console.warn('Invalid NEXT_PUBLIC_API_URL, using default');
      backendOrigin = 'http://localhost:4000';
    }
    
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
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com https://cdn.paddle.com https://app.lemonsqueezy.com https://assets.lemonsqueezy.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' https://fonts.gstatic.com",
              // Allow images from backend (for thumbnails, uploads) and cloud storage
              `img-src 'self' ${backendOrigin} data: https: blob:`,
              // Allow connections to backend API (from env var) and third-party services
              `connect-src 'self' ${backendOrigin} https://www.google-analytics.com https://analytics.google.com https://*.paddle.com https://buy.paddle.com https://sandbox-buy.paddle.com https://storage.googleapis.com https://*.amazonaws.com https://*.blob.core.windows.net https://*.lemonsqueezy.com`,
              "frame-src 'self' https://cdn.paddle.com https://buy.paddle.com https://sandbox-buy.paddle.com https://*.lemonsqueezy.com",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'self'",
              // Only upgrade insecure requests in production
              ...(isDevelopment ? [] : ["upgrade-insecure-requests"])
            ].filter(Boolean).join('; ')
          }
        ]
      }
    ]
  }
};

export default bundleAnalyzer(nextConfig);
