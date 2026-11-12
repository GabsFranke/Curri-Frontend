import { shareImage } from "@/lib/og/shareImage";
import { resumeBuilderContent } from "../featureContent";

export { contentType, size } from "@/lib/og/shareImage";
export const alt = `${resumeBuilderContent.title} | Curri`;

export default function Image() {
  return shareImage({ label: resumeBuilderContent.eyebrow ?? "Features", title: resumeBuilderContent.title });
}
