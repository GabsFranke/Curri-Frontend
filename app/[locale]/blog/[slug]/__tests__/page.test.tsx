import React from "react";
import { render as rtlRender, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { notFound } from "next/navigation";
import type { BlogPost, BlogPostSummary } from "@/types/blog.types";
import { BlogRequestError, fetchLocalizedBlogPost, fetchLocalizedBlogPosts } from "@/lib/blog/blogServer";
import { logError } from "@/lib/logger";
import BlogPostPage, { generateMetadata } from "../page";

jest.mock("@/lib/blog/blogServer", () => ({
  ...jest.requireActual("@/lib/blog/blogServer"),
  fetchLocalizedBlogPost: jest.fn(),
  fetchLocalizedBlogPosts: jest.fn(),
}));
jest.mock("@/lib/logger", () => ({ logError: jest.fn() }));
jest.mock("@/components/blog/BlogMarkdown", () => ({
  __esModule: true,
  default: ({ markdown }: { markdown: string }) => <div data-testid="blog-markdown">{markdown}</div>,
}));

const mockFetchBlogPost = fetchLocalizedBlogPost as jest.Mock;
/** The post as the blog answers `locale`: found, in `language`; or null. */
const mockPost = (found: BlogPost | null, language = "en") => mockFetchBlogPost.mockResolvedValue(found && { post: found, language });
const mockFetchBlogPosts = fetchLocalizedBlogPosts as jest.Mock;

const theme = createAppTheme("dark");
const render = (ui: React.ReactElement) => rtlRender(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

const post: BlogPost = {
  slug: "tailor-your-cv",
  title: "How to tailor your CV to a job description",
  description: "A step-by-step guide to tailoring your CV to each job.",
  excerpt: "Tailoring your CV is the fastest way to more interviews.",
  coverImageUrl: "/blog/images/tailor-your-cv/cover.webp",
  coverImageAlt: "The CV editor next to a job description",
  publishedAt: "2026-10-19T12:00:00.000Z",
  updatedAt: "2026-10-21T09:30:00.000Z",
  bodyMarkdown: "## Why tailor\n\nBecause.",
  images: [
    { url: "/blog/images/tailor-your-cv/cover.webp", alt: "Cover", width: 1440, height: 900 },
    { url: "/blog/images/tailor-your-cv/editor.png", alt: "Editor", width: 1200, height: 800 },
  ],
};

const props = (slug: string, locale = "en") => ({ params: Promise.resolve({ locale, slug }) });

const summary = (slug: string, day: number): BlogPostSummary => ({
  slug,
  title: `Post ${slug}`,
  description: "Description",
  excerpt: "Excerpt",
  coverImageUrl: null,
  coverImageAlt: null,
  publishedAt: `2026-09-${String(day).padStart(2, "0")}T12:00:00.000Z`,
  updatedAt: `2026-09-${String(day).padStart(2, "0")}T12:00:00.000Z`,
});

/** The list endpoint's first page holding `items`. */
const listOf = (items: BlogPostSummary[]) => ({ items, page: 1, pageSize: 6, total: items.length, language: "en" });

beforeEach(() => {
  mockFetchBlogPosts.mockResolvedValue(listOf([]));
});

describe("blog post generateMetadata", () => {
  it("describes the post as an article at its canonical URL, with its cover as the share image", async () => {
    mockPost(post);

    const metadata = await generateMetadata(props("tailor-your-cv"));

    expect(mockFetchBlogPost).toHaveBeenCalledWith("tailor-your-cv", "en");
    const cover = {
      url: "https://curri-ai.com/blog/images/tailor-your-cv/cover.webp",
      alt: "The CV editor next to a job description",
      width: 1440,
      height: 900,
    };
    expect(metadata).toEqual({
      title: "How to tailor your CV to a job description",
      description: "A step-by-step guide to tailoring your CV to each job.",
      alternates: { canonical: "https://curri-ai.com/blog/tailor-your-cv" },
      openGraph: {
        type: "article",
        siteName: "Curri",
        url: "https://curri-ai.com/blog/tailor-your-cv",
        title: "How to tailor your CV to a job description",
        description: "A step-by-step guide to tailoring your CV to each job.",
        publishedTime: "2026-10-19T12:00:00.000Z",
        modifiedTime: "2026-10-21T09:30:00.000Z",
        images: [cover],
      },
      twitter: {
        card: "summary_large_image",
        title: "How to tailor your CV to a job description",
        description: "A step-by-step guide to tailoring your CV to each job.",
        images: [cover.url],
      },
    });
    // Indexed: the root layout's robots (index, large image previews) apply.
    expect(metadata.robots).toBeUndefined();
  });

  it("shares the site's image when the post has no cover", async () => {
    mockPost({ ...post, coverImageUrl: null, coverImageAlt: null });

    const metadata = await generateMetadata(props("tailor-your-cv"));

    expect(metadata.openGraph?.images).toEqual([
      { url: "https://curri-ai.com/og-image.png", width: 1200, height: 630, alt: "Curri - AI-Powered CV Builder" },
    ]);
    expect(metadata.twitter?.images).toEqual(["https://curri-ai.com/og-image.png"]);
  });

  it("keeps an unknown post out of search indexes", async () => {
    mockPost(null);

    await expect(generateMetadata(props("missing"))).resolves.toEqual({
      title: "Post not found",
      robots: { index: false, follow: false },
    });
  });

  it.each([
    ["a 503", new BlogRequestError(503, "/posts/tailor-your-cv")],
    ["a network failure", new TypeError("fetch failed")],
    ["a timeout", new DOMException("The operation was aborted due to timeout", "TimeoutError")],
  ])("keeps the error page out of search indexes on %s", async (_label, error) => {
    mockFetchBlogPost.mockRejectedValue(error);

    await expect(generateMetadata(props("tailor-your-cv"))).resolves.toEqual({
      title: "Blog",
      robots: { index: false, follow: false },
    });
  });

  it("rethrows Next.js control-flow errors", async () => {
    let controlFlowError: unknown;
    try {
      notFound();
    } catch (error) {
      controlFlowError = error;
    }
    mockFetchBlogPost.mockRejectedValue(controlFlowError);

    await expect(generateMetadata(props("tailor-your-cv"))).rejects.toBe(controlFlowError);
  });
});

describe("BlogPostPage", () => {
  it("calls notFound() for an unknown slug", async () => {
    mockPost(null);

    await expect(BlogPostPage(props("missing"))).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
  });

  it("lets a backend failure reach the error page", async () => {
    const error = new BlogRequestError(503, "/posts/tailor-your-cv");
    mockFetchBlogPost.mockRejectedValue(error);

    await expect(BlogPostPage(props("tailor-your-cv"))).rejects.toBe(error);
  });

  it("renders the title as the only H1, the dates, the reading time, the body and the sign-up call, and no cover", async () => {
    mockPost(post);

    render(await BlogPostPage(props("tailor-your-cv")));

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings.map((heading) => heading.textContent)).toEqual([post.title]);
    expect(screen.getByText("October 19, 2026")).toHaveAttribute("datetime", post.publishedAt);
    expect(screen.getByText("October 21, 2026")).toHaveAttribute("datetime", post.updatedAt);
    expect(screen.getByText("· 1 min read")).toBeInTheDocument();
    // The cover is for cards and share previews; the body places its own images.
    expect(screen.queryByRole("img", { name: "The CV editor next to a job description" })).not.toBeInTheDocument();
    expect(screen.getByTestId("blog-markdown")).toHaveTextContent("## Why tailor Because.");
    expect(screen.getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/blog");
    const cta = within(screen.getByRole("region", { name: "Tailor your next CV to the job." }));
    expect(cta.getByRole("heading", { level: 2 })).toHaveTextContent("Tailor your next CV to the job.");
    expect(cta.getByRole("link", { name: "Start free with $5 credit" })).toHaveAttribute(
      "href",
      "/auth/login?screen_hint=signup&returnTo=/dashboard"
    );
    expect(cta.getByText("No subscription needed")).toBeInTheDocument();
  });

  it("reads the body at 230 words a minute, rounded up", async () => {
    const body = Array.from({ length: 461 }, () => "word").join(" ");
    mockPost({ ...post, bodyMarkdown: body });

    render(await BlogPostPage(props("tailor-your-cv")));

    expect(screen.getByText("· 3 min read")).toBeInTheDocument();
  });

  it("shows one date when the post was not updated on a later day", async () => {
    mockPost({ ...post, updatedAt: "2026-10-19T18:00:00.000Z" });

    render(await BlogPostPage(props("tailor-your-cv")));

    expect(screen.getByText("October 19, 2026")).toBeInTheDocument();
    expect(screen.queryByText(/Updated/)).not.toBeInTheDocument();
  });
});

describe("BlogPostPage: the previous and next posts", () => {
  const older = { slug: "ats-basics", title: "ATS basics" };
  const newer = { slug: "cover-letters", title: "Cover letters that get read" };
  const moreLinks = () => screen.queryByRole("navigation", { name: "More posts" });

  it("links the older post as the previous one and the newer as the next one", async () => {
    mockPost({ ...post, previous: older, next: newer });

    render(await BlogPostPage(props("tailor-your-cv")));

    const links = within(moreLinks() as HTMLElement).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Previous postATS basics", "/blog/ats-basics"],
      ["Next postCover letters that get read", "/blog/cover-letters"],
    ]);
    expect(links.every((link) => !link.hasAttribute("rel"))).toBe(true);
  });

  it("shows only the previous post for the newest post", async () => {
    mockPost({ ...post, previous: older, next: null });

    render(await BlogPostPage(props("tailor-your-cv")));

    const nav = within(moreLinks() as HTMLElement);
    expect(nav.getByRole("link", { name: "Previous post ATS basics" })).toHaveAttribute("href", "/blog/ats-basics");
    expect(nav.queryByText("Next post")).not.toBeInTheDocument();
  });

  it("shows only the next post for the oldest post", async () => {
    mockPost({ ...post, previous: null, next: newer });

    render(await BlogPostPage(props("tailor-your-cv")));

    const nav = within(moreLinks() as HTMLElement);
    expect(nav.getByRole("link", { name: "Next post Cover letters that get read" })).toHaveAttribute(
      "href",
      "/blog/cover-letters"
    );
    expect(nav.queryByText("Previous post")).not.toBeInTheDocument();
  });

  it.each([
    ["both are null (the only post)", { previous: null, next: null }],
    ["the backend sends neither", {}],
  ])("shows neither when %s", async (_label, neighbours) => {
    mockPost({ ...post, ...neighbours });

    render(await BlogPostPage(props("tailor-your-cv")));

    expect(moreLinks()).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(post.title);
  });
});

