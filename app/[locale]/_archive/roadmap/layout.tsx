import type { Metadata } from "next";

// The page is a client component, so its metadata lives here.
export const metadata: Metadata = {
  title: "Roadmap",
  description: "Exciting things are planned for Curri! Here's a glimpse of what we're working on.",
};

export default function RoadmapLayout({ children }: { children: React.ReactNode }) {
  return children;
}
