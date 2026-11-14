import { shareImage } from "@/lib/og/shareImage";
import { applicationTrackerContent } from "../featureContent";

export { contentType, size } from "@/lib/og/shareImage";
export { generateStaticParams } from "@/i18n/staticParams";
export const alt = `${applicationTrackerContent.title} | Curri`;

export default function Image() {
  return shareImage({ label: applicationTrackerContent.eyebrow ?? "Features", title: applicationTrackerContent.title });
}
