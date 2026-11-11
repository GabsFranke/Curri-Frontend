/**
 * The feature pages' template: its sections in order, the FAQ structured data
 * matching the visible FAQ, the related posts section, the templates visual
 * and the related post picker.
 */

import React from "react";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { BlogPostSummary } from "@/types/blog.types";
import { PublicSection, START_FREE_LABEL } from "@/components/public";
import FeaturePage from "../FeaturePage";
import { RealTemplatesVisual, TemplatesVisual } from "../visuals";
import { MAX_RELATED_POSTS, pickRelatedPosts } from "../pickRelatedPosts";
import type { FeatureContent, PublicTemplate, RelatedPost } from "../types";

const theme = createAppTheme("dark");
const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

const CONTENT: FeatureContent = {
  seo: { path: "/features/sample", title: "Sample feature", description: "A sample description.", featureList: ["Sample"] },
  eyebrow: "Sample feature",
  title: "A sample hero title.",
  lede: "A sample lede.",
  secondary: { label: "All features", href: "/features" },
  stepsTitle: "Sample steps.",
  steps: [
    { title: "First step", text: "Does the first thing." },
    { title: "Second step", text: "Does the second thing." },
    { title: "Third step", text: "Does the third thing." },
  ],
  example: {
    eyebrow: "Example",
    title: "A sample example.",
    text: "What goes in and what comes out.",
    input: { label: "From the posting", lines: ["Must have: React"] },
    output: { label: "Your tailored CV", heading: "Experience", text: "Built screens in React.", marks: ["React"] },
  },
  blogKeywords: ["sample"],
  faqTitle: "Sample questions.",
  faqs: [
    { question: "Is it free to start?", answer: "Yes, with $5 of credit." },
    { question: "Can I edit it?", answer: "Yes. Edit any section directly." },
  ],
  ctaTitle: "Sample closing title.",
};

const POSTS: RelatedPost[] = [
  { slug: "ats-explained", title: "ATS, Explained", excerpt: "What an applicant tracking system does." },
  { slug: "choosing-a-resume-template", title: "Choosing a Resume Template", excerpt: "Pick one for the reader." },
];

const sectionTitles = () =>
  screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);

describe("FeaturePage", () => {
  it("renders the hero, steps, example, related posts, FAQ and closing band in order", () => {
    renderUi(<FeaturePage content={CONTENT} visual={<div>Product visual</div>} relatedPosts={POSTS} />);

    expect(screen.getByRole("heading", { level: 1, name: `${CONTENT.eyebrow} ${CONTENT.title}` })).toBeInTheDocument();
    expect(screen.getByText("Product visual")).toBeInTheDocument();
    expect(sectionTitles()).toEqual([
      CONTENT.stepsTitle,
      CONTENT.example.title,
      "Related reading",
      CONTENT.faqTitle,
      CONTENT.ctaTitle,
    ]);

    const steps = screen.getByRole("region", { name: CONTENT.stepsTitle });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(3);
    expect(within(steps).getByText("Step 3")).toBeInTheDocument();

    const example = screen.getByRole("region", { name: CONTENT.example.title });
    expect(within(example).getByText("Must have: React")).toBeInTheDocument();
    expect(within(example).getByText("React", { selector: "mark" })).toBeInTheDocument();
  });

  it("points both calls to action at sign-up and links the secondary page", () => {
    renderUi(<FeaturePage content={CONTENT} visual={null} relatedPosts={[]} />);

    const starts = screen.getAllByRole("link", { name: START_FREE_LABEL });
    expect(starts).toHaveLength(2);
    starts.forEach((link) => expect(link).toHaveAttribute("href", expect.stringContaining("screen_hint=signup")));
    expect(START_FREE_LABEL).toBe("Start free with $5 credit");
    expect(screen.getByRole("link", { name: /All features/ })).toHaveAttribute("href", "/features");
  });

  it("emits FAQ structured data with exactly the visible questions and answers", () => {
    const { container } = renderUi(<FeaturePage content={CONTENT} visual={null} relatedPosts={[]} />);

    const script = container.querySelector('script[type="application/ld+json"]');
    const data = JSON.parse(script?.innerHTML ?? "{}");
    const structured = data.mainEntity.map((entry: { name: string; acceptedAnswer: { text: string } }) => ({
      question: entry.name,
      answer: entry.acceptedAnswer.text,
    }));
    expect(data["@type"]).toBe("FAQPage");
    expect(structured).toEqual(CONTENT.faqs);

    const faq = screen.getByRole("region", { name: CONTENT.faqTitle });
    const visible = Array.from(faq.querySelectorAll("details")).map((item) => ({
      question: item.querySelector("summary")?.textContent,
      answer: item.querySelector("p")?.textContent,
    }));
    expect(visible).toEqual(structured);
  });

  it("links each related post to the blog", () => {
    renderUi(<FeaturePage content={CONTENT} visual={null} relatedPosts={POSTS} />);

    const related = screen.getByRole("region", { name: "Related reading" });
    expect(within(related).getByRole("link", { name: /ATS, Explained/ })).toHaveAttribute("href", "/blog/ats-explained");
    expect(within(related).getAllByRole("link")).toHaveLength(2);
  });

  it("leaves the related posts section out when no post matches", () => {
    renderUi(<FeaturePage content={CONTENT} visual={null} relatedPosts={[]} />);

    expect(screen.queryByRole("heading", { name: "Related reading" })).not.toBeInTheDocument();
  });

  it("shows the overview's feature cards only when given", () => {
    const cards = {
      title: "Four parts.",
      items: [{ title: "Resume builder", text: "Import a PDF.", href: "/features/resume-builder" }],
    };
    renderUi(<FeaturePage content={{ ...CONTENT, cards }} visual={null} relatedPosts={[]} />);

    const grid = screen.getByRole("region", { name: "Four parts." });
    expect(within(grid).getByRole("link", { name: /Resume builder/ })).toHaveAttribute("href", "/features/resume-builder");
  });
});

