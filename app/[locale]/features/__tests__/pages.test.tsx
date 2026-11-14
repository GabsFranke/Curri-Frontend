/**
 * The features overview is the tour: its hero, one band per part of Curri with
 * the app's own components as the visual, the related reading, the FAQ with its
 * structured data and the closing call to action. Each feature page headlines
 * with its product visual: the import widget, or one of the tour's visuals on
 * the ATS, coaching, job search and application tracker pages.
 * The templates page's hero is tested with that page (`app/templates`).
 */

import React from "react";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { PublicTemplate, RelatedPost } from "@/components/features/types";
import { START_FREE_LABEL } from "@/components/public";
import { fetchBoardStats, fetchNewestBoardJobs } from "@/lib/jobs/publicJobsServer";
import { fetchAllPublicTemplates } from "@/lib/templates/publicTemplatesServer";
import type { BoardStats, FeedItem } from "@/types/jobs.types";
import { applicationTrackerContent, jobSearchContent, tourContent } from "./englishContent.harness";
import { loadRelatedPosts } from "../loadRelatedPosts";
import FeaturesPage, { generateMetadata, revalidate } from "../page";
import AtsOptimizationPage from "../ats-optimization/page";
import ApplicationTrackerPage, {
  generateMetadata as applicationTrackerMetadata,
  revalidate as applicationTrackerRevalidate,
} from "../application-tracker/page";
import CareerCoachingPage from "../career-coaching/page";
import JobSearchPage, { generateMetadata as jobSearchMetadata, revalidate as jobSearchRevalidate } from "../job-search/page";
import ResumeBuilderPage from "../resume-builder/page";

jest.mock("../loadRelatedPosts", () => ({ loadRelatedPosts: jest.fn() }));
jest.mock("@/lib/templates/publicTemplatesServer", () => ({ fetchAllPublicTemplates: jest.fn() }));
jest.mock("@/lib/jobs/publicJobsServer", () => ({ fetchNewestBoardJobs: jest.fn(), fetchBoardStats: jest.fn() }));
jest.mock("@/lib/markdown/MarkdownRenderer", () => ({
  __esModule: true,
  default: ({ content }: { content: string }) => <div data-testid="markdown">{content}</div>,
}));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => ({ getAttachmentUrl: jest.fn() }) }));

const mockRelated = loadRelatedPosts as jest.Mock;
const mockTemplates = fetchAllPublicTemplates as jest.Mock;
const mockJobs = fetchNewestBoardJobs as jest.Mock;
const mockStats = fetchBoardStats as jest.Mock;

const theme = createAppTheme("dark");

const renderPage = async (Page: () => Promise<React.ReactElement>) =>
  render(<ThemeProvider theme={theme}>{await Page()}</ThemeProvider>);

const template = (n: number, styles: string[] = []): PublicTemplate => ({
  id: `tpl-${n}`,
  key: `key-${n}`,
  name: `Template ${n}`,
  description: null,
  styles,
  has_photo_spot: false,
  card: `/features/professional-templates/images/key-${n}/card.webp`,
  pages: [],
});

const job = (id: string): FeedItem =>
  ({
    postingId: `posting-${id}`,
    job: {
      id,
      source: "greenhouse",
      title: `Frontend Engineer ${id}`,
      company: `Company ${id}`,
      description: "",
      url: "https://jobs.example.com/apply",
      location: "Remote",
      postedDate: "2026-10-27T00:00:00.000Z",
      descriptionComplete: false,
    },
    state: "new",
    isNew: true,
    isStale: false,
    match: null,
    scoreOutdated: false,
    outdatedReason: null,
    requirements: null,
  }) as unknown as FeedItem;

const stats: BoardStats = { jobs: 21509, companies: 1966, checkedAt: null, computedAt: "2026-11-01T00:00:00.000Z" };

const POSTS: RelatedPost[] = [
  { slug: "ats-explained", title: "ATS, Explained", excerpt: "What an applicant tracking system does." },
];

beforeEach(() => {
  mockRelated.mockResolvedValue([]);
  mockTemplates.mockResolvedValue([template(0), template(1), template(2, ["3D"]), template(3)]);
  mockJobs.mockResolvedValue([job("a"), job("b"), job("c")]);
  mockStats.mockResolvedValue(stats);
});

/** The route params of an English request, which `generateMetadata` reads the locale from. */
const englishParams = { params: Promise.resolve({ locale: "en" }) };

