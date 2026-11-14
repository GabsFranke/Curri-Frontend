import { shareImage } from "@/lib/og/shareImage";
import { atsOptimizationContent } from "../featureContent";

export { contentType, size } from "@/lib/og/shareImage";
export { generateStaticParams } from "@/i18n/staticParams";
export const alt = `${atsOptimizationContent.title} | Curri`;

export default function Image() {
  return shareImage({ label: atsOptimizationContent.eyebrow ?? "Features", title: atsOptimizationContent.title });
}
