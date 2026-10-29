import React from "react";
import { render as rtlRender, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { useUser } from "@auth0/nextjs-auth0";
import * as jobsApi from "@/lib/api/jobs";
import { logError } from "@/lib/logger";
import type { BoardFeedResponse, BoardStats, FeedItem } from "@/types/jobs.types";
import JobsPage, { generateMetadata } from "../page";

/** The app theme (its tokens) around every render, as in the app. */
const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

let mockSearch = "";

jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  usePathname: () => "/jobs",
  useSearchParams: () => new URLSearchParams(mockSearch),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));
jest.mock("next/headers", () => ({ headers: jest.fn() }));
jest.mock("@auth0/nextjs-auth0");
jest.mock("@/lib/api/jobs");
jest.mock("@/lib/logger", () => ({ logError: jest.fn() }));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));

const api = jobsApi as jest.Mocked<typeof jobsApi>;
const mockHeaders = headers as jest.Mock;
const mockFetch = jest.fn();

const POSTING = "0f8e9c1a-2b3c-4d5e-8f90-123456789abc";

const item: FeedItem = {
  postingId: POSTING,
  job: {
    id: "abc/def==",
    source: "fixture",
    title: "React Developer",
    company: "Acme",
    description: "Build things.",
    url: "https://acme.example/jobs/1",
    location: "Berlin",
    postedDate: "2026-10-01T00:00:00.000Z",
  },
  state: {
    firstFoundAt: "2026-10-01T00:00:00.000Z",
    lastFoundAt: "2026-10-01T00:00:00.000Z",
    seenAt: null,
    savedAt: null,
    hiddenAt: null,
    appliedAt: null,
    tailoredCvId: null,
  },
  isNew: false,
  isStale: false,
  providerLastSeenAt: "2026-10-07T00:00:00.000Z",
  match: null,
  scoreOutdated: false,
  outdatedReason: null,
};

const BOARD: BoardFeedResponse = {
  items: [item],
  total: 1,
  page: 1,
  limit: 20,
  hasMore: false,
  stacks: [{ key: "acme", company: "Acme", total: 1, postingIds: [POSTING] }],
  stackTotal: 1,
  search: { pending: false, degraded: false, unavailable: false },
};

const props = (searchParams: Record<string, string | string[]>) => ({
  searchParams: Promise.resolve(searchParams),
});

const STATS_URL = "http://api.test/api/v1/job-board/stats";
const STATS: BoardStats = {
  jobs: 21509,
  companies: 1966,
  checkedAt: "2026-10-15T06:30:00.000Z",
  computedAt: "2026-10-15T20:00:00.000Z",
};

/** The backend: the stats at their own URL (or `stats` as the answer there), the board's page anywhere else. */
const serveStats = (stats: { ok: boolean; status: number; body: unknown } = { ok: true, status: 200, body: STATS }) =>
  mockFetch.mockImplementation(async (url: string) =>
    url === STATS_URL
      ? { ok: stats.ok, status: stats.status, json: jest.fn().mockResolvedValue(stats.body) }
      : { ok: true, status: 200, json: jest.fn().mockResolvedValue(BOARD) }
  );

/** The fetch calls made to `url`. */
const callsTo = (url: string) => mockFetch.mock.calls.filter(([called]) => String(called) === url);

const ORIGINAL_ENV = process.env;

beforeEach(() => {
  jest.clearAllMocks();
  mockSearch = "";
  process.env = { ...ORIGINAL_ENV, NEXT_PUBLIC_API_URL: "http://api.test", JOBS_SSR_SHARED_KEY: "ssr-secret" };
  global.fetch = mockFetch as unknown as typeof fetch;
  (useUser as jest.Mock).mockReturnValue({ user: undefined, isLoading: false });
  const requestHeaders: Record<string, string> = {
    "x-forwarded-for": "6.6.6.6, 203.0.113.9",
    "user-agent": "Mozilla/5.0 (Visitor)",
  };
  mockHeaders.mockResolvedValue({ get: (name: string) => requestHeaders[name.toLowerCase()] ?? null });
  mockFetch.mockResolvedValue({ ok: true, status: 200, json: jest.fn().mockResolvedValue(BOARD) });
});

