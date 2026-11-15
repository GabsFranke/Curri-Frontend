/**
 * The public pages' metadata with two live locales (en, es): every page that has a version in each
 * locale names its own canonical, one hreflang alternate per locale with x-default, and its locale's
 * Open Graph locale and URL. A job posting and the legal pages have one URL, the default locale's; a blog
 * page has one in each language the blog has it in.
 */

import { fetchLocalizedBlogPost, fetchLocalizedBlogPosts } from "@/lib/blog/blogServer";
import { fetchBoardStats, fetchPublicJob } from "@/lib/jobs/publicJobsServer";
import { fetchPublicTemplate } from "@/lib/templates/publicTemplatesServer";
import { rootMetadata } from "../rootMetadata";
import { generateMetadata as home } from "../page";
import { generateMetadata as pricing } from "../pricing/page";
import { generateMetadata as features } from "../features/page";
import { generateMetadata as resumeBuilder } from "../features/resume-builder/page";
import { generateMetadata as templates } from "../templates/page";
import { generateMetadata as templatePage } from "../templates/[key]/page";
import { generateMetadata as blogList } from "../blog/page";
import { generateMetadata as blogPost } from "../blog/[slug]/page";
import { generateMetadata as jobsBoard } from "../jobs/page";
import { generateMetadata as jobPage } from "../jobs/[source]/[jobId]/page";
import { metadata as terms } from "../terms/page";
import { metadata as privacy } from "../privacy/page";
import { metadata as refund } from "../refund/page";

jest.mock("@/i18n/routing", () => ({ routing: jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleRouting }));
jest.mock("@/i18n/navigation", () => jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleNavigation);
jest.mock("@/lib/blog/blogServer", () => ({
  ...jest.requireActual("@/lib/blog/blogServer"),
  fetchLocalizedBlogPosts: jest.fn(),
  fetchLocalizedBlogPost: jest.fn(),
}));
jest.mock("@/lib/jobs/publicJobsServer", () => ({
  ...jest.requireActual("@/lib/jobs/publicJobsServer"),
  fetchBoardStats: jest.fn(),
  fetchPublicJob: jest.fn(),
}));
jest.mock("@/lib/templates/publicTemplatesServer", () => ({
  fetchAllPublicTemplates: jest.fn(),
  fetchPublicTemplate: jest.fn(),
}));

const SITE = "https://curri-ai.com";

const params = <T extends object>(locale: string, rest: T = {} as T) => Promise.resolve({ locale, ...rest });

/** A page's absolute URL in a locale: the default locale's has no prefix, and the home page no trailing slash. */
const url = (locale: "en" | "es", path: string) => `${SITE}${locale === "es" ? "/es" : ""}${path === "/" ? "" : path}`;

/** The alternates a page in both locales names: its canonical in `locale`, and its URL in each locale. */
const both = (path: string, locale: "en" | "es") => ({
  canonical: url(locale, path),
  languages: { en: url("en", path), es: url("es", path), "x-default": url("en", path) },
});

const blogPostData = {
  slug: "tailor-your-cv",
  title: "Tailor your CV",
  description: "How.",
  bodyMarkdown: "Body",
  images: [],
  coverImageUrl: null,
  coverImageAlt: null,
  publishedAt: "2026-10-19T01:00:00.000Z",
  updatedAt: "2026-10-19T01:00:00.000Z",
  previous: null,
  next: null,
};

beforeEach(() => {
  // The English posts, as the blog answers a locale it has none in.
  (fetchLocalizedBlogPosts as jest.Mock).mockResolvedValue({ items: [], page: 1, pageSize: 12, total: 0, language: "en" });
  (fetchLocalizedBlogPost as jest.Mock).mockResolvedValue({ post: blogPostData, language: "en" });
  (fetchBoardStats as jest.Mock).mockResolvedValue(null);
  (fetchPublicJob as jest.Mock).mockResolvedValue({
    id: "abc",
    source: "jsearch",
    title: "React Developer",
    company: "Acme",
    description: "Build things.",
    url: "https://acme.example/jobs/1",
  });
  (fetchPublicTemplate as jest.Mock).mockResolvedValue({
    id: "tpl-1",
    key: "modern",
    name: "Modern",
    description: "A modern template.",
    styles: [],
    has_photo_spot: false,
    card: "/card.webp",
    pages: [],
  });
});

describe("the root layout's Open Graph locale", () => {
  it("follows the locale", async () => {
    expect((await rootMetadata("es")).openGraph).toMatchObject({ locale: "es_ES" });
  });
});

