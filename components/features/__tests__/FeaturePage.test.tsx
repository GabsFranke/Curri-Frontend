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
import { featurePages } from "@/app/[locale]/features/__tests__/englishContent.harness";
import FeaturePage from "../FeaturePage";
import { RealTemplatesVisual, TemplatesVisual } from "../visuals";
import { MAX_RELATED_POSTS, pickRelatedPosts } from "../pickRelatedPosts";
import type { FeatureContent, FeatureDetails, PublicTemplate, RelatedPost } from "../types";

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

const DETAILS: FeatureDetails = {
  title: "How the sample works.",
  sections: [
    { title: "First part", paragraphs: ["First paragraph.", "Second paragraph."] },
    { title: "Second part", paragraphs: ["Only paragraph."] },
  ],
};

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
      "Other features",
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
});

describe("FeaturePage details", () => {
  it("shows the in detail section between the example and the related reading", () => {
    renderUi(<FeaturePage content={{ ...CONTENT, details: DETAILS }} visual={null} relatedPosts={POSTS} />);

    expect(sectionTitles()).toEqual([
      CONTENT.stepsTitle,
      CONTENT.example.title,
      DETAILS.title,
      "Related reading",
      CONTENT.faqTitle,
      "Other features",
      CONTENT.ctaTitle,
    ]);
    const details = screen.getByRole("region", { name: DETAILS.title });
    expect(within(details).getByText("In detail")).toBeInTheDocument();
    expect(within(details).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "First part",
      "Second part",
    ]);
    ["First paragraph.", "Second paragraph.", "Only paragraph."].forEach((text) =>
      expect(within(details).getByText(text)).toBeInTheDocument()
    );
  });

  it("leaves the section out when the page has no details", () => {
    renderUi(<FeaturePage content={CONTENT} visual={null} relatedPosts={[]} />);

    expect(screen.queryByText("In detail")).not.toBeInTheDocument();
  });
});

describe("FeaturePage other features", () => {
  it("links every other page in order and not the current one", () => {
    renderUi(<FeaturePage content={{ ...CONTENT, seo: { ...CONTENT.seo, path: "/templates" } }} visual={null} relatedPosts={[]} />);

    const section = screen.getByRole("region", { name: "Other features" });
    expect(within(section).getByText("More from Curri")).toBeInTheDocument();
    const others = featurePages.filter((page) => page.href !== "/templates");
    expect(others).toHaveLength(featurePages.length - 1);
    const links = within(section).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(others.map((page) => page.href));
    expect(within(section).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual(
      others.map((page) => page.title)
    );
    others.forEach((page) => expect(within(section).getByText(page.text)).toBeInTheDocument());
    expect(within(section).getAllByText("Read more")).toHaveLength(others.length);
  });

  it("lists every page when the current one is not among them", () => {
    renderUi(<FeaturePage content={CONTENT} visual={null} relatedPosts={[]} />);

    const section = screen.getByRole("region", { name: "Other features" });
    expect(within(section).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(
      featurePages.map((page) => page.href)
    );
  });
});

const breadcrumb = (container: HTMLElement) => {
  const script = Array.from(container.querySelectorAll('script[type="application/ld+json"]')).find((element) =>
    element.innerHTML.includes("BreadcrumbList")
  );
  return { script, data: JSON.parse(script?.innerHTML ?? "{}") };
};

describe("FeaturePage breadcrumb data", () => {
  it("lists Home, Features and the page for a path under /features", () => {
    const content = { ...CONTENT, seo: { ...CONTENT.seo, path: "/features/job-search" } };
    const { container } = renderUi(<FeaturePage content={content} visual={null} relatedPosts={[]} />);

    const { data } = breadcrumb(container);
    expect(data["@type"]).toBe("BreadcrumbList");
    expect(data.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Home", item: "https://curri-ai.com" },
      { "@type": "ListItem", position: 2, name: "Features", item: "https://curri-ai.com/features" },
      { "@type": "ListItem", position: 3, name: "Job search", item: "https://curri-ai.com/features/job-search" },
    ]);
  });

  it("lists Home and Templates for /templates", () => {
    const content = { ...CONTENT, seo: { ...CONTENT.seo, path: "/templates" } };
    const { container } = renderUi(<FeaturePage content={content} visual={null} relatedPosts={[]} />);

    expect(breadcrumb(container).data.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Home", item: "https://curri-ai.com" },
      { "@type": "ListItem", position: 2, name: "Templates", item: "https://curri-ai.com/templates" },
    ]);
  });

  it("never lets a hostile title close the script tag", () => {
    const content = { ...CONTENT, seo: { ...CONTENT.seo, title: "</script><b>x</b>" } };
    const { container } = renderUi(<FeaturePage content={content} visual={null} relatedPosts={[]} />);

    const { script, data } = breadcrumb(container);
    expect(script?.innerHTML).not.toContain("</script");
    expect(data.itemListElement[2].name).toBe("</script><b>x</b>");
  });

  it("draws no visible breadcrumb", () => {
    renderUi(<FeaturePage content={CONTENT} visual={null} relatedPosts={[]} />);

    expect(screen.queryByRole("navigation", { name: /breadcrumb/i })).not.toBeInTheDocument();
  });
});

/** Whether each band after the hero, up to the last before the closing band, is on the alternate ground (`PublicSection alt` fills it and rules it above and below). */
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
    // Gallery (alt, its own), then steps, example, related, FAQ, other features: plain, alt, plain, alt, plain.
    expect(bandGrounds()).toEqual([true, false, true, false, true, false]);
  });

  it("leaves the alternation as it was without the band", () => {
    renderUi(<FeaturePage content={CONTENT} visual={null} relatedPosts={POSTS} />);

    // Steps, example, related, FAQ, other features: alt, plain, alt, plain, alt.
    expect(bandGrounds()).toEqual([true, false, true, false, true]);
  });

  it("keeps alternating with the details and without the related posts", () => {
    renderUi(<FeaturePage content={{ ...CONTENT, details: DETAILS }} visual={null} relatedPosts={[]} />);

    // Steps, example, details, FAQ, other features.
    expect(bandGrounds()).toEqual([true, false, true, false, true]);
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