afterAll(() => {
  process.env = ORIGINAL_ENV;
});

describe("generateMetadata", () => {
  const NOINDEX = { index: false, follow: true };
  const BARE_TITLE = "Free Job Board: Browse the Latest Jobs";
  const BARE_DESCRIPTION =
    "Browse the newest jobs from company job boards and job sites. Filter by remote work, salary and seniority. " +
    "Sign up free to see how well you match each job.";
  // The root layout's default share image.
  const SHARE_IMAGE = {
    url: "https://curri-ai.com/og-image.png",
    width: 1200,
    height: 630,
    alt: "Curri - AI-Powered CV Builder",
  };

  it("keeps the bare board indexable, with its title, description and share cards", async () => {
    const metadata = await generateMetadata(props({}));

    expect(metadata.title).toBe(BARE_TITLE);
    expect(metadata.description).toBe(BARE_DESCRIPTION);
    expect(metadata.alternates?.canonical).toBe("/jobs");
    expect(metadata.robots).toBeUndefined();
    expect(metadata.openGraph).toEqual({
      type: "website",
      siteName: "Curri",
      url: "/jobs",
      title: BARE_TITLE,
      description: BARE_DESCRIPTION,
      images: [SHARE_IMAGE],
    });
    expect(metadata.twitter).toEqual({
      card: "summary_large_image",
      title: BARE_TITLE,
      description: BARE_DESCRIPTION,
      images: [SHARE_IMAGE.url],
    });
  });

  it("ignores unknown or invalid params when deciding indexability", async () => {
    const metadata = await generateMetadata(
      props({ q: "   ", page: "1", source: "Not Valid", utm_source: "news", where: "XX" })
    );

    expect(metadata.alternates?.canonical).toBe("/jobs");
    expect(metadata.robots).toBeUndefined();
  });

  it("names the words in the title, the description, the canonical URL and the share cards, and does not index a search", async () => {
    const metadata = await generateMetadata(props({ q: [" react developer ", "node"] }));

    const description =
      "Browse open react developer, node jobs from company job boards and job sites. " +
      "Filter by remote work, salary and seniority. Sign up free to see how well you match.";
    expect(metadata.title).toBe("react developer, node jobs");
    expect(metadata.description).toBe(description);
    expect(metadata.alternates?.canonical).toBe("/jobs?q=react%20developer&q=node");
    expect(metadata.robots).toEqual(NOINDEX);
    expect(metadata.openGraph).toMatchObject({
      url: "/jobs?q=react%20developer&q=node",
      title: "react developer, node jobs",
      description,
    });
    expect(metadata.twitter).toMatchObject({ title: "react developer, node jobs", description });
  });

  it.each([
    ["a Location", { where: "AR" }, "/jobs?where=AR"],
    ["a filter", { remote: "true" }, "/jobs?remote=true"],
    ["a sort", { sort: "posted" }, "/jobs?sort=posted"],
    ["a page", { page: "2" }, "/jobs?page=2"],
    ["a view", { view: "saved" }, "/jobs"],
    ["an open job", { job: POSTING }, "/jobs"],
  ])("follows but does not index a board with %s, its canonical without the job", async (_label, params, canonical) => {
    const metadata = await generateMetadata(props(params));

    expect(metadata.title).toBe(BARE_TITLE);
    expect(metadata.robots).toEqual(NOINDEX);
    expect(metadata.alternates?.canonical).toBe(canonical);
  });

  it("keeps the search, the filters and the page in the canonical URL, and drops the open job", async () => {
    const metadata = await generateMetadata(props({ job: POSTING, q: "react", page: "3", sort: "posted" }));

    expect(metadata.alternates?.canonical).toBe("/jobs?sort=posted&page=3&q=react");
    expect(metadata.robots).toEqual(NOINDEX);
  });

  it("names the board's size in the bare board's description once its stats load", async () => {
    serveStats();

    const metadata = await generateMetadata(props({}));

    const description =
      "Search 21,509 open jobs from 1,966 companies, free. Updated daily. Filter by remote work, salary and seniority.";
    expect(metadata.description).toBe(description);
    expect(metadata.openGraph).toMatchObject({ description });
    expect(metadata.twitter).toMatchObject({ description });
    expect(metadata.title).toBe(BARE_TITLE);
  });

  it("keeps today's description when the stats are not there (503, a failure, or an odd answer)", async () => {
    for (const answer of [
      { ok: false, status: 503, body: { code: "STATS_UNAVAILABLE" } },
      { ok: true, status: 200, body: { jobs: "many" } },
    ]) {
      serveStats(answer);
      expect((await generateMetadata(props({}))).description).toBe(BARE_DESCRIPTION);
    }
    mockFetch.mockRejectedValue(new Error("connection refused"));
    expect((await generateMetadata(props({}))).description).toBe(BARE_DESCRIPTION);
  });

  it("asks for no stats on any other URL: their words stay", async () => {
    serveStats();

    await generateMetadata(props({ q: "react" }));
    await generateMetadata(props({ remote: "true" }));

    expect(callsTo(STATS_URL)).toHaveLength(0);
  });
});

