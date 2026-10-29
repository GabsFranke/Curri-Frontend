import { headers } from "next/headers";
import {
  BOARD_FEED_TIMEOUT_MS,
  JOB_DETAIL_TIMEOUT_MS,
  PublicJobsRequestError,
  fetchBoardFeed,
  fetchBoardStats,
  fetchNewestBoardJobs,
  fetchPublicJob,
  fetchPublicJobs,
} from "../publicJobsServer";

jest.mock("next/headers", () => ({ headers: jest.fn() }));
jest.mock("@/lib/logger", () => ({ logError: jest.fn() }));

const mockHeaders = headers as jest.Mock;
const mockFetch = jest.fn();

/** Minimal stand-in for the ReadonlyHeaders returned by next/headers. */
const requestHeaders = (values: Record<string, string>) => ({
  get: (name: string) => values[name.toLowerCase()] ?? null,
});

const jsonResponse = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  json: jest.fn().mockResolvedValue(body),
});

const job = {
  id: "abc/def==",
  source: "jsearch",
  title: "Dev",
  company: "Acme",
  description: "Full text",
  url: "",
  location: "Remote",
  postedDate: "2026-10-01T00:00:00.000Z",
};

const ORIGINAL_ENV = process.env;

beforeEach(() => {
  process.env = {
    ...ORIGINAL_ENV,
    NEXT_PUBLIC_API_URL: "http://api.test/",
    JOBS_SSR_SHARED_KEY: "ssr-secret",
  };
  global.fetch = mockFetch as unknown as typeof fetch;
  mockHeaders.mockResolvedValue(
    requestHeaders({ "x-forwarded-for": "6.6.6.6, 10.0.0.1 , 203.0.113.9 " })
  );
});

afterAll(() => {
  process.env = ORIGINAL_ENV;
});

const lastCall = () => {
  const [url, init] = mockFetch.mock.calls[mockFetch.mock.calls.length - 1];
  return { url: url as string, init: init as RequestInit & { headers: Record<string, string> } };
};

describe("fetchPublicJobs", () => {
  it("builds the URL, disables caching and sends the SSR identity headers", async () => {
    const body = { jobs: [job], total: 1, page: 2, limit: 20, hasMore: false, degraded: false, providers: ["jsearch"] };
    mockFetch.mockResolvedValue(jsonResponse(200, body));

    await expect(
      fetchPublicJobs({ q: "  react dev ", page: 2, limit: 20, remote: false, source: "jsearch" })
    ).resolves.toEqual(body);

    const { url, init } = lastCall();
    expect(url).toBe(
      "http://api.test/api/v1/jobs/search?q=react+dev&page=2&limit=20&remote=false&source=jsearch"
    );
    expect(init.cache).toBe("no-store");
    expect(init.headers).toEqual({
      Accept: "application/json",
      "x-curri-client-ip": "203.0.113.9",
      "x-curri-ssr-key": "ssr-secret",
    });
  });

  it("never forwards x-forwarded-for itself", async () => {
    mockFetch.mockResolvedValue(jsonResponse(200, {}));

    await fetchPublicJobs({ q: "x" });
    expect(lastCall().init.headers).not.toHaveProperty("x-forwarded-for");
  });

  it("uses a single x-forwarded-for entry as the client ip", async () => {
    mockHeaders.mockResolvedValue(requestHeaders({ "x-forwarded-for": "198.51.100.7" }));
    mockFetch.mockResolvedValue(jsonResponse(200, {}));

    await fetchPublicJobs({ q: "x" });
    expect(lastCall().init.headers["x-curri-client-ip"]).toBe("198.51.100.7");
  });

  it("omits the identity headers when they are unavailable", async () => {
    delete process.env.JOBS_SSR_SHARED_KEY;
    mockHeaders.mockResolvedValue(requestHeaders({}));
    mockFetch.mockResolvedValue(jsonResponse(200, {}));

    await fetchPublicJobs();
    expect(lastCall().url).toBe("http://api.test/api/v1/jobs/search");
    expect(lastCall().init.headers).toEqual({ Accept: "application/json" });
  });

  it("clamps params to the backend limits and drops an invalid source", async () => {
    mockFetch.mockResolvedValue(jsonResponse(200, {}));

    await fetchPublicJobs({ q: "a".repeat(250), page: 999, limit: 0.5, source: "Bad Source" });
    const url = new URL(lastCall().url);
    expect(url.searchParams.get("q")).toHaveLength(200);
    expect(url.searchParams.get("page")).toBe("50");
    expect(url.searchParams.get("limit")).toBe("1");
    expect(url.searchParams.has("source")).toBe(false);
    expect(url.searchParams.has("remote")).toBe(false);
  });

  it("throws PublicJobsRequestError with status and code on non-OK", async () => {
    mockFetch.mockResolvedValue(
      jsonResponse(400, {
        statusCode: 400,
        message: { statusCode: 400, error: "Bad Request", code: "UNKNOWN_SOURCE", message: "Unknown source" },
      })
    );

    const error = await fetchPublicJobs({ q: "x", source: "nope" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PublicJobsRequestError);
    expect(error).toMatchObject({ status: 400, code: "UNKNOWN_SOURCE" });
  });

  it("throws on 429 with a non-JSON body", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 429,
      json: jest.fn().mockRejectedValue(new SyntaxError("Unexpected token")),
    });

    await expect(fetchPublicJobs({ q: "x" })).rejects.toMatchObject({ status: 429, code: null });
  });

  it("throws when NEXT_PUBLIC_API_URL is missing", async () => {
    delete process.env.NEXT_PUBLIC_API_URL;

    await expect(fetchPublicJobs({ q: "x" })).rejects.toThrow("NEXT_PUBLIC_API_URL is not set");
    expect(mockFetch).not.toHaveBeenCalled();
  });
});

