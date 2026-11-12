/** `text` cut at a word boundary to at most `max` characters, with nothing added. */
export function cutAtWord(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const head = clean.slice(0, max + 1);
  const space = head.lastIndexOf(" ");
  return (space > 0 ? head.slice(0, space) : clean.slice(0, max)).replace(/[\s,;:.\-]+$/, "");
}
