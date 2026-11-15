import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DevUiGallery from "./DevUiGallery";

export const metadata: Metadata = {
  title: "UI components (development)",
  robots: { index: false, follow: false },
};

/** Every Curri UI component and page pattern with sample data. Development only (docs/DESIGN.md). */
export default function DevUiPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <DevUiGallery />;
}
