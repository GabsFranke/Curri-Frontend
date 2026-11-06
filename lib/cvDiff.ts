import { produce } from "immer";

/** A line of a CV's content Curri rewrote, at a dotted path like `experience.0.highlights.2`. */
export interface CvFieldChange {
  path: string;
  /** The line's text before Curri's rewrite. */
  before: string;
  /** Curri's text, which the CV holds while the change is pending. */
  after: string;
}

type Container = Record<string, unknown> | unknown[];

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const join = (base: string, key: string | number) => (base ? `${base}.${key}` : String(key));

/**
 * The lines Curri rewrote between two versions of a CV's content: strings
 * that had text before and read differently now. Objects are compared key by
 * key, never by their `id`. List items are matched by their `id`, or by
 * position when the items have no ids and the list kept its length. New
 * items, removed items and fields that were empty are not rewrites. Each
 * path names the line in the new version.
 */
export function rewrittenLines(before: unknown, after: unknown, base = ""): CvFieldChange[] {
  if (typeof before === "string" && typeof after === "string") {
    return before.trim() && after.trim() && before !== after ? [{ path: base, before, after }] : [];
  }

  if (Array.isArray(before) && Array.isArray(after)) {
    if (after.some((item) => itemId(item) !== null)) {
      const earlier = new Map(before.map((item) => [itemId(item), item]));
      return after.flatMap((item, index) => {
        const id = itemId(item);
        return id !== null && earlier.has(id) ? rewrittenLines(earlier.get(id), item, join(base, index)) : [];
      });
    }
    if (before.length !== after.length) return [];
    return after.flatMap((item, index) => rewrittenLines(before[index], item, join(base, index)));
  }

  if (isPlainObject(before) && isPlainObject(after)) {
    return Object.keys(after)
      .filter((key) => key !== "id")
      .flatMap((key) => rewrittenLines(before[key], after[key], join(base, key)));
  }

  return [];
}

/** The `id` of a list item, or null for an item without one. */
function itemId(item: unknown): string | null {
  if (!isPlainObject(item)) return null;
  return typeof item.id === "string" || typeof item.id === "number" ? String(item.id) : null;
}

/** True when the content has some text (a string that is not blank), `id` keys aside. */
export function hasText(value: unknown): boolean {
  if (typeof value === "string") return value.trim() !== "";
  if (Array.isArray(value)) return value.some(hasText);
  if (isPlainObject(value)) return Object.entries(value).some(([key, item]) => key !== "id" && hasText(item));
  return false;
}

const segments = (path: string) => path.split(".").map((part) => (/^\d+$/.test(part) ? Number(part) : part));

/** The value at a dotted path, or undefined. */
export function getAtPath(source: unknown, path: string): unknown {
  return segments(path).reduce<unknown>((current, key) => {
    if (typeof current !== "object" || current === null) return undefined;
    return (current as Record<string | number, unknown>)[key];
  }, source);
}

const UNSAFE_KEYS = new Set<string | number>(["__proto__", "constructor", "prototype"]);

/** A key the object does not hold itself, but inherits (`hasOwnProperty`, `toString`). Writing there reaches built-ins. */
const isInherited = (container: object, key: string | number) => key in container && !Object.hasOwn(container, key);

/**
 * A copy of `source` with `value` at `path`. Undefined removes the field
 * (an array item is spliced out); missing parents are created. A path through
 * `__proto__`, `constructor`, `prototype` or an inherited name changes nothing.
 */
export function setAtPath<T extends object>(source: T, path: string, value: unknown): T {
  const keys = segments(path);
  if (keys.some((key) => UNSAFE_KEYS.has(key))) return source;
  return produce(source, (draft) => {
    let parent = draft as unknown as Container;
    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i];
      const record = parent as Record<string | number, unknown>;
      if (isInherited(record, key)) return;
      if (typeof record[key] !== "object" || record[key] === null) {
        record[key] = typeof keys[i + 1] === "number" ? [] : {};
      }
      parent = record[key] as Container;
    }
    const last = keys[keys.length - 1];
    if (isInherited(parent, last)) return;
    if (value === undefined) {
      if (Array.isArray(parent) && typeof last === "number") parent.splice(last, 1);
      else delete (parent as Record<string | number, unknown>)[last];
    } else {
      (parent as Record<string | number, unknown>)[last] = value;
    }
  });
}
