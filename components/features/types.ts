import type { FaqItem } from "@/components/public";

/** A link with its text. */
export interface FeatureLink {
  label: string;
  href: string;
}

/** One of the three numbered steps. */
export interface FeatureStep {
  title: string;
  /** One sentence. */
  text: string;
}

/**
 * The page's one concrete example: what goes in (a posting requirement, a
 * profile entry, a request) and what Curri makes of it, drawn on CV paper.
 */
export interface FeatureExample {
  eyebrow: string;
  title: string;
  /** One sentence under the title. */
  text: string;
  input: {
    /** The panel's label ("From the posting"). */
    label: string;
    /** The input's lines, one per row. */
    lines: string[];
  };
  output: {
    /** The paper's label ("Your tailored CV"). */
    label: string;
    /** A small heading on the paper (a section or role name). */
    heading: string;
    text: string;
    /** Phrases of `text` marked with the highlighter. */
    marks: string[];
  };
}

/** A blog post shown under "Related reading". */
export interface RelatedPost {
  slug: string;
  title: string;
  excerpt: string;
}

/** What search engines and share cards read about a feature page; the same plain facts as its text. */
export interface FeatureSeo {
  /** The page's path, also its canonical URL on curri-ai.com. */
  path: string;
  /** The page title, without " | Curri" (the root layout's title template adds it). */
  title: string;
  /** About 150 characters. */
  description: string;
  /** What the structured data lists the page's features as. */
  featureList: string[];
}

/** Everything one feature page shows, apart from its product visual. */
export interface FeatureContent {
  seo: FeatureSeo;
  /** The small label drawn inside the h1, above the title; left out where the title is the search phrase itself (/templates). */
  eyebrow?: string;
  title: string;
  lede: string;
  /** The link next to "Start free". */
  secondary: FeatureLink;
  stepsTitle: string;
  steps: [FeatureStep, FeatureStep, FeatureStep];
  example: FeatureExample;
  /** The longer read under the example: how the feature works, in a few short sections. Left out where a page has none. */
  details?: FeatureDetails;
  /** Words that pick related blog posts (matched at the start of words in a post's title, excerpt and slug). */
  blogKeywords: string[];
  faqTitle: string;
  /** Shown exactly as given, and the same strings go to the FAQ structured data. */
  faqs: FaqItem[];
  ctaTitle: string;
}

/** A feature page's "In detail" section: a title (h2), then sections with an h3 and their paragraphs. */
export interface FeatureDetails {
  title: string;
  sections: { title: string; paragraphs: string[] }[];
}

/** One public feature page as the other pages link to it: its name, one sentence, its path. */
export interface FeaturePageLink {
  title: string;
  text: string;
  href: string;
}

/** A template on the public page (`GET /public/templates`): its images are site-relative paths the Next server rewrites. */
export interface PublicTemplate {
  id: string;
  /** The seed key. */
  key: string;
  name: string;
  description: string | null;
  /** The style names. */
  styles: string[];
  has_photo_spot: boolean;
  /** The card image. */
  card: string;
  /** The first page images; fewer than two until they are generated. */
  pages: string[];
}

/** The public templates, newest first, and how many qualify in all. */
export interface PublicTemplates {
  data: PublicTemplate[];
  total: number;
}

/** The parts of Curri the features tour walks through, in order; each names its band's anchor and its visual. */
export type TourBandId = "profile" | "tailoring" | "templates" | "jobs" | "applications" | "coaching";

/** One band of the features tour: a part of Curri, a few facts about it and where to read more. */
export interface TourBand {
  id: TourBandId;
  /** The short name in the hero's index, also the band's eyebrow. */
  label: string;
  title: string;
  /** Two sentences at most. */
  text: string;
  /** Two or three short facts, shown as a list. */
  facts: string[];
  /** Where to read more; the first is the band's main link. */
  links: FeatureLink[];
}

/** The features overview as a tour: the hero's words, then one band per part of Curri. */
export interface TourContent {
  seo: FeatureSeo;
  eyebrow: string;
  title: string;
  lede: string;
  /** Words that pick related blog posts, as on a feature page. */
  blogKeywords: string[];
  faqTitle: string;
  /** Shown exactly as given, and the same strings go to the FAQ structured data. */
  faqs: FaqItem[];
  ctaTitle: string;
  bands: TourBand[];
}
