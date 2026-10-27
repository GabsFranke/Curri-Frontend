import { notFound } from "next/navigation";
import { logError } from "@/lib/logger";
import {
  BLOG_REVALIDATE_S,
  BLOG_TIMEOUT_MS,
  BlogRequestError,
  fetchBlogPost,
  fetchBlogPosts,
  fetchBlogSitemapEntries,
} from "../blogServer";

jest.mock("@/lib/logger", () => ({ logError: jest.fn() }));

const mockFetch = jest.fn();

const jsonResponse = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  json: jest.fn().mockResolvedValue(body),
});

const summary = (slug: string, updatedAt = "2026-10-20T10:00:00.000Z") => ({
  slug,
  title: `Title ${slug}`,
  description: "Description",
  excerpt: "Excerpt",
  coverImageUrl: `/blog/images/${slug}/cover.webp`,
  coverImageAlt: "Cover",
  publishedAt: "2026-10-19T10:00:00.000Z",
  updatedAt,
});

const post = {
  ...summary("tailor-your-cv"),
  bodyMarkdown: "## Hello",
  images: [{ url: "/blog/images/tailor-your-cv/cover.webp", alt: "Cover", width: 1440, height: 900 }],
};

const ORIGINAL_ENV = process.env;

beforeEach(() => {
  process.env = {
    ...ORIGINAL_ENV,
    NEXT_PUBLIC_API_URL: "https://api.curri-ai.com/",
    JOBS_SSR_SHARED_KEY: "ssr-secret",
  };
  mockFetch.mockReset();
  global.fetch = mockFetch as unknown as typeof fetch;
});

afterAll(() => {
  process.env = ORIGINAL_ENV;
});

const calls = () =>
  mockFetch.mock.calls.map(([url, init]) => ({
    url: url as string,
    init: init as RequestInit & { headers: Record<string, string>; next?: { revalidate?: number } },
  }));
const lastCall = () => calls()[calls().length - 1];

describe("fetchBlogPosts", () => {
  it("reads a page of posts with the SSR key, kept by the Next server for 5 minutes", async () => {
    const body = { items: [summary("a")], page: 2, pageSize: 12, total: 13 };
    mockFetch.mockResolvedValue(jsonResponse(200, body));

    await expect(fetchBlogPosts(2)).resolves.toEqual(body);

    const { url, init } = lastCall();
    expect(url).toBe("https://api.curri-ai.com/api/v1/blog/posts?page=2&pageSize=12");
    expect(init.headers).toEqual({ Accept: "application/json", "x-curri-ssr-key": "ssr-secret" });
    expect(BLOG_REVALIDATE_S).toBe(300);
    expect(init.next?.revalidate).toBe(300);
    expect(init.cache).toBeUndefined();
  });

  it("sends no SSR key when none is set", async () => {
    delete process.env.JOBS_SSR_SHARED_KEY;
    mockFetch.mockResolvedValue(jsonResponse(200, { items: [], page: 1, pageSize: 12, total: 0 }));

    await fetchBlogPosts();

    expect(lastCall().url).toBe("https://api.curri-ai.com/api/v1/blog/posts?page=1&pageSize=12");
    expect(lastCall().init.headers).toEqual({ Accept: "application/json" });
  });

  it("keeps the page and page size within the backend's limits", async () => {
    mockFetch.mockResolvedValue(jsonResponse(200, { items: [], page: 1, pageSize: 50, total: 0 }));

    await fetchBlogPosts(0, 500);

    expect(lastCall().url).toBe("https://api.curri-ai.com/api/v1/blog/posts?page=1&pageSize=50");
  });

  it("gives up after 8 seconds", async () => {
    const timeout = jest.spyOn(AbortSignal, "timeout");
    try {
      mockFetch.mockResolvedValue(jsonResponse(200, { items: [], page: 1, pageSize: 12, total: 0 }));

      await fetchBlogPosts();
      expect(BLOG_TIMEOUT_MS).toBe(8000);
      expect(timeout).toHaveBeenCalledWith(8000);
      expect(lastCall().init.signal).toBe(timeout.mock.results[0].value);
    } finally {
      timeout.mockRestore();
    }
  });

  it.each([400, 404, 500, 503])("throws BlogRequestError on %i", async (status) => {
    mockFetch.mockResolvedValue(jsonResponse(status, { statusCode: status }));

    const error = await fetchBlogPosts().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(BlogRequestError);
    expect(error).toMatchObject({ status });
  });

  it("rejects on a network failure", async () => {
    mockFetch.mockRejectedValue(new TypeError("fetch failed"));

    await expect(fetchBlogPosts()).rejects.toThrow("fetch failed");
  });

  it("throws when NEXT_PUBLIC_API_URL is missing, without a request", async () => {
    delete process.env.NEXT_PUBLIC_API_URL;

    await expect(fetchBlogPosts()).rejects.toThrow("NEXT_PUBLIC_API_URL is not set");
    expect(mockFetch).not.toHaveBeenCalled();
  });
});