const bandIds = tourContent.bands.map((band) => band.id);

/** The page's own sections in order (not the ones inside a visual), whether each is on the alternate ground. */
const grounds = (container: HTMLElement) =>
  Array.from(container.children)
    .filter((element) => element.tagName === "SECTION")
    .map((section) => getComputedStyle(section).borderBlock !== "");

describe("features overview", () => {
  it("is kept for five minutes and takes its metadata from the tour's content", async () => {
    const metadata = await generateMetadata(englishParams);
    expect(revalidate).toBe(300);
    expect(metadata.title).toBe(tourContent.seo.title);
    expect(metadata.description).toBe(tourContent.seo.description);
    expect(metadata.alternates?.canonical).toBe("https://curri-ai.com/features");
    expect(metadata.openGraph?.url).toBe("https://curri-ai.com/features");
  });

  it("has one h1 with the eyebrow and the title", async () => {
    await renderPage(FeaturesPage);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent(tourContent.eyebrow);
    expect(heading).toHaveTextContent(tourContent.title);
  });

  it("draws the six bands in order, each with its visual", async () => {
    const { container } = await renderPage(FeaturesPage);

    const sections = bandIds.map((id) => document.getElementById(id));
    sections.forEach((section) => expect(section).not.toBeNull());
    expect(Array.from(container.querySelectorAll("section[id]")).map((section) => section.id)).toEqual(bandIds);

    const band = (id: string) => within(document.getElementById(id) as HTMLElement);
    // Profile: the PDF import widget.
    expect(document.getElementById("profile")).toHaveTextContent("Maya_Patel_CV.pdf");
    // Tailoring: the Job tab.
    expect(document.getElementById("tailoring")).toHaveTextContent("Requirements you meet");
    // Templates: three real templates.
    expect(band("templates").getByRole("img", { name: /The same CV in three templates/ })).toBeInTheDocument();
    // Jobs: the newest jobs as cards, with the board's size.
    expect(band("jobs").getAllByRole("article")).toHaveLength(3);
    expect(document.getElementById("jobs")).toHaveTextContent("21,509 open jobs from 1,966 companies.");
    // Applications: the board.
    expect(band("applications").getByRole("img", { name: /applications board/ })).toBeInTheDocument();
    // Coaching: the chat.
    expect(document.getElementById("coaching")).toHaveTextContent("Northside Clinic");
  });

  it("links each band to its first page, in order", async () => {
    await renderPage(FeaturesPage);

    const firstLinks = bandIds.map((id) => (document.getElementById(id) as HTMLElement).querySelector("a[href]:not([href^='#'])"));
    expect(firstLinks.map((link) => link?.getAttribute("href"))).toEqual(tourContent.bands.map((band) => band.links[0].href));
  });

  it("leaves the jobs band and its index entry out without jobs", async () => {
    mockJobs.mockResolvedValue([]);
    await renderPage(FeaturesPage);

    expect(document.getElementById("jobs")).toBeNull();
    const index = screen.getByRole("navigation", { name: "Parts of Curri" });
    expect(within(index).getAllByRole("link")).toHaveLength(bandIds.length - 1);
    expect(screen.getAllByRole("region").filter((section) => bandIds.includes(section.id as never))).toHaveLength(bandIds.length - 1);
  });

  it("draws the sample templates when the templates cannot be read or are too few", async () => {
    mockTemplates.mockResolvedValue(null);
    await renderPage(FeaturesPage);

    const templates = within(document.getElementById("templates") as HTMLElement);
    expect(templates.getByRole("img", { name: /three templates/ })).toBeInTheDocument();
    expect(templates.queryByRole("img", { name: /Template 0/ })).not.toBeInTheDocument();
  });

  it("puts a 3D template in the middle of the templates visual", async () => {
    await renderPage(FeaturesPage);

    const visual = within(document.getElementById("templates") as HTMLElement).getByRole("img", { name: /The same CV in three templates/ });
    expect(visual).toHaveAccessibleName("The same CV in three templates: Template 0, Template 2 and Template 1");
  });

  it("keeps the outline to the band titles, the related reading, the FAQ and the closing title", async () => {
    mockRelated.mockResolvedValue(POSTS);
    await renderPage(FeaturesPage);

    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      ...tourContent.bands.map((band) => band.title),
      "Related reading",
      tourContent.faqTitle,
      tourContent.ctaTitle,
    ]);
  });

  it("shows the related reading when there are posts and leaves it out otherwise", async () => {
    mockRelated.mockResolvedValue(POSTS);
    const { unmount } = await renderPage(FeaturesPage);

    expect(mockRelated).toHaveBeenCalledWith(tourContent.blogKeywords, "en");
    const related = screen.getByRole("region", { name: "Related reading" });
    expect(within(related).getByRole("link", { name: /ATS, Explained/ })).toHaveAttribute("href", "/blog/ats-explained");
    unmount();

    mockRelated.mockResolvedValue([]);
    await renderPage(FeaturesPage);
    expect(screen.queryByRole("heading", { name: "Related reading" })).not.toBeInTheDocument();
  });

  it("emits FAQ structured data with exactly the visible questions and answers, and the page's own", async () => {
    const { container } = await renderPage(FeaturesPage);

    const data = Array.from(container.querySelectorAll('script[type="application/ld+json"]')).map((script) =>
      JSON.parse(script.innerHTML)
    );
    const page = data.find((entry) => entry["@type"] === "WebPage");
    expect(page).toMatchObject({ name: tourContent.seo.title, url: "https://curri-ai.com/features" });
    expect(page.about.featureList).toEqual(tourContent.seo.featureList);

    const faq = data.find((entry) => entry["@type"] === "FAQPage");
    const structured = faq.mainEntity.map((entry: { name: string; acceptedAnswer: { text: string } }) => ({
      question: entry.name,
      answer: entry.acceptedAnswer.text,
    }));
    expect(structured).toEqual(tourContent.faqs);
    const section = screen.getByRole("region", { name: tourContent.faqTitle });
    const visible = Array.from(section.querySelectorAll("details")).map((item) => ({
      question: item.querySelector("summary")?.textContent,
      answer: item.querySelector("p")?.textContent,
    }));
    expect(visible).toEqual(structured);
  });

  it("ends with the closing call to action pointing at sign-up", async () => {
    await renderPage(FeaturesPage);

    const cta = screen.getByRole("region", { name: tourContent.ctaTitle });
    expect(within(cta).getByRole("link", { name: START_FREE_LABEL })).toHaveAttribute("href", expect.stringContaining("screen_hint=signup"));
  });

  it("alternates grounds from the hero to the FAQ, whichever parts are shown", async () => {
    // Hero plain, six bands alt first, related alt, FAQ plain; the closing band is its own ground.
    mockRelated.mockResolvedValue(POSTS);
    const withAll = await renderPage(FeaturesPage);
    expect(grounds(withAll.container).slice(0, -1)).toEqual([false, true, false, true, false, true, false, true, false]);
    withAll.unmount();

    // Without related reading the FAQ takes the turn.
    mockRelated.mockResolvedValue([]);
    const noRelated = await renderPage(FeaturesPage);
    expect(grounds(noRelated.container).slice(0, -1)).toEqual([false, true, false, true, false, true, false, true]);
    noRelated.unmount();

    // Five bands: the sections after them swap grounds.
    mockJobs.mockResolvedValue([]);
    mockRelated.mockResolvedValue(POSTS);
    const noJobs = await renderPage(FeaturesPage);
    expect(grounds(noJobs.container).slice(0, -1)).toEqual([false, true, false, true, false, true, false, true]);
  });
});

