/**
 * Facts on a profile item, kept in `data.metadata` (typed by the backend in
 * `profile-data/schemas/item-metadata.schema.ts`):
 * - `evidence`: per highlight, the skills it shows and the number it proves,
 *   pointing at the highlight by its index in `data.highlights`
 * - `details` (About Me only): short key and value rows
 * Every other metadata key is kept as it is.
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

/** The backend's limits, used as input lengths so a save is not rejected for them. */
export const METADATA_LIMITS = {
  skillLength: 80,
  metricLength: 80,
  detailKeyLength: 50,
  detailValueLength: 200,
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The item's metadata, or an empty object when it has none. */
export function readMetadata(data: unknown): Record<string, unknown> {
  return isRecord(data) && isRecord(data.metadata) ? data.metadata : {};
}

/** The evidence entries as stored, skipping any that are not shaped like one. */
export function readEvidence(metadata: Record<string, unknown>): HighlightEvidence[] {
  if (!Array.isArray(metadata.evidence)) return [];
  return metadata.evidence.filter(isRecord).flatMap((entry) => {
    if (typeof entry.highlight !== "number" || !Number.isInteger(entry.highlight)) return [];
    const skills = Array.isArray(entry.skills)
      ? entry.skills.filter((skill): skill is string => typeof skill === "string")
      : [];
    return [{ highlight: entry.highlight, skills, ...(typeof entry.metric === "string" ? { metric: entry.metric } : {}) }];
  });
}

/** The details rows as stored, skipping any that are not shaped like one. */
export function readDetails(metadata: Record<string, unknown>): ProfileDetail[] {
  if (!Array.isArray(metadata.details)) return [];
  return metadata.details
    .filter(isRecord)
    .map((row) => ({
      key: typeof row.key === "string" ? row.key : "",
      value: typeof row.value === "string" ? row.value : "",
    }));
}

/** Trimmed rows; a row without a key or without a value is dropped (the backend rejects blank rows). */
export function cleanDetails(details: ProfileDetail[]): ProfileDetail[] {
  return details
    .map((row) => ({ key: row.key.trim(), value: row.value.trim() }))
    .filter((row) => row.key !== "" && row.value !== "");
}

/**
 * Evidence the backend accepts: skills trimmed with blanks and repeats
 * dropped, a blank metric dropped, and only entries that point at an
 * existing highlight and still show a skill or a metric. One entry per
 * highlight, the first one kept.
 */
export function cleanEvidence(evidence: HighlightEvidence[], highlightCount: number): HighlightEvidence[] {
  const seen = new Set<number>();
  return evidence.flatMap((entry) => {
    if (entry.highlight < 0 || entry.highlight >= highlightCount || seen.has(entry.highlight)) return [];
    const skills = entry.skills
      .map((skill) => skill.trim())
      .filter((skill, index, all) => skill !== "" && all.findIndex((other) => other.toLowerCase() === skill.toLowerCase()) === index);
    const metric = entry.metric?.trim();
    if (skills.length === 0 && !metric) return [];
    seen.add(entry.highlight);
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
 * empty metadata object.
 */
export function withMetadata<T>(data: T, metadata: Record<string, unknown>): T {
  const hadMetadata = isRecord(data) && data.metadata !== undefined && data.metadata !== null;
  const empty = Object.values(metadata).every((value) => value === undefined || (Array.isArray(value) && value.length === 0));
  if (!hadMetadata && empty) return data;
  return { ...(data as object), metadata } as T;
}

/**
 * The item's data ready to save: `metadata.evidence` and `metadata.details`
 * cleaned (see {@link cleanEvidence} and {@link cleanDetails}), every other
 * metadata key as it was.
 */
export function cleanItemData<T>(data: T): T {
  if (!isRecord(data) || !isRecord(data.metadata)) return data;
  const metadata: Record<string, unknown> = { ...data.metadata };
  if (metadata.evidence !== undefined) {
    const highlightCount = Array.isArray(data.highlights) ? data.highlights.length : 0;
    metadata.evidence = cleanEvidence(readEvidence(metadata), highlightCount);
  }
  if (metadata.details !== undefined) {
    metadata.details = cleanDetails(readDetails(metadata));
  }
  return { ...data, metadata } as T;
}