/** Whether each band after the hero, up to the FAQ, is on the alternate ground (`PublicSection alt` fills it and rules it above and below). */
const bandGrounds = () =>
  Array.from(document.querySelectorAll("section"))
    .slice(1, -1)
    .map((section) => getComputedStyle(section).borderBlock !== "");

describe("FeaturePage afterHero", () => {
  it("puts the band right after the hero on the alternate ground and keeps the bands after it alternating", () => {
    renderUi(
      <FeaturePage
        content={CONTENT}
        visual={null}
        relatedPosts={POSTS}
        afterHero={
          <PublicSection alt labelledBy="Gallery">
            Gallery band
          </PublicSection>
        }
      />
    );

    const sections = Array.from(document.querySelectorAll("section")).map((section) => section.getAttribute("aria-labelledby"));
    expect(sections.slice(0, 3)).toEqual(["feature-title", "Gallery", "feature-steps-title"]);
    // Gallery (alt, its own), then steps, example, related, FAQ: plain, alt, plain, alt.
    expect(bandGrounds()).toEqual([true, false, true, false, true]);
  });

  it("leaves the alternation as it was without the band", () => {
    renderUi(<FeaturePage content={CONTENT} visual={null} relatedPosts={POSTS} />);

    // Steps, example, related, FAQ: alt, plain, alt, plain.
    expect(bandGrounds()).toEqual([true, false, true, false]);
  });
});

const PUBLIC_TEMPLATES: PublicTemplate[] = ["Classic Columnar", "Facet", "Sunrise Hills", "Fourth"].map((name, n) => ({
  id: `tpl-${n}`,
  key: `key-${n}`,
  name,
  description: null,
  styles: [],
  has_photo_spot: false,
  card: `/features/professional-templates/images/key-${n}/card.webp`,
  pages: [],
}));

describe("RealTemplatesVisual", () => {
  it("shows the first three templates as one labelled image, the middle one chosen", () => {
    renderUi(<RealTemplatesVisual templates={PUBLIC_TEMPLATES} />);

    const visual = screen.getByRole("img", { name: "The same CV in three templates: Classic Columnar, Facet and Sunrise Hills" });
    expect(within(visual).queryByText("Fourth")).not.toBeInTheDocument();
    expect(Array.from(visual.querySelectorAll("img")).map((image) => image.getAttribute("src"))).toEqual(
      PUBLIC_TEMPLATES.slice(0, 3).map((template) => template.card)
    );
  });
});

describe("TemplatesVisual", () => {
  it("renders as one labelled image", () => {
    renderUi(<TemplatesVisual />);

    expect(screen.getByRole("img", { name: /three templates/ })).toBeInTheDocument();
  });
});

describe("pickRelatedPosts", () => {
  const post = (slug: string, title: string, excerpt = ""): BlogPostSummary => ({
    slug,
    title,
    excerpt,
    description: "",
    coverImageUrl: null,
    coverImageAlt: null,
    publishedAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
  });

  it("ranks by matched keywords, keeps newest first among equals and leaves non-matches out", () => {
    const posts = [
      post("cover-letters", "Cover Letters"),
      post("ats-explained", "ATS, Explained"),
      post("tailor-for-ats", "Tailor your CV", "Get past the ATS."),
      post("whats-new", "What's new", "Stats and thats."),
    ];

    expect(pickRelatedPosts(posts, ["ats", "tailor"]).map((item) => item.slug)).toEqual([
      "tailor-for-ats",
      "ats-explained",
    ]);
  });

  it("returns at most three posts and none when nothing matches", () => {
    const posts = Array.from({ length: 5 }, (_, index) => post(`template-${index}`, `Template ${index}`));

    expect(pickRelatedPosts(posts, ["template"])).toHaveLength(MAX_RELATED_POSTS);
    expect(pickRelatedPosts(posts, ["interview"])).toEqual([]);
  });
});
