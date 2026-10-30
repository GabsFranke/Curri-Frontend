import type { JobRequirements } from "@/types/jobs.types";

const escapeRegExp = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A word is whole when no letter or digit touches it, as the page's keyword marking (`markKeywords`) reads it. */
const BEFORE = "(^|[^\\p{L}\\p{N}])";
const AFTER = "(?=$|[^\\p{L}\\p{N}])";

/** The posting's keywords: its must-have then nice-to-have skills, each once (case-insensitive), trimmed. */
export function postingKeywords(requirements: Pick<JobRequirements, "mustHaveSkills" | "niceToHaveSkills"> | null | undefined): string[] {
  if (!requirements) return [];
  const seen = new Set<string>();
  const words: string[] = [];
  for (const word of [...requirements.mustHaveSkills, ...requirements.niceToHaveSkills]) {
    const trimmed = typeof word === "string" ? word.trim() : "";
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key)) continue;
    seen.add(key);
    words.push(trimmed);
  }
  return words;
}

/** The text with its keywords picked out, whole words only, longest keyword first: `[{ text, hit }]`. */
export function splitByKeywords(text: string, keywords: string[]): Array<{ text: string; hit: boolean }> {
  const words = keywords
    .map((word) => word.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map(escapeRegExp);
  if (words.length === 0) return [{ text, hit: false }];
  const pattern = new RegExp(`${BEFORE}(${words.join("|")})${AFTER}`, "giu");
  const parts: Array<{ text: string; hit: boolean }> = [];
  let from = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    const start = match.index + match[1].length;
    if (start > from) parts.push({ text: text.slice(from, start), hit: false });
    parts.push({ text: match[2], hit: true });
    from = start + match[2].length;
  }
  if (from < text.length) parts.push({ text: text.slice(from), hit: false });
  return parts.length > 0 ? parts : [{ text, hit: false }];
}

/** Every text of a CV's content (ids left out), as one string per text. */
function contentTexts(value: unknown, key = ""): string[] {
  if (typeof value === "string") return key === "id" ? [] : [value];
  if (Array.isArray(value)) return value.flatMap((item) => contentTexts(item));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([entryKey, entry]) => contentTexts(entry, entryKey));
  }
  return [];
}

/**
 * How many of the posting's keywords the CV's text holds: whole words, case-insensitive,
 * the same reading as the keywords marked on the page. Keywords count once each (case-insensitive);
 * `matched` keeps their spelling from `keywords`.
 */
export function keywordCoverage(keywords: string[], cvContent: unknown): { matched: string[]; total: number } {
  const words = postingKeywords({ mustHaveSkills: keywords, niceToHaveSkills: [] });
  const texts = contentTexts(cvContent);
  const matched = words.filter((word) => {
    const pattern = new RegExp(`${BEFORE}${escapeRegExp(word)}${AFTER}`, "iu");
    return texts.some((text) => pattern.test(text));
  });
  return { matched, total: words.length };
}
