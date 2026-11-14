import { renderToStaticMarkup } from "react-dom/server";
import { notFound } from "next/navigation";
import type { BlogPost } from "@/types/blog.types";
import { fetchLocalizedBlogPost, fetchLocalizedBlogPosts } from "@/lib/blog/blogServer";
import BlogPostStructuredData from "../blog/[slug]/page";
import BlogStructuredData from "../blog/page";

let mockPathname = "/blog";
jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  usePathname: () => mockPathname,
}));
jest.mock("@/lib/blog/blogServer", () => ({
  BLOG_PAGE_SIZE: 12,
  fetchLocalizedBlogPost: jest.fn(),
  fetchLocalizedBlogPosts: jest.fn(),
}));

const mockFetchBlogPosts = fetchLocalizedBlogPosts as jest.Mock;
const mockFetchLocalizedBlogPost = fetchLocalizedBlogPost as jest.Mock;
/** The post as the blog answers: found, in `language`; or null. */
const mockFetchBlogPost = {
  mockResolvedValue: (found: BlogPost | null, language = "en") =>
    mockFetchLocalizedBlogPost.mockResolvedValue(found && { post: found, language }),
  mockRejectedValue: (error: unknown) => mockFetchLocalizedBlogPost.mockRejectedValue(error),
};

const BREAKOUT = "</script><script>alert(1)</script>";

const post: BlogPost = {
  slug: "tailor-your-cv",
  title: "How to tailor your CV",
  description: "A step-by-step guide.",
  excerpt: "Tailor it.",
  coverImageUrl: "/blog/images/tailor-your-cv/cover.webp",
  coverImageAlt: "Cover",
  publishedAt: "2026-10-19T12:00:00.000Z",
  updatedAt: "2026-10-21T09:30:00.000Z",
  bodyMarkdown: "Body",
  images: [],
};

const HOME = { "@type": "ListItem", position: 1, name: "Home", item: "https://curri-ai.com" };
const BLOG = { "@type": "ListItem", position: 2, name: "Blog", item: "https://curri-ai.com/blog" };

/** The markup's JSON-LD payloads, parsed, in order; the markup holds nothing else. */
function jsonLd(html: string): Record<string, unknown>[] {
  const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  expect(scripts.map(([script]) => script).join("")).toBe(html);
  return scripts.map(([, payload]) => JSON.parse(payload));
}

async function renderPostSlot(slug: string): Promise<string> {
  mockPathname = `/blog/${slug}`;
  const element = await BlogPostStructuredData({ params: Promise.resolve({ locale: "en", slug }) });
  return element ? renderToStaticMarkup(element) : "";
}

describe("@structured blog slot", () => {
  it("gives the list its breadcrumb: Home > Blog", async () => {
    mockPathname = "/blog";
    mockFetchBlogPosts.mockResolvedValue({ items: [], page: 1, pageSize: 12, total: 0, language: "en" });

    const element = await BlogStructuredData({ params: Promise.resolve({ locale: "en" }) });

    expect(mockFetchBlogPosts).toHaveBeenCalledWith(1, 12, "en");
    expect(jsonLd(renderToStaticMarkup(element))).toEqual([
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [HOME, BLOG] },
    ]);
  });

  it("falls back to the English URLs when the backend fails (the list page reports the error)", async () => {
    mockFetchBlogPosts.mockRejectedValue(new Error("503"));

    const element = await BlogStructuredData({ params: Promise.resolve({ locale: "es" }) });

    expect(jsonLd(renderToStaticMarkup(element))).toEqual([
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [HOME, BLOG] },
    ]);
  });
});

describe("@structured blog post slot", () => {
  it("describes the post as a BlogPosting by Curri, then its breadcrumb: Home > Blog > the title", async () => {
    mockFetchBlogPost.mockResolvedValue(post);

    const payloads = jsonLd(await renderPostSlot("tailor-your-cv"));

    expect(mockFetchLocalizedBlogPost).toHaveBeenCalledWith("tailor-your-cv", "en");
    const curri = { "@type": "Organization", name: "Curri", url: "https://curri-ai.com" };
    expect(payloads).toEqual([
      {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: "How to tailor your CV",
        description: "A step-by-step guide.",
        url: "https://curri-ai.com/blog/tailor-your-cv",
        mainEntityOfPage: { "@type": "WebPage", "@id": "https://curri-ai.com/blog/tailor-your-cv" },
        datePublished: "2026-10-19T12:00:00.000Z",
        dateModified: "2026-10-21T09:30:00.000Z",
        image: ["https://curri-ai.com/blog/images/tailor-your-cv/cover.webp"],
        author: curri,
        publisher: { ...curri, logo: { "@type": "ImageObject", url: "https://curri-ai.com/logo.png" } },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          HOME,
          BLOG,
          {
            "@type": "ListItem",
            position: 3,
            name: "How to tailor your CV",
            item: "https://curri-ai.com/blog/tailor-your-cv",
          },
        ],
      },
    ]);
  });

  it("names no image for a post without a cover", async () => {
    mockFetchBlogPost.mockResolvedValue({ ...post, coverImageUrl: null, coverImageAlt: null });

    const [posting] = jsonLd(await renderPostSlot("tailor-your-cv"));

    expect(posting).not.toHaveProperty("image");
  });

  it("escapes every < of the post's text", async () => {
    mockFetchBlogPost.mockResolvedValue({ ...post, title: `CV ${BREAKOUT}`, description: BREAKOUT });

    const html = await renderPostSlot("tailor-your-cv");

    const payloads = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
      ([, payload]) => payload
    );
    expect(payloads).toHaveLength(2);
    for (const payload of payloads) expect(payload).not.toContain("<");
    expect(JSON.parse(payloads[0]).headline).toBe(`CV ${BREAKOUT}`);
  });

  it("renders nothing for an unknown post", async () => {
    mockFetchBlogPost.mockResolvedValue(null);

    await expect(BlogPostStructuredData({ params: Promise.resolve({ locale: "en", slug: "missing" }) })).resolves.toBeNull();
  });

  it("renders nothing when the backend fails (the page reports the error)", async () => {
    mockFetchBlogPost.mockRejectedValue(new Error("503"));

    await expect(BlogPostStructuredData({ params: Promise.resolve({ locale: "en", slug: "a" }) })).resolves.toBeNull();
  });

  it("rethrows Next.js control-flow errors", async () => {
    let controlFlowError: unknown;
    try {
      notFound();
    } catch (error) {
      controlFlowError = error;
    }
    mockFetchBlogPost.mockRejectedValue(controlFlowError);

    await expect(BlogPostStructuredData({ params: Promise.resolve({ locale: "en", slug: "a" }) })).rejects.toBe(controlFlowError);
  });
});
