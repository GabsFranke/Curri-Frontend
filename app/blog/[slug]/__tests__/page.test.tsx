import React from "react";
import { render, screen } from "@testing-library/react";
import { notFound } from "next/navigation";
import type { BlogPost } from "@/types/blog.types";
import { BlogRequestError, fetchBlogPost } from "@/lib/blog/blogServer";
import BlogPostPage, { generateMetadata } from "../page";

jest.mock("@/lib/blog/blogServer", () => ({
  ...jest.requireActual("@/lib/blog/blogServer"),
  fetchBlogPost: jest.fn(),
}));
jest.mock("@/components/blog/BlogMarkdown", () => ({
  __esModule: true,
  default: ({ markdown }: { markdown: string }) => <div data-testid="blog-markdown">{markdown}</div>,
}));

const mockFetchBlogPost = fetchBlogPost as jest.Mock;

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

const props = (slug: string) => ({ params: Promise.resolve({ slug }) });

describe("blog post generateMetadata", () => {
  it("describes the post as an article at its canonical URL, with its cover as the share image", async () => {
    mockFetchBlogPost.mockResolvedValue(post);

    const metadata = await generateMetadata(props("tailor-your-cv"));

    expect(mockFetchBlogPost).toHaveBeenCalledWith("tailor-your-cv");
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
    mockFetchBlogPost.mockResolvedValue({ ...post, coverImageUrl: null, coverImageAlt: null });

    const metadata = await generateMetadata(props("tailor-your-cv"));

    expect(metadata.openGraph?.images).toEqual([
      { url: "https://curri-ai.com/og-image.png", width: 1200, height: 630, alt: "Curri - AI-Powered CV Builder" },
    ]);
    expect(metadata.twitter?.images).toEqual(["https://curri-ai.com/og-image.png"]);
  });

  it("keeps an unknown post out of search indexes", async () => {
    mockFetchBlogPost.mockResolvedValue(null);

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
    mockFetchBlogPost.mockResolvedValue(null);

    await expect(BlogPostPage(props("missing"))).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
  });

  it("lets a backend failure reach the error page", async () => {
    const error = new BlogRequestError(503, "/posts/tailor-your-cv");
    mockFetchBlogPost.mockRejectedValue(error);

    await expect(BlogPostPage(props("tailor-your-cv"))).rejects.toBe(error);
  });

  it("renders the title as the only H1, the dates, the sized cover, the body and the sign-up call", async () => {
    mockFetchBlogPost.mockResolvedValue(post);

    render(await BlogPostPage(props("tailor-your-cv")));

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings.map((heading) => heading.textContent)).toEqual([post.title]);
    expect(screen.getByText("October 19, 2026")).toHaveAttribute("datetime", post.publishedAt);
    expect(screen.getByText("October 21, 2026")).toHaveAttribute("datetime", post.updatedAt);
    const cover = screen.getByRole("img", { name: "The CV editor next to a job description" });
    expect(cover).toHaveAttribute("src", "/blog/images/tailor-your-cv/cover.webp");
    expect(cover).toHaveAttribute("width", "1440");
    expect(cover).toHaveAttribute("height", "900");
    expect(screen.getByTestId("blog-markdown")).toHaveTextContent("## Why tailor Because.");
    expect(screen.getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/blog");
    expect(screen.getByRole("heading", { level: 2, name: "Tailor your CV to every job with Curri" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Get Started" })).toHaveAttribute(
      "href",
      "/auth/login?screen_hint=signup&returnTo=/dashboard"
    );
  });

  it("shows one date when the post was not updated on a later day", async () => {
    mockFetchBlogPost.mockResolvedValue({ ...post, updatedAt: "2026-10-19T18:00:00.000Z" });

    render(await BlogPostPage(props("tailor-your-cv")));

    expect(screen.getByText("October 19, 2026")).toBeInTheDocument();
    expect(screen.queryByText(/Updated/)).not.toBeInTheDocument();
  });
});
