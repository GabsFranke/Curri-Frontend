import { format, isValid, parseISO } from "date-fns";
import type { FieldDefinition, SectionSchema } from "@/types/profile-schema.types";
import { factLabel, foldDetails, readEvidence, readMetadata, withMetadata } from "./profileMetadata";

/** Where each of a section's fields sits in an entry. */
export interface EntryLayout {
  /** The entry's name (job title, school, project ...). */
  title?: FieldDefinition;
  /** Shown after the title (company, degree, role ...). */
  subtitle?: FieldDefinition;
  /** The short fields in the line under the title: dates, location, links to the work ... */
  meta: FieldDefinition[];
  /** Paragraphs (description, summary). */
  body: FieldDefinition[];
  highlights?: FieldDefinition;
  links?: FieldDefinition;
  /** The section stores facts in `metadata`, so its highlights take evidence chips and it can take new facts. */
  hasMetadata: boolean;
}

/** Fields the system manages; never shown. */
const HIDDEN_FIELDS = new Set(["display_order", "displayOrder"]);
const META_TYPES = new Set(["text", "email", "phone", "url", "date", "number", "select"]);

export function entryLayout(schema: SectionSchema): EntryLayout {
  const fields = schema.fields.filter((field) => !HIDDEN_FIELDS.has(field.key));
  // Single sections (About Me, Skills Summary) have no entry name besides About Me's own.
  const texts = fields.filter((field) => field.type === "text");
  const [title, subtitle] = schema.type === "list" || schema.id === "aboutMe" ? texts : [];
  return {
    title,
    subtitle,
    meta: fields.filter((field) => META_TYPES.has(field.type) && field !== title && field !== subtitle),
    body: fields.filter((field) => field.type === "textarea" || field.type === "richText"),
    highlights: fields.find((field) => field.type === "highlights"),
    links: fields.find((field) => field.type === "links"),
    hasMetadata: fields.some((field) => field.type === "metadata"),
  };
}

const asText = (value: unknown): string =>
  value === undefined || value === null ? "" : typeof value === "string" ? value : String(value);

/** A date field's value as shown: the schema's own format, else "Aug 2023". */
export function formatDateValue(field: FieldDefinition, value: unknown): string {
  if (field.format) {
    try {
      return field.format(value);
    } catch {
      return asText(value);
    }
  }
  const text = asText(value);
  if (!text) return "";
  const date = parseISO(text);
  return isValid(date) ? format(date, "MMM yyyy") : text;
}

/** A field's value as one line of text. */
export function fieldText(field: FieldDefinition, value: unknown): string {
  if (field.type === "date") return value ? formatDateValue(field, value) : "";
  if (field.type === "select") return field.options?.find((option) => option.value === value)?.label ?? asText(value);
  return asText(value);
}

/** The entry's own name, "Frontend Developer, Bloom Health", or "" when it has none yet. */
export function entryName(schema: SectionSchema, data: Record<string, unknown> | undefined): string {
  const layout = entryLayout(schema);
  const separator = schema.id === "aboutMe" ? " " : ", ";
  return [layout.title, layout.subtitle]
    .map((field) => (field && data ? asText(data[field.key]).trim() : ""))
    .filter(Boolean)
    .join(separator);
}

/** What the entry is called in the chat, in confirms and in control names: its name, else the section's title. */
export function entryLabel(schema: SectionSchema, data: Record<string, unknown> | undefined): string {
  return entryName(schema, data) || schema.title;
}

/** Metadata keys that are not facts: evidence, edited under the highlights. */
export const OWN_METADATA_KEYS: readonly string[] = ["evidence"];

/** The entry's metadata as the page shows it: About Me's `details` rows read as plain facts (see {@link foldDetails}). */
export function entryMetadata(schema: SectionSchema, data: unknown): Record<string, unknown> {
  const metadata = readMetadata(data);
  return schema.id === "aboutMe" ? foldDetails(metadata) : metadata;
}

/**
 * A metadata value as one line of plain words, never JSON: a list is its items
 * joined with ", ", an object is its "Label: value" parts joined with "; " (an
 * object inside an object in parentheses), blanks dropped, anything else its
 * text.
 */
export function metadataText(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (Array.isArray(value)) return value.map(metadataText).filter(Boolean).join(", ");
  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, item]) => {
        const text = metadataText(item);
        const nested = typeof item === "object" && item !== null && !Array.isArray(item);
        return text ? `${factLabel(key)}: ${nested ? `(${text})` : text}` : "";
      })
      .filter(Boolean)
      .join("; ");
  }
  return String(value);
}

/** One line of an entry, for comparing a suggestion with the current version. */
export interface EntryLine {
  /** Stable across versions: the field, highlight, link, evidence or fact it shows. */
  id: string;
  /**
   * The part of the data it comes from, which a change is accepted or undone
   * by: a field's key (a highlight's evidence goes with the highlights), or
   * `meta:<key>` for any other metadata key.
   */
  unit: string;
  /** The field the line belongs to, e.g. "Key Achievements". */
  group: string;
  text: string;
}

/** What the lines that belong to no field are called ("Evidence", "Facts"): the site language's words, else English. */
export interface GroupNames {
  evidence: string;
  facts: string;
}
const ENGLISH_GROUPS: GroupNames = { evidence: "Evidence", facts: "Facts" };

