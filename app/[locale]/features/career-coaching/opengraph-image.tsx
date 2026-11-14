import { shareImage } from "@/lib/og/shareImage";
import { careerCoachingContent } from "../featureContent";

export { contentType, size } from "@/lib/og/shareImage";
export { generateStaticParams } from "@/i18n/staticParams";
export const alt = `${careerCoachingContent.title} | Curri`;

export default function Image() {
  return shareImage({ label: careerCoachingContent.eyebrow ?? "Features", title: careerCoachingContent.title });
}