describe("fetchBoardFeed", () => {
  const board = {
    items: [],
    total: 0,
    page: 1,
    limit: 20,
    hasMore: false,
    search: { pending: false, degraded: false, unavailable: false },
  };

  it("asks the board's feed with its keys only, and forwards the visitor's IP and User-Agent", async () => {
    mockHeaders.mockResolvedValue(
      requestHeaders({ "x-forwarded-for": "6.6.6.6, 203.0.113.9", "user-agent": "Mozilla/5.0 (Visitor)" })
    );
    mockFetch.mockResolvedValue(jsonResponse(200, board));

    await expect(
      fetchBoardFeed({
        view: "all",
        sort: "found",
        page: 2,
        scope: "board",
        q: ["react", "node"],
        where: "AR,BR",
        stack: true,
      })
    ).resolves.toEqual(board);

    const { url, init } = lastCall();
    expect(url).toBe("http://api.test/api/v1/job-board/feed?sort=found&page=2&stack=true&q=react&q=node&where=AR%2CBR");
    expect(init.cache).toBe("no-store");
    expect(init.headers).toEqual({
      Accept: "application/json",
      "x-curri-client-ip": "203.0.113.9",
      "x-curri-client-ua": "Mozilla/5.0 (Visitor)",
      "x-curri-ssr-key": "ssr-secret",
    });
  });

  it("cuts the User-Agent to 512 characters", async () => {
    mockHeaders.mockResolvedValue(requestHeaders({ "user-agent": "a".repeat(600) }));
    mockFetch.mockResolvedValue(jsonResponse(200, board));

    await fetchBoardFeed({});
    expect(lastCall().init.headers["x-curri-client-ua"]).toBe("a".repeat(512));
  });

  it("gives up after 8 seconds", async () => {
    const timeout = jest.spyOn(AbortSignal, "timeout");
    try {
      mockFetch.mockResolvedValue(jsonResponse(200, board));

      await fetchBoardFeed({});
      expect(BOARD_FEED_TIMEOUT_MS).toBe(8000);
      expect(timeout).toHaveBeenCalledWith(8000);
      expect(lastCall().init.signal).toBe(timeout.mock.results[0].value);
    } finally {
      // Also after a failed expect: the next tests get the real AbortSignal.timeout.
      timeout.mockRestore();
    }
  });

  it("throws PublicJobsRequestError on a 429", async () => {
    mockFetch.mockResolvedValue(
      jsonResponse(429, { statusCode: 429, message: "ThrottlerException: Too Many Requests" })
    );

    await expect(fetchBoardFeed({ q: ["react"] })).rejects.toMatchObject({
      name: "PublicJobsRequestError",
      status: 429,
    });
  });
});

describe("fetchBoardStats", () => {
  const stats = {
    jobs: 21509,
    companies: 1966,
    checkedAt: "2026-10-15T06:30:00.000Z",
    computedAt: "2026-10-15T20:00:00.000Z",
  };

  it("reads the board's stats with no visitor headers, kept by the Next server", async () => {
    mockFetch.mockResolvedValue(jsonResponse(200, stats));

    await expect(fetchBoardStats()).resolves.toEqual(stats);
    const { url, init } = lastCall();
    expect(url).toBe("http://api.test/api/v1/job-board/stats");
    expect(init.headers).toEqual({ Accept: "application/json" });
    expect((init as { next?: { revalidate?: number } }).next?.revalidate).toBeGreaterThan(0);
  });

  it.each([
    ["an empty board (never \"0 open jobs\")", jsonResponse(200, { ...stats, jobs: 0, companies: 0 })],
    ["503 STATS_UNAVAILABLE", jsonResponse(503, { statusCode: 503, message: { code: "STATS_UNAVAILABLE" } })],
    ["an answer that is not the stats", jsonResponse(200, { jobs: "many", companies: 3, computedAt: "x" })],
  ])("returns null for %s", async (_label, response) => {
    mockFetch.mockResolvedValue(response);

    await expect(fetchBoardStats()).resolves.toBeNull();
  });

  it("returns null when the request fails", async () => {
    mockFetch.mockRejectedValue(new Error("network down"));

    await expect(fetchBoardStats()).resolves.toBeNull();
  });
});

