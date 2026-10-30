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

/** A feature page in the overview's grid. */
export interface FeatureCard {
  title: string;
  text: string;
  href: string;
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

/** Everything one feature page shows, apart from its product visual. */
export interface FeatureContent {
  eyebrow: string;
  title: string;
  lede: string;
  /** The link next to "Start free". */
  secondary: FeatureLink;
  /** The overview's grid of the four feature pages; left out on a feature page. */
  cards?: { title: string; items: FeatureCard[] };
  stepsTitle: string;
  steps: [FeatureStep, FeatureStep, FeatureStep];
  example: FeatureExample;
  /** Words that pick related blog posts (matched at the start of words in a post's title, excerpt and slug). */
  blogKeywords: string[];
  faqTitle: string;
  /** Shown exactly as given, and the same strings go to the FAQ structured data. */
  faqs: FaqItem[];
  ctaTitle: string;
}
