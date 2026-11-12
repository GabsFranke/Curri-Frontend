import { shareImage } from "@/lib/og/shareImage";
import { jobSearchContent } from "../featureContent";

export { contentType, size } from "@/lib/og/shareImage";
export const alt = `${jobSearchContent.title} | Curri`;

export default function Image() {
  return shareImage({ label: jobSearchContent.eyebrow ?? "Features", title: jobSearchContent.title });
}
