import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import * as jobsApi from "@/lib/api/jobs";
import type {
  JobListing,
  JobMatchScore,
  JobSearchResponse,
  MatchEstimate,
  MatchResponse,
  SavedJob,
  SavedJobSearch,
  SearchStatus,
} from "@/types/jobs.types";
import JobsForYouView from "../../JobsForYouView";

jest.mock("@/lib/api/jobs");

// Every test mounts the whole view (MUI, SWR) in jsdom and walks several async
// steps: 0.4 to 1.7s alone, up to 4.3s in a full parallel run (the cold first
// test, while the other workers are still booting). The 5s default is too tight.
jest.setTimeout(15_000);

const mockFetchBalance = jest.fn(() => Promise.resolve());
jest.mock("@/store/billingStore", () => ({
  useBillingStore: { getState: () => ({ fetchBalance: mockFetchBalance }) },
}));

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({
  useSnackbar: () => ({ showSnackbar: mockShowSnackbar }),
}));

// FE-4 owns and tests the real action row; here it only exposes the props the view passes.
jest.mock("../components/JobCardActions", () => ({
  __esModule: true,
  default: ({
    job,
    isSaved,
    onHide,
  }: {
    job: { title: string };
    isSaved: boolean;
    onHide?: (job: unknown) => void;
  }) => (
    <div>
      <span>{isSaved ? `Saved ${job.title}` : `Not saved ${job.title}`}</span>
      {onHide && (
        <button type="button" onClick={() => onHide(job)}>
          {`Not interested ${job.title}`}
        </button>
      )}
    </div>
  ),
}));

const api = jobsApi as jest.Mocked<typeof jobsApi>;

const makeJob = (index: number): JobListing => ({
  id: `job-${index}`,
  source: "fixture",
  title: `Engineer ${index}`,
  company: `Company ${index}`,
  description: "Snippet",
  url: `https://example.com/jobs/${index}`,
  location: "Berlin",
  postedDate: "2026-10-01T00:00:00.000Z",
});

const makeMatch = (job: JobListing, overall: number): JobMatchScore => ({
  jobId: job.id,
  source: job.source,
  jobTitle: job.title,
  company: job.company,
  overall,
  tier: overall >= 80 ? "strong" : overall >= 60 ? "moderate" : "weak",
  mustHaveSkills: overall,
  niceToHaveSkills: overall,
  experience: overall,
  domain: overall,
  roleFit: overall,
  breakdown: [],
  matchedMustHaveSkills: ["React"],
  missingMustHaveSkills: ["Go"],
  matchedNiceToHaveSkills: [],
  missingNiceToHaveSkills: [],
  fitInsight: "Strong frontend fit.",
  scoredAt: "2026-10-07T00:00:00.000Z",
});

const makeResponse = (jobs: JobListing[], extra: Partial<JobSearchResponse> = {}): JobSearchResponse => ({
  jobs,
  total: jobs.length,
  page: 1,
  limit: 20,
  hasMore: false,
  degraded: false,
  failures: [],
  matches: {},
  searchedAt: "2026-10-07T00:00:00.000Z",
  ...extra,
});

const makeStatus = (extra: Partial<SearchStatus> = {}): SearchStatus => ({
  freeMatchAvailable: true,
  freeMatchUsed: false,
  profileSectionsFilled: 4,
  profileSectionsRequired: 3,
  freeMatchJobLimit: 25,
  paidMatchJobLimit: 50,
  savedSearchesCount: 0,
  savedJobsCount: 0,
  hasPreviousSearch: false,
  lastSearch: null,
  providers: ["fixture"],
  ...extra,
});

const returningStatus = (extra: Partial<SearchStatus> = {}) =>
  makeStatus({
    freeMatchAvailable: false,
    freeMatchUsed: true,
    hasPreviousSearch: true,
    lastSearch: {
      queries: ["React developer"],
      filters: { remote: true },
      searchedAt: "2026-10-06T00:00:00.000Z",
    },
    ...extra,
  });

