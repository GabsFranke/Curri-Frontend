/** Words that read in capitals in a field's name. */
const ACRONYMS = new Set(["url", "gpa", "id"]);

/** "credential_url" as "credential URL": lowercase words, the acronyms in capitals. */
const words = (part: string): string =>
  part
    .split("_")
    .filter(Boolean)
    .map((word) => (ACRONYMS.has(word.toLowerCase()) ? word.toUpperCase() : word.toLowerCase()))
    .join(" ");

/**
 * A CV field's path as the words the user knows it by: the section, then what
 * is left of the path without its `*`. `certifications.*.credential_url` is
 * "Certifications: credential URL", `summary` is "Summary". Made from the
 * path alone, so a new field needs no change here.
 */
export function fieldLabel(path: string): string {
  const [section = "", ...rest] = path.split(".");
  const name = words(section);
  const heading = name.charAt(0).toUpperCase() + name.slice(1);
  const detail = rest
    .filter((part) => part !== "*")
    .map(words)
    .filter(Boolean)
    .join(" ");
  return detail ? `${heading}: ${detail}` : heading;
}