describe("pages in every locale", () => {
  it.each([
    ["home", "/", (locale: string) => home({ params: params(locale) })],
    ["pricing", "/pricing", (locale: string) => pricing({ params: params(locale) })],
    ["features", "/features", (locale: string) => features({ params: params(locale) })],
    ["a feature page", "/features/resume-builder", (locale: string) => resumeBuilder({ params: params(locale) })],
    ["templates", "/templates", (locale: string) => templates({ params: params(locale) })],
    ["a template", "/templates/modern", (locale: string) => templatePage({ params: params(locale, { key: "modern" }) })],
  ])("%s names its canonical, every locale's URL and x-default in es", async (_name, path, generate) => {
    const metadata = await generate("es");

    expect(metadata.alternates).toEqual(both(path, "es"));
    expect(metadata.openGraph).toMatchObject({ url: url("es", path) });
    expect(metadata.openGraph).toMatchObject({ locale: "es_ES" });
  });

  it.each([
    ["home", "/", (locale: string) => home({ params: params(locale) })],
    ["a feature page", "/features/resume-builder", (locale: string) => resumeBuilder({ params: params(locale) })],
  ])("%s keeps the English canonical and names the same languages in en", async (_name, path, generate) => {
    const metadata = await generate("en");

    expect(metadata.alternates).toEqual(both(path, "en"));
  });

  it("gives the job board its locale's path as canonical, and the languages of the same board", async () => {
    const metadata = await jobsBoard({ params: params("es"), searchParams: Promise.resolve({}) });

    expect(metadata.alternates).toEqual({
      canonical: "/es/jobs",
      languages: { en: `${SITE}/jobs`, es: `${SITE}/es/jobs`, "x-default": `${SITE}/jobs` },
    });
    expect(metadata.openGraph).toMatchObject({ url: "/es/jobs", locale: "es_ES" });
  });
});

describe("the blog in a locale it has no posts in", () => {
  it.each([
    ["the blog", "/blog", (locale: string) => blogList({ params: params(locale), searchParams: Promise.resolve({}) })],
    [
      "a blog post",
      "/blog/tailor-your-cv",
      (locale: string) => blogPost({ params: params(locale, { slug: "tailor-your-cv" }) }),
    ],
  ])("%s names the English page as canonical and Open Graph URL in es, with no languages", async (_name, path, generate) => {
    const metadata = await generate("es");

    expect(metadata.alternates).toEqual({ canonical: url("en", path) });
    expect(metadata.openGraph).toMatchObject({ url: url("en", path) });
    expect(metadata.openGraph).not.toHaveProperty("locale");
  });

  it("keeps the English canonical and names no languages in en", async () => {
    const metadata = await blogList({ params: params("en"), searchParams: Promise.resolve({}) });

    expect(metadata.alternates).toEqual({ canonical: `${SITE}/blog` });
  });

  it("gives a later blog page the English URL in es", async () => {
    const metadata = await blogList({ params: params("es"), searchParams: Promise.resolve({ page: "3" }) });

    expect(metadata.alternates).toEqual({ canonical: `${SITE}/blog?page=3` });
  });
});

describe("the blog in a locale it has posts in", () => {
  it("names the list in each language with posts, canonical in the visitor's own", async () => {
    (fetchLocalizedBlogPosts as jest.Mock).mockResolvedValue({
      items: [],
      page: 1,
      pageSize: 12,
      total: 1,
      language: "es",
      languagesWithPosts: ["en", "es"],
    });

    const metadata = await blogList({ params: params("es"), searchParams: Promise.resolve({ page: "2" }) });

    expect(fetchLocalizedBlogPosts).toHaveBeenCalledWith(2, 12, "es");
    expect(metadata.alternates).toEqual(both("/blog?page=2", "es"));
    expect(metadata.openGraph).toMatchObject({ url: url("es", "/blog?page=2"), locale: "es_ES" });
  });

  it("names a post in each language it exists in, canonical in the visitor's own", async () => {
    (fetchLocalizedBlogPost as jest.Mock).mockResolvedValue({
      post: { ...blogPostData, languages: ["en", "es"] },
      language: "es",
    });

    const metadata = await blogPost({ params: params("es", { slug: "tailor-your-cv" }) });

    expect(fetchLocalizedBlogPost).toHaveBeenCalledWith("tailor-your-cv", "es");
    expect(metadata.alternates).toEqual(both("/blog/tailor-your-cv", "es"));
    expect(metadata.openGraph).toMatchObject({ url: url("es", "/blog/tailor-your-cv"), locale: "es_ES" });
  });

  it("ignores a language the site does not serve", async () => {
    (fetchLocalizedBlogPost as jest.Mock).mockResolvedValue({
      post: { ...blogPostData, languages: ["en", "ja"] },
      language: "en",
    });

    const metadata = await blogPost({ params: params("en", { slug: "tailor-your-cv" }) });

    expect(metadata.alternates).toEqual({ canonical: url("en", "/blog/tailor-your-cv") });
  });
});

describe("pages with one URL", () => {
  it("gives a job posting the default locale's canonical and no languages, whatever the locale", async () => {
    const metadata = await jobPage({ params: params("es", { source: "jsearch", jobId: "abc" }) });

    expect(metadata.alternates).toEqual({ canonical: "/jobs/jsearch/abc" });
  });

  it.each([
    ["terms", terms, "/terms"],
    ["privacy", privacy, "/privacy"],
    ["refund", refund, "/refund"],
  ])("gives the %s page the default locale's canonical and no languages", (_name, metadata, path) => {
    expect(metadata.alternates).toEqual({ canonical: path });
  });
});