const matchResponse = (matches: JobMatchScore[], free: boolean): MatchResponse => ({
  matches,
  skipped: [],
  charge: { free, costCents: free ? 0 : 3, promptTokens: 0, completionTokens: 0, jobsMatched: matches.length, cachedJobs: 0 },
});

const apiError = (statusCode: number, message: unknown) =>
  Object.assign(new Error("request failed"), { statusCode, errorData: { statusCode, message } });

const renderView = () =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <JobsForYouView />
    </SWRConfig>
  );

const lastSearchRequest = () => api.searchJobs.mock.calls[api.searchJobs.mock.calls.length - 1][0];

let openSpy: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
  openSpy = jest.spyOn(window, "open").mockImplementation(() => null);
  api.listSavedJobs.mockResolvedValue([]);
  api.listSavedSearches.mockResolvedValue([]);
});

afterEach(() => openSpy.mockRestore());

describe("JobsForYouView first-time flow", () => {
  beforeEach(() => {
    api.buildQueries.mockResolvedValue({
      queries: ["Frontend engineer", "React developer"],
      profileQueries: ["Frontend engineer"],
      aiQueries: ["React developer"],
    });
  });

  it("previews the built queries with the free badge, then searches and runs the free match", async () => {
    const jobs = [makeJob(1), makeJob(2)];
    api.getSearchStatus.mockResolvedValue(makeStatus());
    api.searchJobs.mockResolvedValue(makeResponse(jobs));
    api.matchJobs.mockResolvedValue(matchResponse([makeMatch(jobs[0], 84)], true));
    renderView();

    const preview = await screen.findByRole("list", { name: "Suggested searches" });
    expect(within(preview).getByText("Frontend engineer")).toBeInTheDocument();
    expect(within(preview).getByTitle("AI suggestion")).toBeInTheDocument();
    expect(screen.getByText("Free, one time")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Find Jobs For Me" }));

    expect(await screen.findByText("84% Strong match")).toBeInTheDocument();
    expect(api.searchJobs).toHaveBeenCalledTimes(1);
    expect(api.searchJobs).toHaveBeenCalledWith({
      queries: ["Frontend engineer", "React developer"],
      filters: {},
      sort: "relevance",
      page: 1,
      limit: 20,
    });
    expect(api.matchJobs).toHaveBeenCalledTimes(1);
    expect(api.matchJobs).toHaveBeenCalledWith(
      [
        { source: "fixture", jobId: "job-1" },
        { source: "fixture", jobId: "job-2" },
      ],
      { expectFree: true }
    );
    expect(api.searchJobs.mock.invocationCallOrder[0]).toBeLessThan(api.matchJobs.mock.invocationCallOrder[0]);
    expect(screen.getByText("Your free match scored 1 job.")).toBeInTheDocument();
    await waitFor(() => expect(api.getSearchStatus).toHaveBeenCalledTimes(2));
  });

  it("opens the score dialog instead of charging when the free match is unavailable (409)", async () => {
    const jobs = [makeJob(1)];
    api.getSearchStatus.mockResolvedValue(makeStatus());
    api.searchJobs.mockResolvedValue(makeResponse(jobs));
    api.matchJobs.mockRejectedValue(
      apiError(409, { statusCode: 409, code: "FREE_MATCH_UNAVAILABLE", message: "Free match already used" })
    );
    const estimate: MatchEstimate = {
      totalJobs: 1,
      cachedJobs: 0,
      uncachedJobs: 1,
      alreadyScoredJobs: 0,
      free: false,
      freeMatchUsed: true,
      freeMatchEligible: true,
      profileSectionsFilled: 4,
      maxJobs: 50,
      estimatedCostCents: 2,
      balanceCents: 100,
      sufficientBalance: true,
    };
    api.estimateMatch.mockResolvedValue(estimate);
    renderView();

    // The button renders disabled and only enables once the built searches arrive.
    await screen.findByRole("list", { name: "Suggested searches" });
    fireEvent.click(screen.getByRole("button", { name: "Find Jobs For Me" }));

    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByText("Your free match is no longer available. Review the cost before scoring.")
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Estimated cost ~$0.02")).toBeInTheDocument();
    expect(api.estimateMatch).toHaveBeenCalledWith([{ source: "fixture", jobId: "job-1" }]);
    expect(api.matchJobs).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(api.getSearchStatus).toHaveBeenCalledTimes(2));
  });

  it("keeps the free match when none of the jobs could be fetched", async () => {
    const jobs = [makeJob(1), makeJob(2)];
    api.getSearchStatus.mockResolvedValue(makeStatus());
    api.searchJobs.mockResolvedValue(makeResponse(jobs));
    api.matchJobs.mockResolvedValue({
      matches: [],
      skipped: jobs.map((job) => ({ source: job.source, jobId: job.id, reason: "NOT_FOUND" as const })),
      charge: { ...matchResponse([], false).charge, costCents: 0 },
    });
    renderView();

    await screen.findByRole("list", { name: "Suggested searches" });
    fireEvent.click(screen.getByRole("button", { name: "Find Jobs For Me" }));

    expect(
      await screen.findByText(
        "None of these jobs could be scored right now. Your free match is still available."
      )
    ).toBeInTheDocument();
    expect(screen.queryByText(/Your free match scored/)).not.toBeInTheDocument();
    expect(screen.getByText("Engineer 2")).toBeInTheDocument();
    await waitFor(() => expect(api.getSearchStatus).toHaveBeenCalledTimes(2));
  });

  it("says the postings could not be analyzed when the free match scored none", async () => {
    const jobs = [makeJob(1)];
    api.getSearchStatus.mockResolvedValue(makeStatus());
    api.searchJobs.mockResolvedValue(makeResponse(jobs));
    api.matchJobs.mockResolvedValue({
      ...matchResponse([], true),
      skipped: [{ source: "fixture", jobId: "job-1", reason: "EXTRACTION_FAILED" }],
    });
    renderView();

    await screen.findByRole("list", { name: "Suggested searches" });
    fireEvent.click(screen.getByRole("button", { name: "Find Jobs For Me" }));

    expect(await screen.findByText("We could not analyze these postings.")).toBeInTheDocument();
    expect(screen.queryByText(/still available/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Your free match scored/)).not.toBeInTheDocument();
    await waitFor(() => expect(api.getSearchStatus).toHaveBeenCalledTimes(2));
  });

  it("explains how to unlock the free match and only searches when not eligible", async () => {
    api.getSearchStatus.mockResolvedValue(
      makeStatus({ freeMatchAvailable: false, profileSectionsFilled: 1 })
    );
    api.searchJobs.mockResolvedValue(makeResponse([makeJob(1)]));
    renderView();

    expect(
      await screen.findByText(/Complete 3\+ profile sections to unlock your free match \(1\/3 done\)/)
    ).toBeInTheDocument();
    expect(screen.queryByText("Free, one time")).not.toBeInTheDocument();
    await screen.findByRole("list", { name: "Suggested searches" });

    fireEvent.click(screen.getByRole("button", { name: "Find Jobs For Me" }));
    expect(await screen.findByText("Engineer 1")).toBeInTheDocument();
    expect(api.matchJobs).not.toHaveBeenCalled();
  });
});

