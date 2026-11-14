import "server-only";
import { unstable_rethrow } from "next/navigation";
import { fetchBlogPosts } from "@/lib/blog/blogServer";
import { logError } from "@/lib/logger";
import { pickRelatedPosts } from "@/components/features/pickRelatedPosts";
import type { RelatedPost } from "@/components/features/types";

/** The newest posts read to pick from (the list endpoint's largest page). */
const POSTS_TO_SEARCH = 50;

/** Blog posts matching `keywords`; [] when the blog cannot be read (logged), so the page still renders. */
export async function loadRelatedPosts(keywords: string[]): Promise<RelatedPost[]> {
  try {
    const { items } = await fetchBlogPosts(1, POSTS_TO_SEARCH);
    return pickRelatedPosts(items, keywords);
  } catch (error) {
    unstable_rethrow(error);
    logError("Feature page related posts failed; the section is left out", error);
    return [];
  }
}
