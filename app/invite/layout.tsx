import type { Metadata } from "next";

// An invite URL carries a one-time token: every invite page stays out of search indexes, and
// names no canonical (the root layout names none either), so none points at a token.
export const metadata: Metadata = {
  title: "Your Invite",
  robots: { index: false, follow: false },
};

export default function InviteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
