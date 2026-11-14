/**
 * The JSON-LD with two live locales (en, es): page and breadcrumb URLs follow the visitor's locale,
 * `inLanguage` is stated outside the default locale, a job posting keeps its one URL, and the blog
 * names the URLs of the language a page is in.
 */

import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "next-intl";
import messages from "@/messages/en";
import type { BlogPost } from "@/types/blog.types";
import { FeatureStructuredData } from "@/components/common/FeatureStructuredData";
import { WebsiteStructuredData } from "@/components/common/StructuredData";
import { blogBreadcrumb, blogPostBreadcrumb, blogPostingJsonLd } from "../blog/blogSeo";
import { boardBreadcrumb, boardCollectionPage, jobBreadcrumb } from "../jobs/boardSeo";

jest.mock("@/i18n/routing", () => ({ routing: jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleRouting }));
jest.mock("@/i18n/navigation", () => jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleNavigation);
jest.mock("next-intl", () => {
  const actual = jest.requireActual("next-intl");
  const messages = jest.requireActual("../../../messages/en").default;
  return {
    ...actual,
    useLocale: () => mockLocale,
    useTranslations: (namespace?: string) => actual.createTranslator({ locale: "en", messages, namespace }),
  };
});

let mockLocale = "es";

/** The blog's breadcrumb names, in English. */
const t = createTranslator({ locale: "en", messages, namespace: "pages" });

const post = { slug: "tailor-your-cv", title: "Tailor your CV", description: "How.", publishedAt: "2026-10-19", updatedAt: "2026-10-20" } as BlogPost;

const items = (breadcrumb: Record<string, unknown>) =>
  (breadcrumb.itemListElement as { item: string }[]).map(({ item }) => item);

/** The one JSON-LD block `ui` renders, parsed. */
const jsonLdOf = (ui: React.ReactElement) =>
  JSON.parse(/<script[^>]*>([\s\S]*)<\/script>/.exec(renderToStaticMarkup(ui))?.[1] ?? "");

describe("blog JSON-LD", () => {
  it("names the English URLs of the list and a post shown in English, and states no language", () => {
    expect(items(blogBreadcrumb("en", t))).toEqual(["https://curri-ai.com", "https://curri-ai.com/blog"]);
    expect(items(blogPostBreadcrumb(post, "en", t))).toEqual([
      "https://curri-ai.com",
      "https://curri-ai.com/blog",
      "https://curri-ai.com/blog/tailor-your-cv",
    ]);
    const posting = blogPostingJsonLd(post, "en");
    expect(posting).toMatchObject({
      url: "https://curri-ai.com/blog/tailor-your-cv",
      mainEntityOfPage: { "@id": "https://curri-ai.com/blog/tailor-your-cv" },
    });
    expect(posting).not.toHaveProperty("inLanguage");
  });

  it("names the Spanish URLs of the list and a post written in Spanish, and states the language", () => {
    expect(items(blogBreadcrumb("es", t))).toEqual(["https://curri-ai.com/es", "https://curri-ai.com/es/blog"]);
    expect(items(blogPostBreadcrumb(post, "es", t))).toEqual([
      "https://curri-ai.com/es",
      "https://curri-ai.com/es/blog",
      "https://curri-ai.com/es/blog/tailor-your-cv",
    ]);
    expect(blogPostingJsonLd(post, "es")).toMatchObject({
      url: "https://curri-ai.com/es/blog/tailor-your-cv",
      mainEntityOfPage: { "@id": "https://curri-ai.com/es/blog/tailor-your-cv" },
      inLanguage: "es",
    });
  });
});

describe("job board JSON-LD", () => {
  it("names the board in the visitor's locale and a job at its one URL", () => {
    expect(boardCollectionPage("es")).toMatchObject({
      url: "https://curri-ai.com/es/jobs",
      inLanguage: "es",
      isPartOf: { url: "https://curri-ai.com/es" },
    });
    expect(items(boardBreadcrumb("es"))).toEqual(["https://curri-ai.com/es", "https://curri-ai.com/es/jobs"]);
    expect(items(jobBreadcrumb("React Developer", "https://curri-ai.com/jobs/jsearch/abc", "es"))).toEqual([
      "https://curri-ai.com/es",
      "https://curri-ai.com/es/jobs",
      "https://curri-ai.com/jobs/jsearch/abc",
    ]);
  });
});

describe("page JSON-LD", () => {
  it("names a feature page and its site in the visitor's locale", () => {
    mockLocale = "es";
    const feature = <FeatureStructuredData name="Resume Builder" description="Build." path="/features/resume-builder" featureList={[]} />;

    expect(jsonLdOf(feature)).toMatchObject({
      url: "https://curri-ai.com/es/features/resume-builder",
      inLanguage: "es",
      isPartOf: { url: "https://curri-ai.com/es" },
    });
    expect(jsonLdOf(<WebsiteStructuredData />)).toMatchObject({ url: "https://curri-ai.com/es", inLanguage: "es" });
  });

  it("keeps the English URLs", () => {
    mockLocale = "en";
    const feature = <FeatureStructuredData name="Resume Builder" description="Build." path="/features/resume-builder" featureList={[]} />;

    expect(jsonLdOf(feature)).toMatchObject({
      url: "https://curri-ai.com/features/resume-builder",
      isPartOf: { url: "https://curri-ai.com" },
    });
    expect(jsonLdOf(feature)).not.toHaveProperty("inLanguage");
  });
});
