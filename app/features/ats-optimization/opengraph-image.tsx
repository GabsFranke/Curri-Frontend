import { shareImage } from "@/lib/og/shareImage";
import { atsOptimizationContent } from "../featureContent";

export { contentType, size } from "@/lib/og/shareImage";
export const alt = `${atsOptimizationContent.title} | Curri`;

export default function Image() {
  return shareImage({ label: atsOptimizationContent.eyebrow ?? "Features", title: atsOptimizationContent.title });
}
