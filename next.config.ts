import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
