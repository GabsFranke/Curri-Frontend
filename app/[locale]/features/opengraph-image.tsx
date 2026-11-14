import { shareImage } from "@/lib/og/shareImage";
import { tourContent } from "./featureContent";

export { contentType, size } from "@/lib/og/shareImage";
export { generateStaticParams } from "@/i18n/staticParams";
export const alt = `${tourContent.title} | Curri`;

export default function Image() {
  return shareImage({ label: tourContent.eyebrow, title: tourContent.title });
}