describe("fetchNewestBoardJobs", () => {
  const item = (postingId: string, company: string) => ({ postingId, job: { ...job, id: postingId, company } });
  const stacked = {
    items: [item("a1", "Acme"), item("a2", "Acme"), item("b1", "Beta"), item("c1", "Core"), item("c2", "Core")],
    total: 5,
    page: 1,
    limit: 12,
    hasMore: false,
    stacks: [
      { key: "acme", company: "Acme", total: 2, postingIds: ["a1", "a2"] },
      { key: "beta", company: "Beta", total: 1, postingIds: ["b1"] },
      { key: "core", company: "Core", total: 2, postingIds: ["c1", "c2"] },
    ],
  };

  it("asks the bare board's stacked feed with no visitor headers, kept by the Next server, one job per company", async () => {
    mockFetch.mockResolvedValue(jsonResponse(200, stacked));

    const items = await fetchNewestBoardJobs(12);
    expect(items.map((entry) => entry.postingId)).toEqual(["a1", "b1", "c1"]);
    const { url, init } = lastCall();
    expect(url).toBe("http://api.test/api/v1/job-board/feed?sort=found&page=1&limit=12&stack=true");
    expect(init.headers).toEqual({ Accept: "application/json" });
    expect(init.cache).toBeUndefined();
    expect((init as { next?: { revalidate?: number } }).next?.revalidate).toBeGreaterThan(0);
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("keeps a flat page's items, at most `limit`", async () => {
    mockFetch.mockResolvedValue(jsonResponse(200, { ...stacked, stacks: undefined }));

    await expect(fetchNewestBoardJobs(2)).resolves.toHaveLength(2);
  });

  it.each([
    ["a non-OK status", () => mockFetch.mockResolvedValue(jsonResponse(503, { statusCode: 503 }))],
    ["a failed request", () => mockFetch.mockRejectedValue(new Error("network down"))],
    ["an answer without items", () => mockFetch.mockResolvedValue(jsonResponse(200, { total: 0 }))],
  ])("returns an empty list on %s", async (_label, arrange) => {
    arrange();

    await expect(fetchNewestBoardJobs()).resolves.toEqual([]);
  });
});

describe("fetchPublicJob", () => {
  it("encodes ids with / and = and unwraps the job", async () => {
    mockFetch.mockResolvedValue(jsonResponse(200, { job }));

    await expect(fetchPublicJob("jsearch", "abc/def==")).resolves.toEqual(job);
    const { url, init } = lastCall();
    expect(url).toBe("http://api.test/api/v1/jobs/jsearch/abc%2Fdef%3D%3D");
    expect(init.cache).toBe("no-store");
    expect(init.headers["x-curri-ssr-key"]).toBe("ssr-secret");
  });

  it("gives up after 8 seconds", async () => {
    const timeout = jest.spyOn(AbortSignal, "timeout");
    try {
      mockFetch.mockResolvedValue(jsonResponse(200, { job }));

      await fetchPublicJob("jsearch", "abc");
      expect(JOB_DETAIL_TIMEOUT_MS).toBe(8000);
      expect(timeout).toHaveBeenCalledWith(8000);
      expect(lastCall().init.signal).toBe(timeout.mock.results[0].value);
    } finally {
      timeout.mockRestore();
    }
  });

  it.each([400, 404])("returns null on %i", async (status) => {
    mockFetch.mockResolvedValue(
      jsonResponse(status, { statusCode: status, message: { message: "x", code: "JOB_NOT_FOUND" } })
    );

    await expect(fetchPublicJob("jsearch", "missing")).resolves.toBeNull();
  });

  it("throws PublicJobsRequestError on 503 PROVIDER_UNAVAILABLE", async () => {
    mockFetch.mockResolvedValue(
      jsonResponse(503, {
        statusCode: 503,
        message: { statusCode: 503, error: "Service Unavailable", code: "PROVIDER_UNAVAILABLE", message: "Provider down" },
      })
    );

    await expect(fetchPublicJob("jsearch", "x")).rejects.toMatchObject({
      name: "PublicJobsRequestError",
      status: 503,
      code: "PROVIDER_UNAVAILABLE",
    });
  });

  it.each([
    ["an invalid source", "Bad Source", "x"],
    ["an empty id", "jsearch", ""],
    ["an id over 512 chars", "jsearch", "a".repeat(513)],
    ["a control character", "jsearch", "a\nb"],
  ])("returns null without a request for %s", async (_label, source, jobId) => {
    await expect(fetchPublicJob(source, jobId)).resolves.toBeNull();
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
