import type { NextConfig } from "next";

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
};

export default nextConfig;
