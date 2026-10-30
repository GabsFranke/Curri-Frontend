import type { BlogPostSummary } from "@/types/blog.types";
import type { RelatedPost } from "./types";

/** At most this many related posts on a feature page. */
export const MAX_RELATED_POSTS = 3;

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The posts that match the most `keywords` (each matched at the start of a
 * word in the title, excerpt or slug), newest first among equals, up to
 * `MAX_RELATED_POSTS`. Posts matching none are left out.
 */
export function pickRelatedPosts(posts: BlogPostSummary[], keywords: string[]): RelatedPost[] {
  const patterns = keywords.map((keyword) => new RegExp(`\\b${escapeRegExp(keyword.toLowerCase())}`));
  return posts
    .map((post, order) => {
      const haystack = `${post.title} ${post.excerpt} ${post.slug.replace(/-/g, " ")}`.toLowerCase();
      return { post, order, score: patterns.filter((pattern) => pattern.test(haystack)).length };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, MAX_RELATED_POSTS)
    .map(({ post: { slug, title, excerpt } }) => ({ slug, title, excerpt }));
}
