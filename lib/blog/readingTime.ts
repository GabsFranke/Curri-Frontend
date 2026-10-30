/** The reading speed a post's reading time assumes, in words a minute. */
export const READING_WORDS_PER_MINUTE = 230;

/**
 * Minutes to read a post's markdown body: its words over
 * READING_WORDS_PER_MINUTE, rounded up, at least 1. Counts what a reader
 * sees: a link's text but not its URL, no images, and no markdown marks
 * (`#`, `-`, `|`, `---`) on their own.
 */
export function readingMinutes(markdown: string): number {
  const text = markdown.replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
  const words = text.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
  return Math.max(1, Math.ceil(words / READING_WORDS_PER_MINUTE));
}
