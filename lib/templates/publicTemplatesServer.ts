import "server-only";
import { cache } from "react";
import { unstable_rethrow } from "next/navigation";
import { logError } from "@/lib/logger";
import type { PublicTemplate, PublicTemplates } from "@/components/features/types";

/**
 * Server-side reads of the public templates (`app/[locale]/templates` and the
 * sitemap), from `GET /public/templates`. The answers are the same for every
 * visitor, so the Next server keeps each one for the pages' five minutes.
 * When `JOBS_SSR_SHARED_KEY` is set, `x-curri-ssr-key` tells the backend the
 * request comes from the Next server.
 */

/** The public endpoint's largest answer. */
const PAGE_SIZE = 24;
/** At most this many pages (480 templates), whatever `total` says. */
const MAX_PAGES = 20;
/** The same wait as the blog's reads. */
const TIMEOUT_MS = 8000;
/** How long the Next server keeps an answer (the pages' `revalidate`). */
const REVALIDATE_S = 300;

function get(path: string): Promise<Response> {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) throw new Error("NEXT_PUBLIC_API_URL is not set");
  const headers: Record<string, string> = { Accept: "application/json" };
  const ssrKey = process.env.JOBS_SSR_SHARED_KEY;
  if (ssrKey) headers["x-curri-ssr-key"] = ssrKey;
  return fetch(`${base.replace(/\/+$/, "")}/api/v1/public/templates${path}`, {
    headers,
    next: { revalidate: REVALIDATE_S },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

/** One page of the public templates, newest first, from `offset`. Throws on any failure. */
export async function fetchPublicTemplatesPage(offset: number): Promise<PublicTemplates> {
  const response = await get(`?limit=${PAGE_SIZE}&offset=${offset}`);
  if (!response.ok) throw new Error(`Public templates request failed with ${response.status}`);
  const body = (await response.json()) as Partial<PublicTemplates>;
  if (!Array.isArray(body.data)) throw new Error("Public templates answer has no data list");
  return { data: body.data, total: body.total ?? body.data.length };
}

/**
 * Every public template, newest first, read in pages of 24 until `total` is
 * reached. Null when any read fails (logged), so a page renders without them.
 * Shared per request, so the pages of one render make the reads once.
 */
export const fetchAllPublicTemplates = cache(async (): Promise<PublicTemplate[] | null> => {
  try {
    // By id: pages kept from different moments can overlap after a template is added.
    const all = new Map<string, PublicTemplate>();
    let read = 0;
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const { data, total } = await fetchPublicTemplatesPage(page * PAGE_SIZE);
      for (const template of data) all.set(template.id, template);
      read += data.length;
      if (data.length === 0 || read >= total) break;
    }
    return [...all.values()];
  } catch (error) {
    unstable_rethrow(error);
    logError("Public templates failed; the page lists none", error);
    return null;
  }
});

/** The shape of a seed key, as the backend checks it: anything else is no template. */
const SEED_KEY = /^[a-z0-9-]{1,80}$/;

/**
 * One public template by its seed key. Null when it does not exist (a 404,
 * or a key of another shape, without asking the backend); any other failure
 * throws, so the page shows its error page instead of a 404 that would drop
 * the template from search results. Shared per request.
 */
export const fetchPublicTemplate = cache(async (key: string): Promise<PublicTemplate | null> => {
  if (!SEED_KEY.test(key)) return null;
  const response = await get(`/${encodeURIComponent(key)}`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Public template request failed with ${response.status}`);
  return (await response.json()) as PublicTemplate;
});
