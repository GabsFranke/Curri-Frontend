import type { StyleVariables } from "@/types/style.types";

/*
 * The static files the home page's sample session reads from
 * `public/landing-sample/`, written by the backend's `npm run landing:samples`.
 * They are the only requests the sample makes.
 */

/** One of Curri's CV writes, in order: the tool it calls, its row's text and its input (with `user_facing_msg`). */
export interface SampleWrite {
  tool: string;
  label: string;
  input: Record<string, unknown>;
}

/** `/landing-sample/<persona>.json`, and `/landing-sample/<locale>/<persona>.json` for a language but English. */
export interface PersonaFile {
  persona: string;
  name: string;
  /** The portrait as a data URI. */
  photo: string;
  /** Stands for the photo in the frames. */
  photoToken: string;
  /** The persona's own template first, then the Design tab's others. */
  templates: Array<{ slug: string; name: string }>;
  writes: SampleWrite[];
}

/** `/landing-sample/<persona>/<slug>.json`, and under `<locale>/` the same way. */
export interface TemplateFile {
  slug: string;
  name: string;
  styleVariables: StyleVariables;
  css: string;
  /** `writes.length + 1` pages of the CV: frame 0 is empty, frame k has the first k writes. */
  frames: string[];
}

const BASE = "/landing-sample";

/** Where a locale's files are: English at the base, the other languages in a folder of their own. */
const baseOf = (locale: string) => (locale === "en" ? BASE : `${BASE}/${locale}`);

/** Page 1 of the finished CV, 600 px wide: the Design tab's tile and the CV view's placeholder. */
export const thumbnailUrl = (persona: string, slug: string, locale = "en") => `${baseOf(locale)}/${persona}/${slug}.webp`;

const cache = new Map<string, Promise<unknown>>();

/** Reads a file once; a failed read is forgotten so a later call tries again. */
function load<T>(url: string): Promise<T> {
  let pending = cache.get(url) as Promise<T> | undefined;
  if (!pending) {
    pending = fetch(url).then((response) => {
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      return response.json() as Promise<T>;
    });
    pending.catch(() => cache.delete(url));
    cache.set(url, pending);
  }
  return pending;
}

export const loadPersona = (persona: string, locale = "en") => load<PersonaFile>(`${baseOf(locale)}/${persona}.json`);

export const loadTemplate = (persona: string, slug: string, locale = "en") => load<TemplateFile>(`${baseOf(locale)}/${persona}/${slug}.json`);

/** Forgets every file read (for tests). */
export const clearSampleFiles = () => cache.clear();

/** The page the CV has after `index` writes, with the portrait in place of its token (the frame only allows data: images). */
export const frameHtml = (template: TemplateFile, persona: PersonaFile, index: number): string =>
  (template.frames[Math.min(index, template.frames.length - 1)] ?? "").split(persona.photoToken).join(persona.photo);