describe.each([
  ["job search", JobSearchPage, jobSearchMetadata, jobSearchRevalidate, jobSearchContent],
  ["application tracker", ApplicationTrackerPage, applicationTrackerMetadata, applicationTrackerRevalidate, applicationTrackerContent],
])("%s page", (_name, Page, pageMetadata, pageRevalidate, content) => {
  it("is kept for five minutes and takes its metadata from its content", async () => {
    const metadata = await pageMetadata(englishParams);
    expect(pageRevalidate).toBe(300);
    expect(metadata.title).toBe(content.seo.title);
    expect(metadata.description).toBe(content.seo.description);
    expect(metadata.alternates?.canonical).toBe(`https://curri-ai.com${content.seo.path}`);
    expect(metadata.openGraph?.url).toBe(`https://curri-ai.com${content.seo.path}`);
  });

  it("has one h1 with the eyebrow and the title", async () => {
    await renderPage(Page);

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(content.eyebrow).toBeTruthy();
    expect(heading).toHaveTextContent(content.eyebrow as string);
    expect(heading).toHaveTextContent(content.title);
  });

  it("shows its three steps and its example", async () => {
    await renderPage(Page);

    const steps = within(screen.getByRole("region", { name: content.stepsTitle })).getAllByRole("listitem");
    expect(steps.map((step) => step.querySelector("h3")?.textContent)).toEqual(content.steps.map((step) => step.title));
    const example = screen.getByRole("region", { name: content.example.title });
    content.example.input.lines.forEach((line) => expect(example).toHaveTextContent(line));
    expect(example).toHaveTextContent(content.example.output.heading);
  });

  it("shows the related reading when there are posts and leaves it out otherwise", async () => {
    mockRelated.mockResolvedValue(POSTS);
    const { unmount } = await renderPage(Page);

    expect(mockRelated).toHaveBeenCalledWith(content.blogKeywords, "en");
    const related = screen.getByRole("region", { name: "Related reading" });
    expect(within(related).getByRole("link", { name: /ATS, Explained/ })).toHaveAttribute("href", "/blog/ats-explained");
    unmount();

    mockRelated.mockResolvedValue([]);
    await renderPage(Page);
    expect(screen.queryByRole("heading", { name: "Related reading" })).not.toBeInTheDocument();
  });

  it("emits FAQ structured data with exactly the visible questions and answers, and the page's own", async () => {
    const { container } = await renderPage(Page);

    const data = Array.from(container.querySelectorAll('script[type="application/ld+json"]')).map((script) =>
      JSON.parse(script.innerHTML)
    );
    const page = data.find((entry) => entry["@type"] === "WebPage");
    expect(page).toMatchObject({ name: content.seo.title, url: `https://curri-ai.com${content.seo.path}` });
    expect(page.about.featureList).toEqual(content.seo.featureList);

    const faq = data.find((entry) => entry["@type"] === "FAQPage");
    const structured = faq.mainEntity.map((entry: { name: string; acceptedAnswer: { text: string } }) => ({
      question: entry.name,
      answer: entry.acceptedAnswer.text,
    }));
    expect(structured).toEqual(content.faqs);
    const section = screen.getByRole("region", { name: content.faqTitle });
    const visible = Array.from(section.querySelectorAll("details")).map((item) => ({
      question: item.querySelector("summary")?.textContent,
      answer: item.querySelector("p")?.textContent,
    }));
    expect(visible).toEqual(structured);
  });
});