describe("fetchBlogPost", () => {
  it("reads the post by its slug, with the SSR key, kept for 5 minutes", async () => {
    mockFetch.mockResolvedValue(jsonResponse(200, post));

    await expect(fetchBlogPost("tailor-your-cv")).resolves.toEqual(post);

    const { url, init } = lastCall();
    expect(url).toBe("https://api.curri-ai.com/api/v1/blog/posts/tailor-your-cv");
    expect(init.headers["x-curri-ssr-key"]).toBe("ssr-secret");
    expect(init.next?.revalidate).toBe(300);
  });

  it("returns null on 404", async () => {
    mockFetch.mockResolvedValue(jsonResponse(404, { statusCode: 404 }));

    await expect(fetchBlogPost("missing-post")).resolves.toBeNull();
  });

  it.each([
    ["uppercase", "Tailor-Your-CV"],
    ["a path", "a/../b"],
    ["an encoded path", "a%2Fb"],
    ["a leading dash", "-a"],
    ["81 characters", "a".repeat(81)],
  ])("returns null for a slug with %s, without a request", async (_label, slug) => {
    await expect(fetchBlogPost(slug)).resolves.toBeNull();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it.each([429, 500])("throws BlogRequestError on %i", async (status) => {
    mockFetch.mockResolvedValue(jsonResponse(status, {}));

    await expect(fetchBlogPost("tailor-your-cv")).rejects.toMatchObject({ name: "BlogRequestError", status });
  });

  it("rejects on a timeout", async () => {
    mockFetch.mockRejectedValue(new DOMException("The operation was aborted due to timeout", "TimeoutError"));

    await expect(fetchBlogPost("tailor-your-cv")).rejects.toMatchObject({ name: "TimeoutError" });
  });
});

describe("fetchBlogSitemapEntries", () => {
  it("pages through every post, 50 at a time, kept for an hour", async () => {
    const first = Array.from({ length: 50 }, (_, i) => summary(`post-${i}`));
    const second = [summary("post-50", "2026-10-25T08:00:00.000Z")];
    mockFetch
      .mockResolvedValueOnce(jsonResponse(200, { items: first, page: 1, pageSize: 50, total: 51 }))
      .mockResolvedValueOnce(jsonResponse(200, { items: second, page: 2, pageSize: 50, total: 51 }));

    const entries = await fetchBlogSitemapEntries();

    expect(calls().map(({ url }) => url)).toEqual([
      "https://api.curri-ai.com/api/v1/blog/posts?page=1&pageSize=50",
      "https://api.curri-ai.com/api/v1/blog/posts?page=2&pageSize=50",
    ]);
    expect(calls().every(({ init }) => init.next?.revalidate === 3600)).toBe(true);
    expect(entries).toHaveLength(51);
    expect(entries[0]).toEqual({ slug: "post-0", updatedAt: "2026-10-20T10:00:00.000Z" });
    expect(entries[50]).toEqual({ slug: "post-50", updatedAt: "2026-10-25T08:00:00.000Z" });
  });

  it("stops after a short page", async () => {
    mockFetch.mockResolvedValue(jsonResponse(200, { items: [summary("only")], page: 1, pageSize: 50, total: 1 }));

    await expect(fetchBlogSitemapEntries()).resolves.toEqual([
      { slug: "only", updatedAt: "2026-10-20T10:00:00.000Z" },
    ]);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("stops after 50 pages whatever the total says", async () => {
    mockFetch.mockImplementation(async () =>
      jsonResponse(200, {
        items: Array.from({ length: 50 }, (_, i) => summary(`post-${i}`)),
        page: 1,
        pageSize: 50,
        total: 1_000_000,
      })
    );

    await expect(fetchBlogSitemapEntries()).resolves.toHaveLength(2500);
    expect(mockFetch).toHaveBeenCalledTimes(50);
  });

  it.each([
    ["a non-OK answer", () => mockFetch.mockResolvedValue(jsonResponse(503, {}))],
    ["a network failure", () => mockFetch.mockRejectedValue(new TypeError("fetch failed"))],
    [
      "a failure on a later page",
      () =>
        mockFetch
          .mockResolvedValueOnce(
            jsonResponse(200, {
              items: Array.from({ length: 50 }, (_, i) => summary(`post-${i}`)),
              page: 1,
              pageSize: 50,
              total: 60,
            })
          )
          .mockRejectedValueOnce(new TypeError("fetch failed")),
    ],
    ["a missing API URL", () => delete process.env.NEXT_PUBLIC_API_URL],
  ])("returns [] on %s, logged", async (_label, arrange) => {
    arrange();

    await expect(fetchBlogSitemapEntries()).resolves.toEqual([]);
    expect(logError).toHaveBeenCalledWith("Blog sitemap entries failed; the sitemap lists no posts", expect.anything());
  });

  it("rethrows Next.js control-flow errors", async () => {
    let controlFlowError: unknown;
    try {
      notFound();
    } catch (error) {
      controlFlowError = error;
    }
    mockFetch.mockRejectedValue(controlFlowError);

    await expect(fetchBlogSitemapEntries()).rejects.toBe(controlFlowError);
    expect(logError).not.toHaveBeenCalled();
  });
});