/** Every non-empty value of an entry as lines, in the order the entry shows them. */
export function entryLines(schema: SectionSchema, data: Record<string, unknown> | undefined, names: GroupNames = ENGLISH_GROUPS): EntryLine[] {
  if (!data) return [];
  const layout = entryLayout(schema);
  const lines: EntryLine[] = [];
  const scalar = [layout.title, layout.subtitle, ...layout.meta, ...layout.body].filter(
    (field): field is FieldDefinition => Boolean(field)
  );
  for (const field of scalar) {
    const text = fieldText(field, data[field.key]).trim();
    if (text) lines.push({ id: `field:${field.key}`, unit: field.key, group: field.label, text });
  }
  if (layout.highlights) {
    const highlights = Array.isArray(data[layout.highlights.key]) ? (data[layout.highlights.key] as unknown[]) : [];
    highlights.forEach((highlight, index) => {
      const text = asText(highlight).trim();
      if (text) lines.push({ id: `highlight:${index}`, unit: layout.highlights!.key, group: layout.highlights!.label, text });
    });
  }
  if (layout.links) {
    const links = Array.isArray(data[layout.links.key]) ? (data[layout.links.key] as unknown[]) : [];
    links.forEach((link, index) => {
      const { key, value } = (link ?? {}) as { key?: unknown; value?: unknown };
      const text = [asText(key), asText(value)].filter(Boolean).join(": ");
      if (text) lines.push({ id: `link:${index}`, unit: layout.links!.key, group: layout.links!.label, text });
    });
  }
  const metadata = entryMetadata(schema, data);
  for (const entry of readEvidence(metadata)) {
    const text = [...entry.skills, ...(entry.metric ? [entry.metric] : [])].join(", ");
    const unit = layout.highlights?.key ?? "meta:evidence";
    if (text) lines.push({ id: `evidence:${entry.highlight}`, unit, group: names.evidence, text });
  }
  // Every other fact (technologies, team size ...) as "Label: value", About Me's details included.
  for (const [key, value] of Object.entries(metadata)) {
    const text = OWN_METADATA_KEYS.includes(key) ? "" : metadataText(value);
    if (text) lines.push({ id: `meta:${key}`, unit: `meta:${key}`, group: names.facts, text: `${factLabel(key)}: ${text}` });
  }
  return lines;
}

/** The lines that differ between two versions of an entry, and the fields they belong to. */
export function changedLines(
  schema: SectionSchema,
  before: Record<string, unknown> | undefined,
  after: Record<string, unknown> | undefined,
  names: GroupNames = ENGLISH_GROUPS
): { before: EntryLine[]; after: EntryLine[]; groups: string[] } {
  const beforeLines = entryLines(schema, before, names);
  const afterLines = entryLines(schema, after, names);
  const beforeById = new Map(beforeLines.map((line) => [line.id, line]));
  const afterById = new Map(afterLines.map((line) => [line.id, line]));
  const changed = (line: EntryLine, other: Map<string, EntryLine>) => other.get(line.id)?.text !== line.text;
  const removed = beforeLines.filter((line) => changed(line, afterById));
  const added = afterLines.filter((line) => changed(line, beforeById));
  const groups = [...new Set([...added, ...removed].map((line) => line.group))];
  return { before: removed, after: added, groups };
}

/** One part of the data a suggestion changes ({@link EntryLine.unit}), with its lines; accepted or undone on its own. */
export interface ChangedUnit {
  unit: string;
  before: EntryLine[];
  after: EntryLine[];
  groups: string[];
}

/** The changes between two versions, one per part of the data, in the order the entry shows them. */
export function changedUnits(
  schema: SectionSchema,
  before: Record<string, unknown> | undefined,
  after: Record<string, unknown> | undefined,
  names: GroupNames = ENGLISH_GROUPS
): ChangedUnit[] {
  const changes = changedLines(schema, before, after, names);
  const units = [...new Set([...changes.after, ...changes.before].map((line) => line.unit))];
  return units.map((unit) => {
    const own = (lines: EntryLine[]) => lines.filter((line) => line.unit === unit);
    return {
      unit,
      before: own(changes.before),
      after: own(changes.after),
      groups: [...new Set([...own(changes.after), ...own(changes.before)].map((line) => line.group))],
    };
  });
}

/** `to` with one unit ({@link EntryLine.unit}) taken from `from`: a field (the highlights bring their evidence) or a metadata key. */
export function withUnit(
  schema: SectionSchema,
  to: Record<string, unknown>,
  from: Record<string, unknown>,
  unit: string
): Record<string, unknown> {
  const take = (target: Record<string, unknown>, source: Record<string, unknown>, key: string) => {
    if (key in source) target[key] = source[key];
    else delete target[key];
  };
  const next = { ...to };
  const isMeta = unit.startsWith("meta:");
  const metaKey = isMeta ? unit.slice("meta:".length) : unit === entryLayout(schema).highlights?.key ? "evidence" : null;
  if (!isMeta) take(next, from, unit);
  if (metaKey === null) return next;
  const metadata = { ...entryMetadata(schema, next) };
  take(metadata, entryMetadata(schema, from), metaKey);
  return withMetadata(next, metadata);
}
