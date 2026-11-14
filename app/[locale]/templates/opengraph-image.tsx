import { shareImage } from "@/lib/og/shareImage";
import { templatesContent } from "../features/featureContent";

export { contentType, size } from "@/lib/og/shareImage";
export { generateStaticParams } from "@/i18n/staticParams";
export const alt = `${templatesContent.title} | Curri`;

export default function Image() {
  return shareImage({ label: "Templates", title: templatesContent.title });
}
