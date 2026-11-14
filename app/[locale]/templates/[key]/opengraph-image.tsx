import { unstable_rethrow } from "next/navigation";
import { templatesContent } from "@/app/[locale]/features/featureContent";
import { shareImage } from "@/lib/og/shareImage";
import { fetchPublicTemplate } from "@/lib/templates/publicTemplatesServer";

export { contentType, size } from "@/lib/og/shareImage";
export const alt = "Resume template | Curri";

/*
 * Like the page, rendered on each request and kept by the Next server for
 * `revalidate` seconds.
 */
export const revalidate = 300;

/** One template's share image: its name under "Resume template". An unknown key or a failed read gets the /templates image's words, never an error. */
export default async function Image({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  try {
    const template = await fetchPublicTemplate(key);
    if (template) return shareImage({ label: "Resume template", title: template.name });
  } catch (error) {
    unstable_rethrow(error);
  }
  return shareImage({ label: "Templates", title: templatesContent.title });
}
