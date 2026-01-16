import type { NextConfig } from "next";
import withBundleAnalyzer from "@next/bundle-analyzer";

const bundleAnalyzer = withBundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const nextConfig: NextConfig = {
  reactStrictMode: false,
  eslint: {
    dirs: [
      "./app",
      "./components",
      "./hooks",
      "./lib",
      "./store",
      "./styles",
      "./types",
    ],
  },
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
};

export default bundleAnalyzer(nextConfig);
