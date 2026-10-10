import { fireEvent, render, screen } from "@testing-library/react";
import { notFound } from "next/navigation";
import type { JobListing, PublicJobSearchResponse } from "@/types/jobs.types";
import { PublicJobsRequestError, fetchPublicJobs } from "@/lib/jobs/publicJobsServer";
import JobsPage, { generateMetadata } from "../page";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  useRouter: () => ({ push: mockPush }),
}));
jest.mock("@/lib/jobs/publicJobsServer", () => ({
  ...jest.requireActual("@/lib/jobs/publicJobsServer"),
  fetchPublicJobs: jest.fn(),
}));
jest.mock("@/lib/logger", () => ({ logError: jest.fn() }));

const mockFetchPublicJobs = fetchPublicJobs as jest.Mock;

const job: JobListing = {
  id: "abc/def==",
  source: "jsearch",
  title: "React Developer",
  company: "Acme",
  description: "Build things.",
  url: "https://acme.example/jobs/1",
  location: "Berlin",
  postedDate: "2026-10-01T00:00:00.000Z",
};

const response = (overrides: Partial<PublicJobSearchResponse> = {}): PublicJobSearchResponse => ({
  jobs: [job],
  total: 45,
  page: 1,
  limit: 20,
  hasMore: true,
  degraded: false,
  unavailable: false,
  providers: ["jsearch", "fixture"],
  ...overrides,
});

const props = (searchParams: Record<string, string | string[]>) => ({
  searchParams: Promise.resolve(searchParams),
});

async function renderPage(searchParams: Record<string, string | string[]>) {
  render(await JobsPage(props(searchParams)));
}

describe("generateMetadata", () => {
  const NOINDEX = { index: false, follow: true };

  it("keeps the bare job board indexable", async () => {
    const metadata = await generateMetadata(props({}));

    expect(metadata.title).toBe("Job board");
    expect(metadata.alternates?.canonical).toBe("/jobs");
    expect(metadata.robots).toBeUndefined();
  });

  it("ignores unknown or invalid params when deciding indexability", async () => {
    const metadata = await generateMetadata(
      props({ q: "   ", page: "1", source: "Not Valid", utm_source: "news" })
    );

    expect(metadata.alternates?.canonical).toBe("/jobs");
    expect(metadata.robots).toBeUndefined();
  });

  it("uses the keyword in the title and the canonical URL, and does not index keyword pages", async () => {
    const metadata = await generateMetadata(props({ q: " react developer ", page: "1" }));

    expect(metadata.title).toBe("react developer jobs");
    expect(metadata.description).toContain("react developer");
    expect(metadata.alternates?.canonical).toBe("/jobs?q=react+developer");
    expect(metadata.robots).toEqual(NOINDEX);
  });

  it.each([
    ["remote", { remote: "true" }],
    ["page", { page: "2" }],
  ])("does not index a filtered board (%s)", async (_label, searchParams) => {
    const metadata = await generateMetadata(props(searchParams));

    expect(metadata.title).toBe("Job board");
    expect(metadata.alternates?.canonical).toBe("/jobs");
    expect(metadata.robots).toEqual(NOINDEX);
  });

  it.each([
    ["a legacy source", { source: "jsearch" }],
    ["remote=false", { remote: "false" }],
  ])("ignores %s: it is the bare board", async (_label, searchParams) => {
    const metadata = await generateMetadata(props(searchParams));

    expect(metadata.alternates?.canonical).toBe("/jobs");
    expect(metadata.robots).toBeUndefined();
  });

  it("does not index keyword pages after the first", async () => {
    const metadata = await generateMetadata(props({ q: "react", page: "3" }));

    expect(metadata.robots).toEqual(NOINDEX);
    expect(metadata.alternates?.canonical).toBe("/jobs?q=react");
  });
});

