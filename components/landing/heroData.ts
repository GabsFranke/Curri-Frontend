/**
 * Sample data of the hero scene (demo persona Maya Patel). In the strings,
 * `{key:text}` marks a keyword: lit in the posting, highlighted in the CV.
 */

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
  /** What Curri says once it has written the CV, in the home page's sample session. */
  note: string;
}

export const BASE_CV: SampleCv = {
  title: "Junior Frontend Developer",
  summary:
    "Enthusiastic junior frontend developer with 1.5 years of experience building responsive web applications.",
  bullets: [
    "Developed 5+ client websites in React from Figma designs",
    "Improved website load times by 30% through image optimization",
    "Created reusable component library used across 3 client projects",
  ],
  skills: "JavaScript · React · HTML5 · CSS3 · Git",
};

export const SAMPLE_JOBS: SampleJob[] = [
  {
    company: "Bloom Health Tech",
    tile: "B",
    meta: "Remote (US) · Full time",
    title: "Junior Frontend Engineer",
    base: 2,
    total: 6,
    requirements: [
      "1+ years with {react:React} and {ts:TypeScript}",
      "Accessible UI that meets {wcag:WCAG 2.1 AA}",
      "Build from {figma:Figma} with our designers",
      "Help grow our {ds:design system}",
      "Care about {perf:performance}",
    ],
    cv: {
      title: "Junior Frontend Engineer",
      summary:
        "Frontend developer with 1.5 years building accessible {react:React} and {ts:TypeScript} interfaces from {figma:Figma} designs.",
      bullets: [
        "Brought client sites to {wcag:WCAG 2.1 AA} with accessible React components",
        "Built a reusable component library, a small {ds:design system} shared by 3 client projects",
        "{perf:Performance}: cut load times 30% with image optimization and lazy loading",
      ],
      skills: "React · TypeScript · Web Accessibility · Figma · Tailwind CSS",
    },
    note: "Done. I led with accessibility and the component library, since the posting asks for both.",
  },
  {
    company: "Ledgerline",
    tile: "L",
    meta: "New York, NY · Hybrid",
    title: "UI Engineer",
    base: 4,
    total: 6,
    requirements: [
      "{react:React} and {tw:Tailwind CSS} in production",
      "Turn {figma:Figma} specs into precise UI",
      "{resp:Responsive} layouts on every screen",
      "Comfortable with {cr:code reviews} and Git",
      "Experience with a {cl:component library}",
    ],
    cv: {
      title: "UI Engineer",
      summary:
        "UI developer with a graphic design degree, building production UI in {react:React} and {tw:Tailwind CSS} from {figma:Figma} specs.",
      bullets: [
        "Shipped 5+ {resp:responsive} client sites from Figma at 95% design accuracy",
        "Grew a reusable {cl:component library} used across 3 client projects",
        "Raised code quality through {cr:code reviews} with senior developers",
      ],
      skills: "React · Tailwind CSS · Figma · Sass/SCSS · Git",
    },
    note: "Done. I moved your design background and Figma work up front, since this role is UI-heavy.",
  },
  {
    company: "OpenShelf",
    tile: "O",
    meta: "Remote · Full time",
    title: "Frontend Developer, Accessibility",
    base: 1,
    total: 5,
    requirements: [
      "Deep knowledge of {wcag:WCAG 2.1 AA}",
      "Semantic {html:HTML5} and CSS",
      "Styles written in {sass:Sass}",
      "Track quality with {lh:Lighthouse}",
      "Ship features in a {team:small team}",
    ],
    cv: {
      title: "Frontend Developer, Accessibility",
      summary:
        "Frontend developer focused on accessible, fast interfaces built with semantic {html:HTML5}, {sass:Sass} and React.",
      bullets: [
        "Brought client sites to {wcag:WCAG 2.1 AA} compliance",
        "Built ArtConnect in a {team:team of 4}, scoring 95+ on {lh:Lighthouse}",
        "Cut load times 30% with lazy loading and image optimization",
      ],
      skills: "HTML5 · CSS3 · Sass/SCSS · Web Accessibility · React",
    },
    note: "Done. Accessibility and your Lighthouse results come first, since they are the core of this role.",
  },
];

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
