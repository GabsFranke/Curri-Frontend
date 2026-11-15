/**
 * Sample data of the hero scene (demo persona Maya Patel). In the strings,
 * `{key:text}` marks a keyword: lit in the posting, highlighted in the CV.
 */

import type { MarketingT } from "./marketingT";

export interface SampleCv {
  title: string;
  summary: string;
  bullets: [string, string, string];
  skills: string;
}

export interface SampleJob {
  company: string;
  tile: string;
  meta: string;
  title: string;
  /** Keywords the base CV already covers. */
  base: number;
  /** Keywords the posting asks for. */
  total: number;
  requirements: string[];
  cv: SampleCv;
}

/** What each sample job's coverage counter does; its words are in the `marketing` messages (`landing.scene.jobs`, in this order). */
const JOB_FACTS = [
  { company: "Bloom Health Tech", tile: "B", base: 2, total: 6 },
  { company: "Ledgerline", tile: "L", base: 4, total: 6 },
  { company: "OpenShelf", tile: "O", base: 1, total: 5 },
] as const;

interface JobMessages {
  meta: string;
  title: string;
  requirements: string[];
  cv: SampleCv;
}

/** The scene's sample: the base CV and the three jobs, their words read from the messages as raw text (keyword marks stay). */
export function heroSample(t: MarketingT): { baseCv: SampleCv; jobs: SampleJob[] } {
  const jobs = t.raw("landing.scene.jobs") as JobMessages[];
  return {
    baseCv: t.raw("landing.scene.baseCv") as SampleCv,
    jobs: JOB_FACTS.map((facts, index) => ({ ...facts, ...jobs[index] })),
  };
}

export interface Segment {
  text: string;
  /** Set on a keyword. */
  key?: string;
}

/** A sample string split into plain text and keywords. */
export function toSegments(source: string): Segment[] {
  const segments: Segment[] = [];
  let index = 0;
  for (const match of source.matchAll(/\{(\w+):([^}]+)\}/g)) {
    if (match.index > index) segments.push({ text: source.slice(index, match.index) });
    segments.push({ text: match[2], key: match[1] });
    index = match.index + match[0].length;
  }
  if (index < source.length) segments.push({ text: source.slice(index) });
  return segments;
}

/** The keywords of a sample string, in order. */
export const keysOf = (source: string): string[] =>
  toSegments(source).flatMap((segment) => (segment.key ? [segment.key] : []));
