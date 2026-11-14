import type { useTranslations } from "next-intl";

/** The translator of the `cv.fieldLabels` messages. */
export type FieldLabelTranslator = ReturnType<typeof useTranslations<"cv.fieldLabels">>;

/** A key of the `cv.fieldLabels` messages; the keys of a field are made from its path, so they are not known to the types. */
type MessageKey = Parameters<FieldLabelTranslator>[0];

/** Words that read in capitals in a field's name. */
const ACRONYMS = new Set(["url", "gpa", "id"]);

/** "credential_url" as "credential URL": lowercase words, the acronyms in capitals. */
const words = (part: string): string =>
  part
    .split("_")
    .filter(Boolean)
    .map((word) => (ACRONYMS.has(word.toLowerCase()) ? word.toUpperCase() : word.toLowerCase()))
    .join(" ");

/** "credential_url" as the message key "credentialUrl". */
const messageKey = (part: string): string =>
  part.replace(/_([a-z0-9])/g, (_, letter: string) => letter.toUpperCase());

/**
 * A CV field's path as the words the user knows it by: the section, then what
 * is left of the path without its `*`. `certifications.*.credential_url` is
 * "Certifications: credential URL", `summary` is "Summary". Made from the
 * path alone, so a new field needs no change here; with `t`, a section or a
 * field the messages name is written in the site language, the rest as above.
 */
export function fieldLabel(path: string, t?: FieldLabelTranslator): string {
  const [section = "", ...rest] = path.split(".");
  /** The message `key` when the messages have it, else `fallback`. */
  const named = (key: string, fallback: string) => (t?.has(key as MessageKey) ? t(key as MessageKey) : fallback);
  const name = words(section);
  const heading = named(`sections.${messageKey(section)}`, name.charAt(0).toUpperCase() + name.slice(1));
  const detail = rest
    .filter((part) => part !== "*")
    .map((part) => named(`parts.${messageKey(part)}`, words(part)))
    .filter(Boolean)
    .join(" ");
  if (!detail) return heading;
  return t ? t("withDetail", { section: heading, detail }) : `${heading}: ${detail}`;
}