describe("JobsPage", () => {
  it("fetches with the parsed search params and links each card to its encoded detail page", async () => {
    mockFetchPublicJobs.mockResolvedValue(response());

    await renderPage({ q: "react", page: "99", remote: "true" });

    expect(mockFetchPublicJobs).toHaveBeenCalledWith({ q: "react", page: 50, remote: true });
    expect(screen.getByRole("heading", { level: 1, name: "react jobs" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "React Developer" })).toHaveAttribute(
      "href",
      "/jobs/jsearch/abc%2Fdef%3D%3D"
    );
    expect(screen.getByText("45 jobs found")).toBeInTheDocument();
  });

  it("renders pagination as links that keep the keyword and filters", async () => {
    mockFetchPublicJobs.mockResolvedValue(response({ page: 2 }));

    await renderPage({ q: "react", remote: "true", page: "2" });

    expect(screen.getByRole("link", { name: "Go to page 3" })).toHaveAttribute(
      "href",
      "/jobs?q=react&remote=true&page=3"
    );
    expect(screen.getByRole("link", { name: "Go to page 1" })).toHaveAttribute(
      "href",
      "/jobs?q=react&remote=true"
    );
  });

  it("ignores a legacy source and remote=false from old links: no hidden provider or on-site filter", async () => {
    mockFetchPublicJobs.mockResolvedValue(response({ page: 2 }));

    await renderPage({ q: "react", source: "jsearch", remote: "false", page: "2" });

    expect(mockFetchPublicJobs).toHaveBeenCalledWith({ q: "react", page: 2, remote: undefined });
    expect(mockFetchPublicJobs.mock.calls[0][0]).not.toHaveProperty("source");
    expect(screen.getByRole("switch", { name: "Remote only" })).not.toBeChecked();
    expect(screen.getByRole("link", { name: "Go to page 3" })).toHaveAttribute("href", "/jobs?q=react&page=3");

    fireEvent.click(screen.getByRole("switch", { name: "Remote only" }));
    expect(mockPush).toHaveBeenLastCalledWith("/jobs?q=react&remote=true");
  });

  it("navigates to page 1 with the new filter or keyword", async () => {
    mockFetchPublicJobs.mockResolvedValue(response());

    await renderPage({ q: "react", page: "2" });

    const remoteOnly = screen.getByRole("switch", { name: "Remote only" });
    expect(remoteOnly).not.toBeChecked();
    fireEvent.click(remoteOnly);
    expect(mockPush).toHaveBeenLastCalledWith("/jobs?q=react&remote=true");

    fireEvent.change(screen.getByRole("searchbox", { name: "Search jobs" }), {
      target: { value: "  vue  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(mockPush).toHaveBeenLastCalledWith("/jobs?q=vue");
  });

  it("turns Remote only off, and offers no source filter or provider names", async () => {
    mockFetchPublicJobs.mockResolvedValue(response());

    const { container } = render(await JobsPage(props({ q: "react", remote: "true" })));

    const remoteOnly = screen.getByRole("switch", { name: "Remote only" });
    expect(remoteOnly).toBeChecked();
    fireEvent.click(remoteOnly);
    expect(mockPush).toHaveBeenLastCalledWith("/jobs?q=react");
    expect(screen.queryByRole("button", { name: /jsearch|fixture/i })).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent(/jsearch|fixture|via /i);
  });

  it("credits Himalayas under the results when a shown job comes from it, and only then", async () => {
    const remote: JobListing = {
      ...job,
      id: "canonical--software-developer-backend-saas",
      source: "himalayas",
      url: "https://himalayas.app/companies/canonical/jobs/software-developer-backend-saas",
      isRemote: true,
      attribution: {
        name: "Himalayas",
        url: "https://himalayas.app/companies/canonical/jobs/software-developer-backend-saas",
      },
      syndicationAllowed: false,
    };
    mockFetchPublicJobs.mockResolvedValue(response({ jobs: [job, remote] }));
    await renderPage({ q: "developer" });

    const credit = screen.getByRole("link", { name: "Remote jobs from Himalayas" });
    expect(credit).toHaveAttribute("href", "https://himalayas.app");
    const list = screen.getByRole("list", { name: "Jobs for developer" });
    expect(list.compareDocumentPosition(credit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows no credit line when no shown job has an attribution", async () => {
    mockFetchPublicJobs.mockResolvedValue(response());
    await renderPage({ q: "react" });

    expect(screen.queryByRole("link", { name: /jobs from/i })).not.toBeInTheDocument();
  });

  it("shows the backend message in the empty state", async () => {
    mockFetchPublicJobs.mockResolvedValue(
      response({ jobs: [], total: 0, hasMore: false, message: "Enter a keyword to search jobs." })
    );

    await renderPage({});

    expect(screen.getByRole("heading", { name: "Find your next role" })).toBeInTheDocument();
    expect(screen.getByText("Enter a keyword to search jobs.")).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: /pagination/i })).not.toBeInTheDocument();
  });

  it("shows a degraded warning when a provider failed", async () => {
    mockFetchPublicJobs.mockResolvedValue(response({ degraded: true }));

    await renderPage({ q: "react" });

    expect(screen.getByText(/results may be incomplete/)).toBeInTheDocument();
  });

  it("calls an outage of every source an outage, not an empty result", async () => {
    mockFetchPublicJobs.mockResolvedValue(
      response({ jobs: [], total: 0, hasMore: false, degraded: true, unavailable: true, message: "No jobs found." })
    );

    await renderPage({ q: "react" });

    expect(screen.getByRole("heading", { name: "Search unavailable" })).toBeInTheDocument();
    expect(
      screen.getByText("Job search is temporarily unavailable. Please try again in a few minutes.")
    ).toBeInTheDocument();
    expect(screen.queryByText(/results may be incomplete/)).not.toBeInTheDocument();
    expect(screen.queryByText(/No jobs found/)).not.toBeInTheDocument();
  });

  it("does not suggest a broader search when some sources failed and nothing was found", async () => {
    mockFetchPublicJobs.mockResolvedValue(
      response({ jobs: [], total: 0, hasMore: false, degraded: true, message: "No jobs found. Try a broader search." })
    );

    await renderPage({ q: "react" });

    expect(screen.getByText(/results may be incomplete/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No jobs found" })).toBeInTheDocument();
    expect(screen.getByText("No jobs found.")).toBeInTheDocument();
    expect(screen.queryByText(/broader search/)).not.toBeInTheDocument();
  });

  it("says no jobs were found when the sources answered with nothing", async () => {
    mockFetchPublicJobs.mockResolvedValue(response({ jobs: [], total: 0, hasMore: false }));

    await renderPage({ q: "react" });

    expect(screen.getByRole("heading", { name: "No jobs found" })).toBeInTheDocument();
    expect(screen.getByText("No jobs found. Try a broader search.")).toBeInTheDocument();
    expect(screen.queryByText(/temporarily unavailable/)).not.toBeInTheDocument();
  });

  it("credits the exchange rates under the results when a shown salary was converted, and only then", async () => {
    const converted: JobListing = {
      ...job,
      id: "ars-1",
      salaryMin: 24_000_000,
      salaryMax: 36_000_000,
      salaryCurrency: "ARS",
      salaryMinUsd: 24_000,
      salaryMaxUsd: 36_000,
    };
    mockFetchPublicJobs.mockResolvedValue(response({ jobs: [job, converted] }));
    const { unmount } = render(await JobsPage(props({ q: "react" })));

    expect(screen.getByRole("link", { name: "Rates By Exchange Rate API" })).toHaveAttribute(
      "href",
      "https://www.exchangerate-api.com"
    );
    unmount();

    mockFetchPublicJobs.mockResolvedValue(response());
    await renderPage({ q: "react" });
    expect(screen.queryByRole("link", { name: "Rates By Exchange Rate API" })).not.toBeInTheDocument();
  });

  it("shows a friendly message instead of failing when rate limited", async () => {
    mockFetchPublicJobs.mockRejectedValue(
      new PublicJobsRequestError(429, null, "/search?q=react")
    );

    await renderPage({ q: "react" });

    expect(screen.getByRole("heading", { name: "Search unavailable" })).toBeInTheDocument();
    expect(screen.getByText(/Too many searches right now/)).toBeInTheDocument();
  });

  it("shows a friendly message when the backend is unreachable", async () => {
    mockFetchPublicJobs.mockRejectedValue(new TypeError("fetch failed"));

    await renderPage({ q: "react" });

    expect(screen.getByText(/temporarily unavailable/)).toBeInTheDocument();
  });

  it("rethrows Next.js control-flow errors instead of hiding them", async () => {
    let controlFlowError: unknown;
    try {
      notFound();
    } catch (error) {
      controlFlowError = error;
    }
    mockFetchPublicJobs.mockRejectedValue(controlFlowError);

    await expect(JobsPage(props({ q: "react" }))).rejects.toBe(controlFlowError);
  });
});