describe("JobsPage", () => {
  it("fetches the board's first page on the server with the visitor's IP and User-Agent, and shows it with no browser request", async () => {
    mockSearch = "q=react&where=AR";

    render(await JobsPage(props({ q: "react", where: "AR" })));

    const feedUrl = "http://api.test/api/v1/job-board/feed?sort=found&page=1&stack=true&q=react&where=AR";
    const [[url, init]] = callsTo(feedUrl);
    expect(url).toBe(feedUrl);
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(init.headers).toMatchObject({
      "x-curri-client-ip": "203.0.113.9",
      "x-curri-client-ua": "Mozilla/5.0 (Visitor)",
      "x-curri-ssr-key": "ssr-secret",
    });
    expect(screen.getByRole("heading", { level: 1, name: "react jobs" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "React Developer" })).toHaveAttribute(
      "href",
      "/jobs/fixture/abc%2Fdef%3D%3D"
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(api.getBoardFeed).not.toHaveBeenCalled();
  });

  it("renders when the server's fetch fails, and the browser loads the list", async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 503, json: jest.fn().mockResolvedValue({}) });
    api.getBoardFeed.mockResolvedValue(BOARD);

    render(await JobsPage(props({})));

    expect(logError).toHaveBeenCalledWith("Job board feed failed", expect.anything());
    expect(await screen.findByRole("link", { name: "React Developer" })).toBeInTheDocument();
    await waitFor(() =>
      expect(api.getBoardFeed).toHaveBeenCalledWith(
        expect.objectContaining({ scope: "board", view: "all", stack: true })
      )
    );
  });

  it("shows the board's stats under the h1, asked once without the visitor's headers and kept 5 minutes", async () => {
    serveStats();

    render(await JobsPage(props({})));

    const [[, init]] = callsTo(STATS_URL);
    expect(init.headers).toEqual({ Accept: "application/json" });
    expect(init.next).toEqual({ revalidate: 300 });
    expect(init.cache).toBeUndefined();
    expect(init.signal).toBeInstanceOf(AbortSignal);
    const heading = screen.getByRole("heading", { level: 1, name: "Latest jobs" });
    expect(heading.nextElementSibling).toHaveTextContent(
      "21,509 open jobs from 1,966 companies. Updated daily; company job boards last checked Oct 15, 2026."
    );
  });

  it("renders without the stats line when the stats fail", async () => {
    serveStats({ ok: false, status: 503, body: { code: "STATS_UNAVAILABLE" } });

    render(await JobsPage(props({})));

    expect(screen.getByRole("link", { name: "React Developer" })).toBeInTheDocument();
    expect(screen.queryByText(/open jobs from/)).not.toBeInTheDocument();
    expect(logError).not.toHaveBeenCalled();
  });

  it("rethrows Next.js control-flow errors instead of hiding them", async () => {
    let controlFlowError: unknown;
    try {
      notFound();
    } catch (error) {
      controlFlowError = error;
    }
    mockFetch.mockRejectedValue(controlFlowError);

    await expect(JobsPage(props({ q: "react" }))).rejects.toBe(controlFlowError);
  });
});