describe("job search page's hero", () => {
  it("shows the newest jobs and the board's size", async () => {
    const { container } = await renderPage(JobSearchPage);

    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(container).toHaveTextContent("21,509 open jobs from 1,966 companies.");
    expect(container).not.toHaveTextContent("Requirements you meet");
  });

  it("shows a scored job's requirements when there are no jobs, so the hero is never empty", async () => {
    mockJobs.mockResolvedValue([]);
    const { container } = await renderPage(JobSearchPage);

    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(container).toHaveTextContent("Requirements you meet");
    expect(screen.getByRole("img", { name: /overall match of 78%/ })).toBeInTheDocument();
  });

  it("leaves out the board's size when it cannot be read", async () => {
    mockStats.mockResolvedValue(null);
    const { container } = await renderPage(JobSearchPage);

    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(container).not.toHaveTextContent("open jobs");
  });
});

describe("application tracker page's hero", () => {
  it("shows the applications board", async () => {
    await renderPage(ApplicationTrackerPage);

    const board = screen.getByRole("img", { name: /applications board/ });
    expect(board).toHaveTextContent("Bloom Health Tech");
    expect(board).toHaveTextContent("Interviewing");
  });
});

describe("feature page visuals", () => {
  beforeEach(() => mockRelated.mockResolvedValue([]));

  it("ATS optimization shows the tailoring visual and no diff widget", async () => {
    await renderPage(AtsOptimizationPage);

    expect(screen.getByRole("img", { name: /The Job tab of a CV/ })).toBeInTheDocument();
    expect(screen.queryByRole("tablist", { name: "Compare versions" })).not.toBeInTheDocument();
  });

  it("career coaching shows the coaching visual and no diff widget", async () => {
    const { container } = await renderPage(CareerCoachingPage);

    expect(container).toHaveTextContent("Northside Clinic");
    expect(screen.queryByRole("tablist", { name: "Compare versions" })).not.toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /The Job tab of a CV/ })).not.toBeInTheDocument();
  });

  it("the resume builder shows the PDF import widget", async () => {
    const { container } = await renderPage(ResumeBuilderPage);

    expect(container).toHaveTextContent("Maya_Patel_CV.pdf");
    expect(container).toHaveTextContent("Junior Frontend Developer");
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });
});
