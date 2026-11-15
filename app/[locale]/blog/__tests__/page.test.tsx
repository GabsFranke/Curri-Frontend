import React from "react";
import { render as rtlRender, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { notFound } from "next/navigation";
import type { BlogPostSummary } from "@/types/blog.types";
import { BlogRequestError, fetchLocalizedBlogPosts, type LocalizedBlogPosts } from "@/lib/blog/blogServer";
import BlogPage, { generateMetadata } from "../page";

jest.mock("@/lib/blog/blogServer", () => ({
  ...jest.requireActual("@/lib/blog/blogServer"),
  fetchLocalizedBlogPosts: jest.fn(),
}));
jest.mock("@/lib/logger", () => ({ logError: jest.fn() }));

const mockFetchBlogPosts = fetchLocalizedBlogPosts as jest.Mock;

const theme = createAppTheme("dark");
const render = (ui: React.ReactElement) => rtlRender(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

const DESCRIPTION =
  "Career advice, resume guides and walkthroughs of Curri for job seekers: " +
  "tailor your CV to each job, get past ATS checks and land more interviews.";
const SHARE_IMAGE = {
  url: "https://curri-ai.com/og-image.png",
  width: 1200,
  height: 630,
  alt: "Curri - AI-Powered CV Builder",
};

const summary = (slug: string, title: string): BlogPostSummary => ({
  slug,
  title,
  description: `${title} description`,
  excerpt: `${title} excerpt`,
  coverImageUrl: `/blog/images/${slug}/cover.webp`,
  coverImageAlt: `${title} cover`,
  // 01:00 UTC: the evening before in the tests' time zone (UTC-3).
  publishedAt: "2026-10-19T01:00:00.000Z",
  updatedAt: "2026-10-19T01:00:00.000Z",
});

const list = (items: BlogPostSummary[], page = 1, total = items.length): LocalizedBlogPosts => ({
  items,
  page,
  pageSize: 12,
  total,
  language: "en",
  languagesWithPosts: ["en"],
});

const props = (search: Record<string, string | string[]> = {}, locale = "en") => ({
  params: Promise.resolve({ locale }),
  searchParams: Promise.resolve(search),
});

describe("blog list generateMetadata", () => {
  it("titles the first page Blog, canonical /blog, with the site's share cards", async () => {
    mockFetchBlogPosts.mockResolvedValue(list([summary("a", "A")]));

    await expect(generateMetadata(props())).resolves.toEqual({
      title: "Blog",
      description: DESCRIPTION,
      alternates: { canonical: "https://curri-ai.com/blog" },
      openGraph: {
        type: "website",
        siteName: "Curri",
        url: "https://curri-ai.com/blog",
        title: "Curri Blog",
        description: DESCRIPTION,
        images: [SHARE_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: "Curri Blog",
        description: DESCRIPTION,
        images: [SHARE_IMAGE.url],
      },
    });
    expect(mockFetchBlogPosts).toHaveBeenCalledWith(1, 12, "en");
  });

  it("gives a later page its own title and canonical, indexed", async () => {
    mockFetchBlogPosts.mockResolvedValue(list([summary("a", "A")], 3, 30));

    const metadata = await generateMetadata(props({ page: "3" }));

    expect(mockFetchBlogPosts).toHaveBeenCalledWith(3, 12, "en");
    expect(metadata.title).toBe("Blog: Page 3");
    expect(metadata.alternates?.canonical).toBe("https://curri-ai.com/blog?page=3");
    expect(metadata.openGraph).toMatchObject({ url: "https://curri-ai.com/blog?page=3", title: "Curri Blog: Page 3" });
    expect(metadata.robots).toBeUndefined();
  });

  it("is canonical in English, with no hreflang, for a locale without posts (the English list is shown)", async () => {
    mockFetchBlogPosts.mockResolvedValue(list([summary("a", "A")]));

    const metadata = await generateMetadata(props({ page: "2" }, "es"));

    expect(metadata.alternates).toEqual({ canonical: "https://curri-ai.com/blog?page=2" });
    expect(metadata.openGraph).toMatchObject({ url: "https://curri-ai.com/blog?page=2" });
    expect(metadata.openGraph).not.toHaveProperty("locale");
  });

  it.each([["1"], ["0"], ["-2"], ["2.5"], ["abc"], [["2", "3"]]])(
    "reads ?page=%p as the page it names, else the first",
    async (page) => {
      mockFetchBlogPosts.mockResolvedValue(list([summary("a", "A")]));

      const metadata = await generateMetadata(props({ page }));

      const expected = Array.isArray(page) ? "https://curri-ai.com/blog?page=2" : "https://curri-ai.com/blog";
      expect(metadata.alternates?.canonical).toBe(expected);
    }
  );

  it.each([
    ["a 503", new BlogRequestError(503, "/posts")],
    ["a network failure", new TypeError("fetch failed")],
  ])("keeps the failure's page out of search indexes on %s", async (_label, error) => {
    mockFetchBlogPosts.mockRejectedValue(error);

    const metadata = await generateMetadata(props());

    expect(metadata.title).toBe("Blog");
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("rethrows Next.js control-flow errors", async () => {
    let controlFlowError: unknown;
    try {
      notFound();
    } catch (error) {
      controlFlowError = error;
    }
    mockFetchBlogPosts.mockRejectedValue(controlFlowError);

    await expect(generateMetadata(props())).rejects.toBe(controlFlowError);
  });
});

describe("BlogPage", () => {
  it("heads the list with its title, then lists the posts as cards with cover, title, excerpt and date", async () => {
    mockFetchBlogPosts.mockResolvedValue(
      list([summary("tailor-your-cv", "Tailor your CV"), summary("ats-basics", "ATS basics")])
    );

    render(await BlogPage(props()));

    expect(screen.getByRole("heading", { level: 1, name: "Blog Guides for your job search." })).toBeInTheDocument();
    expect(screen.getByText("Career advice, resume guides and walkthroughs of Curri, written for job seekers.")).toBeInTheDocument();
    const card = screen.getByRole("link", { name: /Tailor your CV/ });
    expect(card).toHaveAttribute("href", "/blog/tailor-your-cv");
    expect(within(card).getByRole("heading", { level: 2, name: "Tailor your CV" })).toBeInTheDocument();
    expect(within(card).getByText("Tailor your CV excerpt")).toBeInTheDocument();
    expect(within(card).getByRole("img", { name: "Tailor your CV cover" })).toHaveAttribute(
      "src",
      "/blog/images/tailor-your-cv/cover.webp"
    );
    // The UTC day, whatever the server's time zone.
    expect(within(card).getByText("October 19, 2026")).toHaveAttribute("datetime", "2026-10-19T01:00:00.000Z");
    expect(screen.getByRole("link", { name: /ATS basics/ })).toHaveAttribute("href", "/blog/ats-basics");
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("features the first page's newest post above the grid, its cover loaded first", async () => {
    mockFetchBlogPosts.mockResolvedValue(list([summary("newest", "Newest"), summary("a", "A"), summary("b", "B")]));

    render(await BlogPage(props()));

    const articles = screen.getAllByRole("article");
    expect(articles.map((article) => within(article).getByRole("heading", { level: 2 }).textContent)).toEqual([
      "Newest",
      "A",
      "B",
    ]);
    expect(within(articles[0]).getByRole("img")).toHaveAttribute("loading", "eager");
    expect(within(articles[0]).getByRole("img")).toHaveAttribute("fetchpriority", "high");
    for (const article of articles.slice(1)) {
      expect(within(article).getByRole("img")).toHaveAttribute("loading", "lazy");
    }
  });

  it("features no post past the first page", async () => {
    mockFetchBlogPosts.mockResolvedValue(list([summary("a", "A"), summary("b", "B")], 2, 14));

    render(await BlogPage(props({ page: "2" })));

    const images = screen.getAllByRole("img");
    expect(images).toHaveLength(2);
    expect(images.every((image) => image.getAttribute("loading") === "lazy")).toBe(true);
  });

  it("gives a post without a cover image the decorative branded cover", async () => {
    mockFetchBlogPosts.mockResolvedValue(
      list([summary("newest", "Newest"), { ...summary("plain", "Plain"), coverImageUrl: null, coverImageAlt: null }])
    );

    render(await BlogPage(props()));

    const plain = screen.getByRole("link", { name: /Plain/ });
    expect(within(plain).queryByRole("img")).not.toBeInTheDocument();
    expect(within(plain).getByTestId("blog-cover-fallback")).toHaveAttribute("aria-hidden", "true");
    const newest = screen.getByRole("link", { name: /Newest/ });
    expect(within(newest).getByRole("img", { name: "Newest cover" })).toBeInTheDocument();
    expect(within(newest).queryByTestId("blog-cover-fallback")).not.toBeInTheDocument();
  });

  it("links every page of the list when the posts fill more than one", async () => {
    mockFetchBlogPosts.mockResolvedValue(list([summary("a", "A")], 2, 30));

    render(await BlogPage(props({ page: "2" })));

    const pages = within(screen.getByRole("navigation"));
    expect(pages.getByRole("link", { name: "Go to page 1" })).toHaveAttribute("href", "/blog");
    expect(pages.getByRole("link", { name: "Go to page 3" })).toHaveAttribute("href", "/blog?page=3");
    expect(screen.getByText("Showing 13 to 24 of 30 posts")).toBeInTheDocument();
  });

  it("shows an empty state while the blog has no posts", async () => {
    mockFetchBlogPosts.mockResolvedValue(list([]));

    render(await BlogPage(props()));

    expect(screen.getByRole("heading", { name: "No posts yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Explore features" })).toHaveAttribute("href", "/features");
  });

  it("lists the visitor's language's posts, linking each at the visitor's locale", async () => {
    mockFetchBlogPosts.mockResolvedValue({ ...list([summary("tailor-your-cv", "Adapta tu CV")]), language: "es" });

    render(await BlogPage(props({}, "es")));

    expect(mockFetchBlogPosts).toHaveBeenCalledWith(1, 12, "es");
    expect(screen.getByRole("heading", { level: 2, name: "Adapta tu CV" })).toBeInTheDocument();
  });

  it("shows a friendly message when the backend fails", async () => {
    mockFetchBlogPosts.mockRejectedValue(new BlogRequestError(503, "/posts"));

    render(await BlogPage(props()));

    expect(screen.getByRole("heading", { name: "The blog could not be loaded" })).toBeInTheDocument();
    expect(screen.getByText("Something went wrong on our side. Please try again in a few minutes.")).toBeInTheDocument();
  });

  it("is a 404 past the last page", async () => {
    mockFetchBlogPosts.mockResolvedValue(list([], 9, 30));

    await expect(BlogPage(props({ page: "9" }))).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
  });

  it("is a 404 past the backend's largest page (10000), with no request", async () => {
    const notFoundError = { digest: expect.stringContaining("404") };

    await expect(BlogPage(props({ page: "10001" }))).rejects.toMatchObject(notFoundError);
    await expect(generateMetadata(props({ page: "10001" }))).rejects.toMatchObject(notFoundError);
    expect(mockFetchBlogPosts).not.toHaveBeenCalled();
  });

  it("reads the backend's largest page itself", async () => {
    mockFetchBlogPosts.mockResolvedValue(list([summary("a", "A")], 10000, 120001));

    render(await BlogPage(props({ page: "10000" })));

    expect(mockFetchBlogPosts).toHaveBeenCalledWith(10000, 12, "en");
    expect(screen.getByRole("link", { name: /^A/ })).toHaveAttribute("href", "/blog/a");
  });
});