describe("JobsForYouView returning user", () => {
  it("restores the last search and runs it once", async () => {
    api.getSearchStatus.mockResolvedValue(returningStatus());
    api.searchJobs.mockResolvedValue(makeResponse([makeJob(1), makeJob(2)]));
    renderView();

    expect(await screen.findByText("Engineer 2")).toBeInTheDocument();
    expect(api.searchJobs).toHaveBeenCalledTimes(1);
    expect(api.searchJobs).toHaveBeenCalledWith({
      queries: ["React developer"],
      filters: { remote: true },
      sort: "relevance",
      page: 1,
      limit: 20,
    });
    expect(within(screen.getByRole("list", { name: "Search queries" })).getByText("React developer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remote only" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("button", { name: "Find Jobs For Me" })).not.toBeInTheDocument();
    expect(api.buildQueries).not.toHaveBeenCalled();
  });

  it.each([
    { sources: ["fixture", "jsearch"], expected: { remote: true, sources: ["jsearch"] } },
    { sources: ["fixture"], expected: { remote: true } },
  ])("drops unregistered sources $sources from the restored filters", async ({ sources, expected }) => {
    api.getSearchStatus.mockResolvedValue(
      returningStatus({
        providers: ["jsearch"],
        lastSearch: {
          queries: ["React developer"],
          filters: { remote: true, sources },
          searchedAt: "2026-10-06T00:00:00.000Z",
        },
      })
    );
    api.searchJobs.mockResolvedValue(makeResponse([makeJob(1)]));
    renderView();

    expect(await screen.findByText("Engineer 1")).toBeInTheDocument();
    expect(api.searchJobs).toHaveBeenCalledTimes(1);
    expect(lastSearchRequest().filters).toStrictEqual(expected);
  });

  it("offers Clear filters instead of Try again when a source is unknown", async () => {
    api.getSearchStatus.mockResolvedValue(
      returningStatus({
        providers: ["jsearch"],
        lastSearch: {
          queries: ["React developer"],
          filters: { sources: ["jsearch"] },
          searchedAt: "2026-10-06T00:00:00.000Z",
        },
      })
    );
    api.searchJobs
      .mockRejectedValueOnce(
        apiError(400, { statusCode: 400, code: "UNKNOWN_SOURCE", message: "Unknown job source: jsearch" })
      )
      .mockResolvedValueOnce(makeResponse([makeJob(1)]));
    renderView();

    const message = await screen.findByText(
      "A job source in your filters is no longer available. Clear filters to search again."
    );
    const alert = message.closest<HTMLElement>('[role="alert"]');
    if (!alert) throw new Error("error alert not found");
    expect(within(alert).queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();

    fireEvent.click(within(alert).getByRole("button", { name: "Clear filters" }));
    expect(await screen.findByText("Engineer 1")).toBeInTheDocument();
    expect(api.searchJobs).toHaveBeenCalledTimes(2);
    expect(lastSearchRequest()).toEqual(expect.objectContaining({ filters: {}, page: 1 }));
  });

  it("sends the match tier filter and resets to page 1", async () => {
    api.getSearchStatus.mockResolvedValue(returningStatus());
    api.searchJobs.mockResolvedValue(makeResponse([makeJob(1)]));
    renderView();
    await screen.findByText("Engineer 1");

    fireEvent.click(screen.getByRole("button", { name: "Strong 80+" }));
    await waitFor(() => expect(api.searchJobs).toHaveBeenCalledTimes(2));
    expect(lastSearchRequest()).toEqual(
      expect.objectContaining({ filters: { remote: true, matchTier: "strong" }, page: 1 })
    );
  });

  it("requests page 2", async () => {
    api.getSearchStatus.mockResolvedValue(returningStatus());
    api.searchJobs.mockResolvedValue(makeResponse([makeJob(1)], { total: 45, hasMore: true }));
    renderView();
    await screen.findByText("Engineer 1");

    fireEvent.click(screen.getByRole("button", { name: "Go to page 2" }));
    await waitFor(() => expect(api.searchJobs).toHaveBeenCalledTimes(2));
    expect(lastSearchRequest()).toEqual(expect.objectContaining({ page: 2, limit: 20 }));
  });

  it("shows the error with Try again instead of the previous page when page 2 fails", async () => {
    api.getSearchStatus.mockResolvedValue(returningStatus());
    api.searchJobs
      .mockResolvedValueOnce(makeResponse([makeJob(1)], { total: 45, hasMore: true }))
      .mockRejectedValueOnce(apiError(500, "Internal server error"))
      .mockResolvedValueOnce(makeResponse([makeJob(21)], { total: 45, page: 2, hasMore: true }));
    renderView();
    await screen.findByText("Engineer 1");

    fireEvent.click(screen.getByRole("button", { name: "Go to page 2" }));
    expect(await screen.findByText("Internal server error")).toBeInTheDocument();
    expect(screen.queryByText("Engineer 1")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Score/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Not interested/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Go to page/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Engineer 21")).toBeInTheDocument();
    expect(api.searchJobs).toHaveBeenCalledTimes(3);
    expect(lastSearchRequest()).toEqual(expect.objectContaining({ page: 2 }));
  });

  it("disables paging, sort and filters while a refresh runs", async () => {
    let resolveRefresh: (response: JobSearchResponse) => void = () => undefined;
    api.getSearchStatus.mockResolvedValue(returningStatus());
    api.searchJobs.mockImplementation((body) =>
      body.refresh
        ? new Promise<JobSearchResponse>((resolve) => {
            resolveRefresh = resolve;
          })
        : Promise.resolve(makeResponse([makeJob(1)], { total: 45, hasMore: true }))
    );
    renderView();
    await screen.findByText("Engineer 1");
    expect(screen.getByRole("button", { name: "Go to page 2" })).toBeEnabled();

    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Go to page 2" })).toBeDisabled());
    expect(screen.getByRole("combobox", { name: "Sort by" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: "Remote only" })).toHaveAttribute("aria-disabled", "true");

    await act(async () => {
      resolveRefresh(makeResponse([makeJob(2)], { total: 45, hasMore: true }));
    });
    expect(await screen.findByText("Engineer 2")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Go to page 2" })).toBeEnabled());
    expect(api.searchJobs).toHaveBeenCalledTimes(2);
  });

  it("explains why results are incomplete from the provider failure reason", async () => {
    api.getSearchStatus.mockResolvedValue(returningStatus());
    api.searchJobs.mockResolvedValue(
      makeResponse([makeJob(1)], {
        degraded: true,
        failures: [{ provider: "jsearch", query: "React developer", reason: "rate_limited" }],
      })
    );
    renderView();

    expect(
      await screen.findByText(
        "Some job sources are getting too many requests, so results may be incomplete. Try Refresh in a few minutes."
      )
    ).toBeInTheDocument();
  });

  it("changes the sort and refreshes with refresh: true", async () => {
    api.getSearchStatus.mockResolvedValue(returningStatus());
    api.searchJobs.mockResolvedValue(makeResponse([makeJob(1)]));
    renderView();
    await screen.findByText("Engineer 1");

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Sort by" }));
    fireEvent.click(await screen.findByRole("option", { name: "Newest" }));
    await waitFor(() => expect(api.searchJobs).toHaveBeenCalledTimes(2));
    expect(lastSearchRequest()).toEqual(expect.objectContaining({ sort: "date", page: 1 }));

    await screen.findByText("Engineer 1");
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await waitFor(() => expect(api.searchJobs).toHaveBeenCalledTimes(3));
    expect(lastSearchRequest()).toEqual(expect.objectContaining({ sort: "date", refresh: true }));
  });

  it("hides a card and undo restores it", async () => {
    api.getSearchStatus.mockResolvedValue(returningStatus());
    api.searchJobs.mockResolvedValue(makeResponse([makeJob(1), makeJob(2)]));
    api.hideJob.mockResolvedValue(undefined);
    api.unhideJob.mockResolvedValue(undefined);
    renderView();
    await screen.findByText("Engineer 1");

    fireEvent.click(screen.getByRole("button", { name: "Not interested Engineer 1" }));
    await waitFor(() => expect(screen.queryByText("Engineer 1")).not.toBeInTheDocument());
    expect(api.hideJob).toHaveBeenCalledWith("fixture", "job-1");

    fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
    expect(await screen.findByText("Engineer 1")).toBeInTheDocument();
    expect(api.unhideJob).toHaveBeenCalledWith("fixture", "job-1");
  });

  it("scores the page through the dialog and updates the cards in place", async () => {
    const jobs = [makeJob(1), makeJob(2)];
    api.getSearchStatus.mockResolvedValue(returningStatus());
    api.searchJobs.mockResolvedValue(makeResponse(jobs, { matches: { "fixture:job-2": makeMatch(jobs[1], 55) } }));
    api.estimateMatch.mockResolvedValue({
      totalJobs: 1,
      cachedJobs: 1,
      uncachedJobs: 0,
      alreadyScoredJobs: 0,
      free: false,
      freeMatchUsed: true,
      freeMatchEligible: true,
      profileSectionsFilled: 4,
      maxJobs: 50,
      estimatedCostCents: 1,
      balanceCents: 100,
      sufficientBalance: true,
    });
    api.matchJobs.mockResolvedValue(matchResponse([makeMatch(jobs[0], 91)], false));
    renderView();
    await screen.findByText("55% Weak match");

    fireEvent.click(screen.getByRole("button", { name: "Score 1 job" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(await within(dialog).findByRole("button", { name: "Score 1 job" }));

    expect(await screen.findByText("91% Strong match")).toBeInTheDocument();
    expect(api.estimateMatch).toHaveBeenCalledWith([{ source: "fixture", jobId: "job-1" }]);
    expect(api.matchJobs).toHaveBeenCalledWith([{ source: "fixture", jobId: "job-1" }], {});
    expect(api.searchJobs).toHaveBeenCalledTimes(1);
    expect(mockFetchBalance).toHaveBeenCalled();
  });

  it("opens a job in a new tab and dims it as seen", async () => {
    api.getSearchStatus.mockResolvedValue(returningStatus());
    api.searchJobs.mockResolvedValue(makeResponse([makeJob(1)]));
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Engineer 1" }));
    expect(openSpy).toHaveBeenCalledWith("https://example.com/jobs/1", "_blank", "noopener,noreferrer");
    expect(await screen.findByText("Viewed")).toBeInTheDocument();
  });

  it("never opens a non-http(s) job link", async () => {
    api.getSearchStatus.mockResolvedValue(returningStatus());
    api.searchJobs.mockResolvedValue(
      makeResponse([
        { ...makeJob(1), url: "javascript:alert(1)" },
        { ...makeJob(2), url: "ms-msdt:/id PCWDiagnostic /skip force" },
      ])
    );
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Engineer 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Engineer 2" }));
    expect(openSpy).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getAllByText("Viewed")).toHaveLength(2));
  });

  it("marks jobs posted since the last visit as new", async () => {
    window.localStorage.setItem("curri.jobs.lastVisitAt", "2026-09-28T00:00:00.000Z");
    api.getSearchStatus.mockResolvedValue(returningStatus());
    api.searchJobs.mockResolvedValue(
      makeResponse([makeJob(1), { ...makeJob(2), postedDate: "2026-09-01T00:00:00.000Z" }])
    );
    renderView();
    await screen.findByText("Engineer 2");

    const cards = screen.getAllByRole("article");
    expect(within(cards[0]).getByText("New")).toBeInTheDocument();
    expect(within(cards[1]).queryByText("New")).not.toBeInTheDocument();
  });
});

describe("JobsForYouView tabs", () => {
  const savedJob: SavedJob = {
    id: "saved-1",
    source: "fixture",
    jobId: "job-7",
    job: makeJob(7),
    savedAt: "2026-10-05T00:00:00.000Z",
    match: makeMatch(makeJob(7), 72),
  };
  const savedSearch: SavedJobSearch = {
    id: "search-1",
    name: "Backend roles",
    queries: ["Node.js", "Go developer"],
    filters: { matchTier: "strong" },
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-02T00:00:00.000Z",
  };

  it("shows saved jobs and runs a saved search from its tab", async () => {
    api.getSearchStatus.mockResolvedValue(returningStatus());
    api.searchJobs.mockResolvedValue(makeResponse([makeJob(1)]));
    api.listSavedJobs.mockResolvedValue([savedJob]);
    api.listSavedSearches.mockResolvedValue([savedSearch]);
    renderView();
    await screen.findByText("Engineer 1");

    fireEvent.click(await screen.findByRole("tab", { name: "Saved Jobs (1)" }));
    const savedPanel = screen.getByRole("tabpanel");
    expect(within(savedPanel).getByText("Engineer 7")).toBeInTheDocument();
    expect(within(savedPanel).getByText("72% Moderate match")).toBeInTheDocument();
    expect(within(savedPanel).getByText("Saved Engineer 7")).toBeInTheDocument();
    expect(within(savedPanel).queryByRole("button", { name: /Not interested/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Saved Searches (1)" }));
    expect(screen.getByText("Backend roles")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Run search" }));

    expect(screen.getByRole("tab", { name: "Search Results" })).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(api.searchJobs).toHaveBeenCalledTimes(2));
    expect(lastSearchRequest()).toEqual(
      expect.objectContaining({
        queries: ["Node.js", "Go developer"],
        filters: { matchTier: "strong" },
        page: 1,
      })
    );
  });

  it("drops unregistered sources when running a saved search", async () => {
    api.getSearchStatus.mockResolvedValue(returningStatus({ providers: ["jsearch"] }));
    api.searchJobs.mockResolvedValue(makeResponse([makeJob(1)]));
    api.listSavedSearches.mockResolvedValue([
      { ...savedSearch, filters: { matchTier: "strong", sources: ["fixture"] } },
    ]);
    renderView();
    await screen.findByText("Engineer 1");

    fireEvent.click(await screen.findByRole("tab", { name: "Saved Searches (1)" }));
    fireEvent.click(screen.getByRole("button", { name: "Run search" }));

    await waitFor(() => expect(api.searchJobs).toHaveBeenCalledTimes(2));
    expect(lastSearchRequest().filters).toStrictEqual({ matchTier: "strong" });
  });

  it("saves the current search from the toolbar", async () => {
    api.getSearchStatus.mockResolvedValue(returningStatus());
    api.searchJobs.mockResolvedValue(makeResponse([makeJob(1)]));
    api.createSavedSearch.mockResolvedValue({ ...savedSearch, name: "Mine", queries: ["React developer"] });
    renderView();
    await screen.findByText("Engineer 1");

    fireEvent.click(screen.getByRole("button", { name: "Saved searches" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Save current search" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Mine" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
    });
    expect(api.createSavedSearch).toHaveBeenCalledWith({
      name: "Mine",
      queries: ["React developer"],
      filters: { remote: true },
    });
    expect(await screen.findByRole("tab", { name: "Saved Searches (1)" })).toBeInTheDocument();
    expect(mockShowSnackbar).toHaveBeenCalledWith("Search saved", "success");
  });

  it("opens the Saved Searches tab from the toolbar menu to manage them", async () => {
    api.getSearchStatus.mockResolvedValue(returningStatus());
    api.searchJobs.mockResolvedValue(makeResponse([makeJob(1)]));
    api.listSavedSearches.mockResolvedValue([savedSearch]);
    renderView();
    await screen.findByText("Engineer 1");
    await screen.findByRole("tab", { name: "Saved Searches (1)" });

    fireEvent.click(screen.getByRole("button", { name: "Saved searches" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Manage saved searches" }));

    expect(screen.getByRole("tab", { name: "Saved Searches (1)" })).toHaveAttribute("aria-selected", "true");
    expect(within(screen.getByRole("tabpanel")).getByText("Backend roles")).toBeInTheDocument();
  });
});
