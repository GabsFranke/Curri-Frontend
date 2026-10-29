import { produce } from "immer";
import isEqual from "lodash/isEqual";

/** One field of a CV's content that changed, at a dotted path like `experience.0.highlights.2`. */
export interface CvFieldChange {
  path: string;
  /** Undefined when the field was added. */
  before: unknown;
  /** Undefined when the field was removed. */
  after: unknown;
}

type Container = Record<string, unknown> | unknown[];

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const join = (base: string, key: string | number) => (base ? `${base}.${key}` : String(key));

/**
 * The fields that differ between two versions of a CV's content, down to
 * the smallest changed value: objects are compared key by key, and arrays of
 * the same length index by index, so a rewritten bullet is one change at its
 * own path. An array whose length changed (an item added, removed or moved)
 * is one change for the whole array, since its indexes no longer line up.
 */
export function diffContent(before: unknown, after: unknown, base = ""): CvFieldChange[] {
  if (isEqual(before, after)) return [];

  if (isPlainObject(before) && isPlainObject(after)) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    return [...keys].flatMap((key) => diffContent(before[key], after[key], join(base, key)));
  }

  if (Array.isArray(before) && Array.isArray(after) && before.length === after.length) {
    return before.flatMap((item, index) => diffContent(item, after[index], join(base, index)));
  }

  return [{ path: base, before, after }];
}

/** True when `path` is `base` or a field inside it. */
export const isWithinPath = (path: string, base: string) => path === base || path.startsWith(`${base}.`);

const segments = (path: string) => path.split(".").map((part) => (/^\d+$/.test(part) ? Number(part) : part));

/** The value at a dotted path, or undefined. */
export function getAtPath(source: unknown, path: string): unknown {
  return segments(path).reduce<unknown>((current, key) => {
    if (typeof current !== "object" || current === null) return undefined;
    return (current as Record<string | number, unknown>)[key];
  }, source);
}

/**
 * A copy of `source` with `value` at `path`. Undefined removes the field
 * (an array item is spliced out); missing parents are created.
 */
export function setAtPath<T extends object>(source: T, path: string, value: unknown): T {
  const keys = segments(path);
  return produce(source, (draft) => {
    let parent = draft as unknown as Container;
    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i];
      const record = parent as Record<string | number, unknown>;
      if (typeof record[key] !== "object" || record[key] === null) {
        record[key] = typeof keys[i + 1] === "number" ? [] : {};
      }
      parent = record[key] as Container;
    }
    const last = keys[keys.length - 1];
    if (value === undefined) {
      if (Array.isArray(parent) && typeof last === "number") parent.splice(last, 1);
      else delete (parent as Record<string | number, unknown>)[last];
    } else {
      (parent as Record<string | number, unknown>)[last] = value;
    }
  });
}

/** A changed value as one line of text: strings as they are, entries as their text joined. */
export function changeText(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  const values = Array.isArray(value) ? value : Object.values(value as Record<string, unknown>);
  return values.map(changeText).filter(Boolean).join(" · ");
}
