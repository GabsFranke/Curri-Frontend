import type { Metadata } from "next";

// An internal test page: it stays out of search indexes, and its links go unfollowed.
export const metadata: Metadata = {
  title: "Test Auth Backend",
  robots: { index: false, follow: false },
};

export default function TestAuthBackendLayout({ children }: { children: React.ReactNode }) {
  return children;
}
