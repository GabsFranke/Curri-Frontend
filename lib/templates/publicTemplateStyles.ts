import type { PublicTemplate } from "@/components/features/types";

/** A style with at least this many templates gets its own section on `/templates`. */
export const MIN_TEMPLATES_PER_SECTION = 3;

/** The address part of a style name: "Modern" is "modern", "3D" is "3d". */
export const styleSlug = (style: string): string =>
  style
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** The id of a style's section, and the anchor `/templates#...` links to. */
export const styleSectionId = (style: string): string => `style-${styleSlug(style)}`;

export interface StyleGroup {
  style: string;
  /** Its templates, in the order given. */
  templates: PublicTemplate[];
}

/** The styles used by `MIN_TEMPLATES_PER_SECTION` or more templates, most used first (ties by name). */
export function styleGroups(templates: PublicTemplate[]): StyleGroup[] {
  const groups = new Map<string, PublicTemplate[]>();
  for (const template of templates) {
    for (const style of new Set(template.styles)) groups.set(style, [...(groups.get(style) ?? []), template]);
  }
  return [...groups.entries()]
    .filter(([, list]) => list.length >= MIN_TEMPLATES_PER_SECTION)
    .map(([style, list]) => ({ style, templates: list }))
    .sort((a, b) => b.templates.length - a.templates.length || a.style.localeCompare(b.style));
}

/** `text` cut at a word boundary to at most `max` characters, with nothing added. */
export function cutAtWord(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const head = clean.slice(0, max + 1);
  const space = head.lastIndexOf(" ");
  return (space > 0 ? head.slice(0, space) : clean.slice(0, max)).replace(/[\s,;:.\-]+$/, "");
}