describe("BlogPostPage: recent posts", () => {
  const recentPosts = () => screen.queryByRole("complementary", { name: "Recent posts" });

  it("lists the 5 newest other posts, with their dates, leaving this one out", async () => {
    mockPost(post);
    mockFetchBlogPosts.mockResolvedValue(
      listOf([
        summary("newest", 30),
        summary("second", 29),
        summary("tailor-your-cv", 28),
        summary("fourth", 27),
        summary("fifth", 26),
        summary("sixth", 25),
      ])
    );

    render(await BlogPostPage(props("tailor-your-cv")));

    expect(mockFetchBlogPosts).toHaveBeenCalledWith(1, 6, "en");
    const list = within(recentPosts() as HTMLElement);
    expect(list.getByRole("heading", { level: 2, name: "Recent posts" })).toBeInTheDocument();
    expect(list.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/blog/newest",
      "/blog/second",
      "/blog/fourth",
      "/blog/fifth",
      "/blog/sixth",
    ]);
    expect(list.getByRole("link", { name: "Post newest" })).toBeInTheDocument();
    expect(list.getByText("September 30, 2026")).toHaveAttribute("datetime", "2026-09-30T12:00:00.000Z");
  });

  it("shows at most 5 when this post is not among the newest", async () => {
    mockPost(post);
    mockFetchBlogPosts.mockResolvedValue(listOf([30, 29, 28, 27, 26, 25].map((day) => summary(`post-${day}`, day))));

    render(await BlogPostPage(props("tailor-your-cv")));

    const hrefs = within(recentPosts() as HTMLElement)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(["/blog/post-30", "/blog/post-29", "/blog/post-28", "/blog/post-27", "/blog/post-26"]);
  });

  it.each([
    ["the blog has no other post", false, () => mockFetchBlogPosts.mockResolvedValue(listOf([summary("tailor-your-cv", 28)]))],
    ["the list fails", true, () => mockFetchBlogPosts.mockRejectedValue(new BlogRequestError(503, "/posts"))],
    ["the list times out", true, () => mockFetchBlogPosts.mockRejectedValue(new DOMException("timeout", "TimeoutError"))],
  ])("is left out when %s, and the post still shows", async (_label, failed, arrange) => {
    mockPost(post);
    arrange();

    render(await BlogPostPage(props("tailor-your-cv")));

    expect((logError as jest.Mock).mock.calls.length > 0).toBe(failed);
    expect(recentPosts()).not.toBeInTheDocument();
    expect(screen.queryByText("Recent posts")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(post.title);
    expect(screen.getByTestId("blog-markdown")).toBeInTheDocument();
  });
});

describe("BlogPostPage: in a locale", () => {
  it("reads the post in the visitor's locale, and the recent posts in the language it is shown in", async () => {
    mockPost({ ...post, title: "Adapta tu CV", languages: ["en", "es"] }, "es");
    mockFetchBlogPosts.mockResolvedValue({ ...listOf([summary("a", 20)]), language: "es" });

    render(await BlogPostPage(props("tailor-your-cv", "es")));

    expect(mockFetchBlogPost).toHaveBeenCalledWith("tailor-your-cv", "es");
    expect(mockFetchBlogPosts).toHaveBeenCalledWith(1, 6, "es");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Adapta tu CV");
  });

  it("shows the English post and the English recent posts when the post has no version in the locale", async () => {
    mockPost(post, "en");

    render(await BlogPostPage(props("tailor-your-cv", "es")));

    expect(mockFetchBlogPosts).toHaveBeenCalledWith(1, 6, "en");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(post.title);
  });
});
