import "server-only";
import { unstable_rethrow } from "next/navigation";
import { logError } from "@/lib/logger";
import type { PublicTemplates } from "@/components/features/types";

/** The public endpoint's largest answer. */
const TEMPLATES_TO_SHOW = 24;
/** The same wait as the blog's reads. */
const TIMEOUT_MS = 8000;
/** How long the Next server keeps the answer (the page's `revalidate`). */
const REVALIDATE_S = 300;

/**
 * The templates for the features page's gallery band, from `GET /public/templates`
 * (the same for every visitor). Null when the backend cannot be read (logged),
 * so the page still renders without the band.
 */
export async function loadTemplateGallery(): Promise<PublicTemplates | null> {
  try {
    const base = process.env.NEXT_PUBLIC_API_URL;
    if (!base) throw new Error("NEXT_PUBLIC_API_URL is not set");
    const headers: Record<string, string> = { Accept: "application/json" };
    const ssrKey = process.env.JOBS_SSR_SHARED_KEY;
    if (ssrKey) headers["x-curri-ssr-key"] = ssrKey;
    const response = await fetch(`${base.replace(/\/+$/, "")}/api/v1/public/templates?limit=${TEMPLATES_TO_SHOW}`, {
      headers,
      next: { revalidate: REVALIDATE_S },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Public templates request failed with ${response.status}`);
    const body = (await response.json()) as Partial<PublicTemplates>;
    if (!Array.isArray(body.data)) throw new Error("Public templates answer has no data list");
    return body.data.length > 0 ? { data: body.data, total: body.total ?? body.data.length } : null;
  } catch (error) {
    unstable_rethrow(error);
    logError("Features page template gallery failed; the band is left out", error);
    return null;
  }
}
