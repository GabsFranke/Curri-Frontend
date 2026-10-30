import type { Metadata } from "next";

// The page is a client component, so its metadata lives here.
export const metadata: Metadata = {
  title: "Changelog",
  description: "See what's new and improved in Curri.",
};

export default function ChangelogLayout({ children }: { children: React.ReactNode }) {
  return children;
}
