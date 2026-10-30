/**
 * Facts on a profile item, kept in `data.metadata` (typed by the backend in
 * `profile-data/schemas/item-metadata.schema.ts`):
 * - `evidence`: per highlight, the skills it shows and the number it proves,
 *   pointing at the highlight by its index in `data.highlights`
 * - `details` (About Me, written before facts were plain keys): short key and
 *   value rows, shown and saved as plain keys (see {@link foldDetails})
 * Every other key is a fact (technologies, notice period ...), kept as it is,
 * and metadata of a shape the page cannot read is never written over.
 */

export interface HighlightEvidence {
  /** Index into the item's highlights. */
  highlight: number;
  skills: string[];
  metric?: string;
}

export interface ProfileDetail {
  key: string;
  value: string;
}

/** The backend's limits, used as input lengths and list sizes so a save is not rejected for them (facts reuse the details ones). */
export const METADATA_LIMITS = {
  evidenceSkills: 20,
  skillLength: 80,
  metricLength: 80,
  details: 20,
  detailKeyLength: 50,
  detailValueLength: 200,
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The stored metadata read the way the backend reads it on save
 * (`parseItemDataMetadata`): the legacy list form `[{ key, value }]` becomes
 * an object, and legacy `{ "0": { key, value } }` entries become flat keys.
 * Null when there is none; undefined when it has any other shape.
 */
function parseMetadata(data: unknown): Record<string, unknown> | null | undefined {
  if (!isRecord(data) || data.metadata === undefined || data.metadata === null) return null;
  let metadata: unknown = data.metadata;
  if (Array.isArray(metadata) && metadata.every((entry) => isRecord(entry) && typeof entry.key === "string")) {
    metadata = Object.fromEntries((metadata as Array<{ key: string; value: unknown }>).map((entry) => [entry.key, entry.value]));
  }
  if (!isRecord(metadata)) return undefined;
  const flat: Record<string, unknown> = {};
  for (const key in metadata) {
    const value = metadata[key];
    if (/^\d+$/.test(key) && isRecord(value) && "key" in value && "value" in value) {
      flat[String(value.key)] = value.value;
    } else {
      flat[key] = value;
    }
  }
  return flat;
}

/** The item's metadata as an object, or an empty object when it has none or has a shape the page cannot read. */
export function readMetadata(data: unknown): Record<string, unknown> {
  return parseMetadata(data) ?? {};
}

/** The item's metadata has a shape the page cannot read: it is kept exactly as stored. */
export function hasUnreadableMetadata(data: unknown): boolean {
  return parseMetadata(data) === undefined;
}

/**
 * One entry per highlight: a highlight with several entries gets the union
 * of their skills (the first spelling of a repeat) and the first metric.
 */
function mergeEvidence(evidence: HighlightEvidence[]): HighlightEvidence[] {
  const byHighlight = new Map<number, HighlightEvidence>();
  for (const entry of evidence) {
    const first = byHighlight.get(entry.highlight);
    if (!first) {
      byHighlight.set(entry.highlight, { ...entry, skills: [...entry.skills] });
      continue;
    }
    for (const skill of entry.skills) {
      if (!first.skills.some((other) => other.trim().toLowerCase() === skill.trim().toLowerCase())) first.skills.push(skill);
    }
    if (!first.metric?.trim() && entry.metric?.trim()) first.metric = entry.metric;
  }
  return Array.from(byHighlight.values());
}

/** The evidence as stored, one entry per highlight (see {@link mergeEvidence}), skipping any that are not shaped like one. */
export function readEvidence(metadata: Record<string, unknown>): HighlightEvidence[] {
  if (!Array.isArray(metadata.evidence)) return [];
  return mergeEvidence(
    metadata.evidence.filter(isRecord).flatMap((entry) => {
      if (typeof entry.highlight !== "number" || !Number.isInteger(entry.highlight)) return [];
      const skills = Array.isArray(entry.skills)
        ? entry.skills.filter((skill): skill is string => typeof skill === "string")
        : [];
      return [{ highlight: entry.highlight, skills, ...(typeof entry.metric === "string" ? { metric: entry.metric } : {}) }];
    })
  );
}

const asText = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" || typeof value === "boolean" ? String(value) : "");

/** The details rows as stored (a number or a yes/no as its text), skipping any that are not shaped like one. */
export function readDetails(metadata: Record<string, unknown>): ProfileDetail[] {
  if (!Array.isArray(metadata.details)) return [];
  return metadata.details.filter(isRecord).map((row) => ({ key: asText(row.key), value: asText(row.value) }));
}

/** Trimmed rows; a row without a key or without a value is dropped (the backend rejects blank rows). */
export function cleanDetails(details: ProfileDetail[]): ProfileDetail[] {
  return details
    .map((row) => ({ key: row.key.trim(), value: row.value.trim() }))
    .filter((row) => row.key !== "" && row.value !== "");
}

/**
 * A fact's key in plain words, for its label: "experience_areas" and
 * "experienceAreas" read "Experience areas", and an acronym stays ("AWS
 * regions"). A key already written as words keeps them ("Notice period").
 */
export function factLabel(key: string): string {
  const trimmed = key.trim();
  const text = /\s/.test(trimmed)
    ? trimmed
    : trimmed
        .replace(/([a-z\d])([A-Z])/g, "$1 $2")
        .split(/[_ ]+/)
        .filter(Boolean)
        .map((word, index) => (index > 0 && /^[A-Z][a-z]/.test(word) ? word.toLowerCase() : word))
        .join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Two keys that read as the same label ("languages" and "Languages"), so they are one row. */
export const sameFactLabel = (a: string, b: string) => factLabel(a).toLowerCase() === factLabel(b).toLowerCase();

type Scalar = string | number | boolean;
const isScalar = (value: unknown): value is Scalar =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean";
const sameText = (a: unknown, b: string) => String(a).trim().toLowerCase() === b.toLowerCase();

/** Metadata keys a fact can't be called: the highlights' evidence, and About Me's details list. */
export const RESERVED_FACT_KEYS: readonly string[] = ["evidence", "details"];

/**
 * About Me's `details` rows as plain keys, the way every other fact is kept:
 * "Notice period: 30 days" becomes `{ "Notice period": "30 days" }`. A key
 * that already has a row's label wins and the row is dropped, so a stale
 * "30 days" row can't come back next to "60 days"; rows with the same label
 * join as a list. A blank row is dropped, as the backend rejected those, and
 * so is a row labelled like a reserved key ({@link RESERVED_FACT_KEYS}).
 * `details` of any other shape is left as it is.
 */
export function foldDetails(metadata: Record<string, unknown>): Record<string, unknown> {
  if (!Array.isArray(metadata.details) || !metadata.details.every(isRecord)) return metadata;
  const next: Record<string, unknown> = { ...metadata };
  delete next.details;
  const blank = (value: unknown) => value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);
  const stored = Object.keys(next).filter((key) => !blank(next[key]));
  for (const row of cleanDetails(readDetails(metadata))) {
    if ([...RESERVED_FACT_KEYS, ...stored].some((key) => sameFactLabel(key, row.key))) continue;
    const key = Object.keys(next).find((other) => sameFactLabel(other, row.key)) ?? row.key;
    const current = next[key];
    if (blank(current)) next[key] = row.value;
    else if (isScalar(current)) next[key] = sameText(current, row.value) ? current : [String(current), row.value];
    else if (Array.isArray(current) && !current.some((value) => sameText(value, row.value))) next[key] = [...current, row.value];
  }
  return next;
}

/**
 * Evidence the backend accepts: one entry per highlight (repeats merged,
 * see {@link mergeEvidence}), skills trimmed with blanks and repeats dropped,
 * a blank metric dropped, and only entries that point at an existing
 * highlight and still show a skill or a metric.
 */
export function cleanEvidence(evidence: HighlightEvidence[], highlightCount: number): HighlightEvidence[] {
  return mergeEvidence(evidence).flatMap((entry) => {
    if (entry.highlight < 0 || entry.highlight >= highlightCount) return [];
    const skills = entry.skills
      .map((skill) => skill.trim())
      .filter((skill, index, all) => skill !== "" && all.findIndex((other) => other.toLowerCase() === skill.toLowerCase()) === index);
    const metric = entry.metric?.trim();
    if (skills.length === 0 && !metric) return [];
    return [{ highlight: entry.highlight, skills, ...(metric ? { metric } : {}) }];
  });
}

/** The evidence of one highlight, if it has any. */
export function evidenceFor(evidence: HighlightEvidence[], highlight: number): HighlightEvidence | undefined {
  return evidence.find((entry) => entry.highlight === highlight);
}

/** Replaces the evidence of one highlight; empty skills and no metric removes it. */
export function setEvidenceFor(
  evidence: HighlightEvidence[],
  highlight: number,
  next: { skills: string[]; metric?: string }
): HighlightEvidence[] {
  const others = evidence.filter((entry) => entry.highlight !== highlight);
  if (next.skills.length === 0 && !next.metric) return others;
  return [...others, { highlight, skills: next.skills, ...(next.metric ? { metric: next.metric } : {}) }].sort(
    (a, b) => a.highlight - b.highlight
  );
}

/** After highlight `index` is deleted: its evidence goes and later highlights' evidence moves up one. */
export function evidenceAfterDelete(evidence: HighlightEvidence[], index: number): HighlightEvidence[] {
  return evidence
    .filter((entry) => entry.highlight !== index)
    .map((entry) => (entry.highlight > index ? { ...entry, highlight: entry.highlight - 1 } : entry));
}

/** After a highlight moves from `from` to `to`: every evidence entry follows its own highlight. */
export function evidenceAfterMove(evidence: HighlightEvidence[], from: number, to: number): HighlightEvidence[] {
  const newIndex = (index: number) => {
    if (index === from) return to;
    if (from < to && index > from && index <= to) return index - 1;
    if (from > to && index >= to && index < from) return index + 1;
    return index;
  };
  return evidence
    .map((entry) => ({ ...entry, highlight: newIndex(entry.highlight) }))
    .sort((a, b) => a.highlight - b.highlight);
}

/**
 * `data` with its metadata replaced by `metadata`. Data that had no metadata
 * gets none when `metadata` is empty, so editing a highlight does not add an
 * empty metadata object. Data whose metadata the page cannot read keeps it
 * as it is.
 */
export function withMetadata<T>(data: T, metadata: Record<string, unknown>): T {
  if (hasUnreadableMetadata(data)) return data;
  const hadMetadata = isRecord(data) && data.metadata !== undefined && data.metadata !== null;
  const empty = Object.values(metadata).every((value) => value === undefined || (Array.isArray(value) && value.length === 0));
  if (!hadMetadata && empty) return data;
  return { ...(data as object), metadata } as T;
}

/**
 * The item's data ready to save: a `metadata.evidence` list cleaned (see
 * {@link cleanEvidence}), About Me's `metadata.details` rows written as plain
 * keys (see {@link foldDetails}), and everything else as it was, a value of
 * another shape included.
 */
export function cleanItemData<T>(data: T, sectionType?: string): T {
  if (!isRecord(data) || !isRecord(data.metadata)) return data;
  let metadata: Record<string, unknown> = { ...data.metadata };
  if (Array.isArray(metadata.evidence)) {
    const highlightCount = Array.isArray(data.highlights) ? data.highlights.length : 0;
    metadata.evidence = cleanEvidence(readEvidence(metadata), highlightCount);
  }
  if (sectionType === "ABOUT_ME") metadata = foldDetails(metadata);
  return { ...data, metadata } as T;
}
