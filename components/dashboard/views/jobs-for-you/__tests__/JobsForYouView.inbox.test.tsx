// Shared mocks, fixtures and helpers: see JobsForYouView.harness.tsx. Import it first.
import {
  render,
  AFTER_DIALOG,
  PATH,
  mockCurrentSearch,
  mockRouter,
  mockFetchBalance,
  mockShowSnackbar,
  api,
  mockCreateApplication,
  POSTING_A,
  POSTING_B,
  FOUND_AT,
  makeState,
  makeMatch,
  makeItem,
  makeFeed,
  makeStatus,
  makeDraft,
  NO_CHARGE,
  makeSearchRun,
  paidEstimate,
  ids,
  apiError,
  script,
  advance,
  factDetail,
  renderView,
  itemA,
  itemB,
  serveAppliedLeavingAll,
  openSpy,
  RUN_POLL_INTERVAL_MS,
} from "./JobsForYouView.harness";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import JobsForYouView from "../../JobsForYouView";
import type { FeedItem, JobListing } from "@/types/jobs.types";
import React from "react";

describe("JobsForYouView: inbox", () => {
  it("says when the inbox was last searched on the summary line, and Search starts a search run", async () => {
    api.getSearchStatus.mockResolvedValue(
      makeStatus({
        lastCompletedRun: {
          id: "search-0",
          status: "completed",
          startedAt: new Date(Date.now() - 6 * 60_000).toISOString(),
          finishedAt: new Date(Date.now() - 5 * 60_000 - 5_000).toISOString(),
          postingsFound: 2,
          newPostings: 0,
        },
      })
    );
    api.getSearchDraft.mockResolvedValue(makeDraft({ providerRequests: 3 }));
    api.startSearchRun.mockResolvedValue(makeSearchRun({ status: "queued", finishedAt: null }));
    renderView();

    expect(await screen.findByText("Last searched 5 minutes ago")).toBeInTheDocument();
    expect(screen.queryByText(/^Updated /)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Refresh" })).not.toBeInTheDocument();
    const search = await screen.findByRole("button", { name: "Search" });
    await waitFor(() => expect(search).toBeEnabled());
    expect(screen.getByText("2 searches for jobs in or open to Argentina")).toBeInTheDocument();
    expect(screen.queryByText(/provider/i)).not.toBeInTheDocument();
    fireEvent.click(search);
    await waitFor(() => expect(api.startSearchRun).toHaveBeenCalledWith({}));
    expect(await screen.findByText("Searching 2 searches...")).toBeInTheDocument();
  });

  it("applies filters from the panel as they change: URL, feed query, draft and chips", async () => {
    renderView();
    await screen.findByRole("article", { name: "Engineer 1" });
    api.getFeed.mockClear();

    const filtersButton = screen.getByRole("button", { name: "Filters" });
    expect(filtersButton).toHaveAttribute("aria-expanded", "false");
    // The closed panel is not mounted: the button points at nothing.
    expect(filtersButton).not.toHaveAttribute("aria-controls");
    fireEvent.click(filtersButton);
    const panel = await screen.findByRole("region", { name: "Filters" });
    expect(filtersButton).toHaveAttribute("aria-expanded", "true");
    expect(filtersButton).toHaveAttribute("aria-controls", panel.id);
    // The list stays next to the panel: no modal hides it.
    expect(screen.getByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    await waitFor(() => expect(api.getFeedFacets).toHaveBeenCalledWith("all"));
    fireEvent.click(await within(panel).findByRole("button", { name: "Remote, 1 job" }));
    const excludes = within(panel).getByRole("combobox", { name: "Title excludes" });
    fireEvent.change(excludes, { target: { value: "Senior,Lead," } });

    // Applied after a short pause, with no Show results.
    await waitFor(() => expect(mockCurrentSearch()).toBe("remote=true&notTitle=Senior&notTitle=Lead"));
    await waitFor(() =>
      expect(api.getFeed).toHaveBeenLastCalledWith({
        view: "all",
        sort: "found",
        page: 1,
        remote: "true",
        titleExcludes: ["Senior", "Lead"],
        stack: true,
      })
    );
    // No count request of its own: the panel's header counts the list.
    expect(api.getFeed).not.toHaveBeenCalledWith(expect.objectContaining({ limit: 1 }));
    await waitFor(
      () =>
        expect(api.putSearchDraft).toHaveBeenCalledWith({
          queries: ["React developer", "TypeScript"],
          locations: ["AR"],
          filters: { remote: true, titleExcludes: ["Senior", "Lead"] },
          sort: "found",
        }),
      { timeout: 3000 }
    );

    // Two title exclusions make one chip; its popover removes one value at a time, and the panel follows.
    expect(screen.getByText("Title not: Senior, Lead")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Title not: 2 values, show all" }));
    const values = screen.getByRole("dialog", { name: "Title not filters" });
    fireEvent.click(within(values).getByRole("button", { name: "Remove Title not: Senior" }));
    expect(mockCurrentSearch()).toBe("remote=true&notTitle=Lead");
    await waitFor(() => expect(within(panel).queryByTitle("Remove Senior")).not.toBeInTheDocument());
    expect(within(panel).getByTitle("Remove Lead")).toBeInTheDocument();

    // "Edit in Filters" shows the chip's group in the panel.
    fireEvent.click(within(screen.getByRole("dialog", { name: "Title not filters" })).getByRole("button", { name: "Edit in Filters" }));
    const role = screen.getByText("Role").closest("summary") as HTMLElement;
    await waitFor(() => expect(role).toHaveFocus());
    expect(role.parentElement).toHaveProperty("open", true);
    expect(role.closest("[data-highlighted]")).not.toBeNull();

    // The Filters button closes it, and a single value's label opens it again at its group.
    fireEvent.click(filtersButton);
    await waitFor(() => expect(screen.queryByRole("region", { name: "Filters" })).not.toBeInTheDocument(), AFTER_DIALOG);
    expect(filtersButton).toHaveAttribute("aria-expanded", "false");
    expect(filtersButton).not.toHaveAttribute("aria-controls");
    fireEvent.click(screen.getByRole("button", { name: "Remote" }));
    const reopened = await screen.findByRole("region", { name: "Filters" });
    const location = within(reopened).getByText("Location").closest("summary") as HTMLElement;
    await waitFor(() => expect(location).toHaveFocus());
    fireEvent.click(within(reopened).getByRole("button", { name: "Close filters" }));
    // Focus goes back to the Filters button, though it no longer points at the closing panel.
    expect(filtersButton).toHaveFocus();
    await waitFor(() => expect(screen.queryByRole("region", { name: "Filters" })).not.toBeInTheDocument(), AFTER_DIALOG);
    expect(mockCurrentSearch()).toBe("remote=true&notTitle=Lead");
  });

  it("keeps the filters panel to the All tab", async () => {
    renderView("remote=true");
    await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(screen.getByRole("button", { name: "Filters, 1 active" }));
    await screen.findByRole("region", { name: "Filters" });

    fireEvent.click(screen.getByRole("tab", { name: /^Saved \(/ }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "Filters" })).not.toBeInTheDocument(), AFTER_DIALOG);
    expect(screen.getByText("Your filters apply to the All tab only.")).toBeInTheDocument();
  });

  it("reads open countries and no worldwide jobs from the URL into the feed query and the filter chips", async () => {
    renderView("open=ar,BR&noWorldwide=1");

    await waitFor(() =>
      expect(api.getFeed).toHaveBeenLastCalledWith({
        view: "all",
        sort: "found",
        page: 1,
        eligibleCountries: "AR,BR",
        excludeWorldwide: "true",
        stack: true,
      })
    );
    const chips = await screen.findByRole("list", { name: "Active filters" });
    expect(within(chips).getByText("Open to: Argentina, Brazil")).toBeInTheDocument();
    expect(within(chips).getByText("No worldwide jobs")).toBeInTheDocument();

    fireEvent.click(within(chips).getByRole("button", { name: "Open to: 2 values, show all" }));
    const values = screen.getByRole("dialog", { name: "Open to filters" });
    fireEvent.click(within(values).getByRole("button", { name: "Remove Open to: Argentina" }));
    expect(mockCurrentSearch()).toBe("open=BR&noWorldwide=1");
  });

  it("explains an empty filtered list and clears the filters", async () => {
    api.getFeed.mockImplementation(async (query) => (query?.remote ? makeFeed([]) : makeFeed([itemA(), itemB()])));
    renderView("remote=true&posted=week");

    expect(await screen.findByText("No jobs match these filters")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(mockCurrentSearch()).toBe("");
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
  });

  it("never filters a status view: it lists every job it holds, and the filters wait for All", async () => {
    api.getFeed.mockResolvedValue(makeFeed([]));
    renderView("view=saved&hideViewed=1&remote=true");

    expect(await screen.findByText("No saved jobs yet")).toBeInTheDocument();
    expect(screen.queryByText("No jobs match these filters")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Filters/ })).not.toBeInTheDocument();
    expect(screen.getByText("Your filters apply to the All tab only.")).toBeInTheDocument();
    expect(api.getFeed).toHaveBeenLastCalledWith({ view: "saved", sort: "found", page: 1 });

    fireEvent.click(screen.getByRole("tab", { name: /^All/ }));
    await waitFor(() =>
      expect(api.getFeed).toHaveBeenLastCalledWith(
        expect.objectContaining({ view: "all", hideViewed: "true", remote: "true" })
      )
    );
    expect(await screen.findByRole("button", { name: "Filters, 2 active" })).toBeInTheDocument();
  });

  it("shows the seniority and the years of experience in the drawer, and no provider name", async () => {
    api.getPosting.mockResolvedValue(
      makeItem(POSTING_A, 1, { job: { seniority: "senior", minYearsExperience: 5, sourceTags: ["fixture", "jsearch"] } })
    );
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(await within(drawer).findByText("Senior · 5+ years experience")).toBeInTheDocument();
    expect(drawer).not.toHaveTextContent(/fixture|jsearch|via /i);
  });

  /** A Himalayas posting as the backend maps it (contract 1.3 and 1.6), from the saved real response. */
  const himalayasJob = (overrides: Partial<JobListing> = {}): Partial<JobListing> => ({
    id: "newsela--contractor-senior-software-engineer-remote-argentina-brazil-chile-colombia-5007625389",
    source: "himalayas",
    title: "Contractor: Senior Software Engineer",
    company: "Newsela",
    url: "https://himalayas.app/companies/newsela/jobs/contractor-senior-software-engineer-remote-argentina-brazil-chile-colombia-5007625389",
    location: "Remote: Argentina, Brazil +5",
    isRemote: true,
    remoteScope: "restricted",
    locationRestrictions: ["AR", "BR", "CL", "CO", "CR", "EC", "MX"],
    timezoneRestrictions: [-8, -7, -6, -5, -4, -3, -2],
    expiresAt: "2026-11-23T00:00:00.000Z",
    attribution: {
      name: "Himalayas",
      url: "https://himalayas.app/companies/newsela/jobs/contractor-senior-software-engineer-remote-argentina-brazil-chile-colombia-5007625389",
    },
    syndicationAllowed: false,
    ...overrides,
  });

  it("shows the Himalayas credit under the list, and who can apply, the time zones and View on Himalayas in the drawer", async () => {
    const himalayas = makeItem(POSTING_A, 1, { job: himalayasJob() });
    api.getFeed.mockResolvedValue(makeFeed([himalayas, itemB()]));
    api.getPosting.mockResolvedValue(himalayas);
    renderView();

    const credit = await screen.findByRole("link", { name: "Remote jobs from Himalayas" });
    expect(credit).toHaveAttribute("href", "https://himalayas.app");
    expect(credit).toHaveAttribute("target", "_blank");
    expect(screen.getAllByRole("link", { name: /Remote jobs from/ })).toHaveLength(1);
    const list = screen.getByRole("list", { name: "Your jobs" });
    expect(list.compareDocumentPosition(credit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const card = screen.getByRole("article", { name: "Contractor: Senior Software Engineer" });
    fireEvent.click(within(card).getByRole("button", { name: "Contractor: Senior Software Engineer" }));
    const drawer = await screen.findByRole("dialog", { name: "Contractor: Senior Software Engineer" });
    const terms = within(drawer).getAllByRole("term").map((term) => term.textContent);
    expect(terms).toEqual(["Location", "Who can apply", "Time zones", "Posted"]);
    const whoCanApply = () => factDetail(drawer, "Who can apply");
    expect(whoCanApply()).toHaveTextContent("Candidates in Argentina, Brazil, Chile, Colombia, Costa Rica, Ecuador and 1 more");
    expect(factDetail(drawer, "Time zones")).toHaveTextContent("UTC-8 to UTC-2");

    const more = within(drawer).getByRole("button", { name: "and 1 more" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more);
    expect(whoCanApply()).toHaveTextContent(
      "Candidates in Argentina, Brazil, Chile, Colombia, Costa Rica, Ecuador, Mexico Show fewer"
    );
    expect(within(drawer).getByRole("button", { name: "Show fewer" })).toHaveAttribute("aria-expanded", "true");

    const original = within(drawer).getByRole("link", { name: /View on Himalayas/ });
    expect(original).toHaveAttribute("href", himalayasJob().attribution?.url);
    expect(original).toHaveAttribute("target", "_blank");
    expect(original).toHaveAttribute("rel", "noopener");
    expect(within(drawer).queryByRole("link", { name: /View original posting/ })).not.toBeInTheDocument();
    expect(within(drawer).getByText("Job data from Himalayas")).toBeInTheDocument();
  });

  it.each<[string, Partial<JobListing>, string, string | null]>([
    [
      "worldwide, any time zone",
      { remoteScope: "worldwide", locationRestrictions: [], timezoneRestrictions: Array.from({ length: 27 }, (_, i) => i - 12) },
      "Anyone, worldwide",
      "Any time zone",
    ],
    ["not stated (legacy remote rows)", { remoteScope: "unknown", locationRestrictions: [], timezoneRestrictions: [] }, "Not stated", null],
    ["one time zone", { locationRestrictions: ["AR"], timezoneRestrictions: [-3] }, "Candidates in Argentina", "UTC-3"],
  ])("says who can apply: %s", async (_label, job, whoCanApply, timeZones) => {
    api.getPosting.mockResolvedValue(makeItem(POSTING_A, 1, { job: himalayasJob(job) }));
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Contractor: Senior Software Engineer" });
    expect(factDetail(drawer, "Who can apply").textContent).toBe(whoCanApply);
    if (timeZones) expect(factDetail(drawer, "Time zones").textContent).toBe(timeZones);
    else expect(within(drawer).queryByText("Time zones", { selector: "dt" })).not.toBeInTheDocument();
  });

  it("never scores a Careerjet excerpt: it offers to add the description instead, and credits Jobs from Careerjet", async () => {
    const careerjet = makeItem(POSTING_A, 1, {
      job: {
        id: "0caa00a94345e8c3368509cfe66dfd32",
        source: "careerjet",
        title: "Desarrollador Python",
        location: "Hybrid: Buenos Aires",
        isRemote: false,
        remoteScope: null,
        locationRestrictions: [],
        timezoneRestrictions: [],
        description: "Buscamos un desarrollador Python para...",
        descriptionComplete: false,
        url: "https://jobviewtrack.com/v2/abc",
        attribution: { name: "Careerjet", url: "https://jobviewtrack.com/v2/abc" },
        syndicationAllowed: false,
      },
      scorable: false,
    });
    api.getFeed.mockResolvedValue(makeFeed([careerjet, itemB()]));
    api.getPosting.mockResolvedValue(careerjet);
    renderView();

    const credit = await screen.findByRole("link", { name: "Jobs from Careerjet" });
    expect(credit).toHaveAttribute("href", "https://www.careerjet.com");
    const card = screen.getByRole("article", { name: "Desarrollador Python" });
    expect(within(card).getByText("Short description, so this job is not scored")).toBeInTheDocument();
    // In Score's place, and only there.
    const add = within(card).getByRole("button", { name: "Add the full description to score this job" });
    expect(add).toHaveTextContent("Add description");
    expect(add).toHaveAccessibleDescription("Paste the full description from the job posting to score this job");
    expect(within(card).queryByRole("button", { name: "Score this job" })).not.toBeInTheDocument();
    const other = screen.getByRole("article", { name: "Engineer 2" });
    expect(other).not.toHaveTextContent(/Short description|short description/);
    expect(within(other).getByRole("button", { name: "Score this job" })).toBeInTheDocument();

    fireEvent.click(within(card).getByRole("button", { name: "Desarrollador Python" }));
    const drawer = await screen.findByRole("dialog", { name: "Desarrollador Python" });
    // The description section keeps its own note and its Add (Save only).
    expect(within(drawer).getByText("Short description: open the posting for full details")).toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: "Add the full description" })).toBeInTheDocument();
    const matchSection = within(drawer).getByRole("region", { name: "How you match" });
    expect(
      within(matchSection).getByText(
        "This job only has a short description, so it is not scored. Add the full description from the posting to score it."
      )
    ).toBeInTheDocument();
    expect(within(matchSection).getByRole("button", { name: "Add description and score" })).toBeInTheDocument();
    expect(within(matchSection).queryByRole("button", { name: "See how you match" })).not.toBeInTheDocument();
    expect(within(drawer).getByRole("link", { name: /View on Careerjet/ })).toHaveAttribute(
      "href",
      "https://jobviewtrack.com/v2/abc"
    );
  });

  it("shows a converted salary in USD in the drawer and credits the exchange rates under the list", async () => {
    const ars = makeItem(POSTING_A, 1, {
      job: {
        location: "Buenos Aires, AR",
        salaryMin: 24_000_000,
        salaryMax: 30_000_000,
        salaryCurrency: "ARS",
        salaryMinUsd: 15806,
        salaryMaxUsd: 19757,
      },
    });
    api.getFeed.mockResolvedValue(makeFeed([ars, itemB()]));
    api.getPosting.mockResolvedValue(ars);
    renderView();

    const rates = await screen.findByRole("link", { name: "Rates By Exchange Rate API" });
    expect(rates).toHaveAttribute("href", "https://www.exchangerate-api.com");
    const list = screen.getByRole("list", { name: "Your jobs" });
    expect(list.compareDocumentPosition(rates) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const card = screen.getByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(factDetail(drawer, "Salary")).toHaveTextContent(/^ARS 24M - 30M\/yr/);
    expect(within(drawer).getByText(/^about \$16K - \$20K USD a year/)).toBeInTheDocument();
    expect(within(drawer).getByRole("link", { name: "Rates By Exchange Rate API" })).toHaveAttribute(
      "href",
      "https://www.exchangerate-api.com"
    );
  });

  it("credits the exchange rates under the list while a USD minimum filters it, converted salaries or not", async () => {
    renderView("salaryMin=100000");

    const rates = await screen.findByRole("link", { name: "Rates By Exchange Rate API" });
    expect(rates).toHaveAttribute("href", "https://www.exchangerate-api.com");
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Active filters" })).toHaveTextContent("$100K+/yr");
  });

  it("shows a salary per hour as posted, with its yearly USD estimate on the card and in the drawer", async () => {
    // The Himalayas posting: PLN 120 - 180 per hour, stored annualized (x2080) with its USD amounts.
    const pln = makeItem(POSTING_A, 1, {
      job: {
        salaryMin: 249_600,
        salaryMax: 374_400,
        salaryCurrency: "PLN",
        salaryPeriod: "hour",
        salaryMinUsd: 63_808,
        salaryMaxUsd: 95_713,
      },
    });
    api.getFeed.mockResolvedValue(makeFeed([pln, itemB()]));
    api.getPosting.mockResolvedValue(pln);
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    const salary = within(card).getByText("PLN 120 - 180/hour").closest(".MuiChip-root");
    expect(salary).toHaveAttribute("title", "about $64K - $96K USD a year (full-time estimate)");
    expect(salary).toHaveAttribute("tabindex", "0");

    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(factDetail(drawer, "Salary")).toHaveTextContent(/^PLN 120 - 180\/hour/);
    expect(
      within(drawer).getByText(/^about \$64K - \$96K USD a year \(full-time estimate\)/)
    ).toBeInTheDocument();
    expect(within(drawer).getByRole("link", { name: "Rates By Exchange Rate API" })).toBeInTheDocument();
  });

  it("estimates a USD salary per hour without crediting the rates", async () => {
    const usd = makeItem(POSTING_A, 1, {
      job: { salaryMin: 52_000, salaryMax: 62_400, salaryCurrency: "USD", salaryPeriod: "hour", salaryMinUsd: 52_000, salaryMaxUsd: 62_400 },
    });
    api.getFeed.mockResolvedValue(makeFeed([usd]));
    api.getPosting.mockResolvedValue(usd);
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(factDetail(drawer, "Salary")).toHaveTextContent(/^\$25 - \$30\/hour/);
    expect(within(drawer).getByText("about $52K - $62K USD a year (full-time estimate)")).toBeInTheDocument();
    expect(within(drawer).queryByRole("link", { name: "Rates By Exchange Rate API" })).not.toBeInTheDocument();
  });

  it("reads a salary minimum in a local currency per month from the URL into the feed query and its chip", async () => {
    renderView("salaryMin=2000000&salaryCur=ARS&salaryPer=month");

    await waitFor(() =>
      expect(api.getFeed).toHaveBeenLastCalledWith({
        view: "all",
        sort: "found",
        page: 1,
        salaryMin: 2000000,
        salaryCurrency: "ARS",
        salaryPeriod: "month",
        stack: true,
      })
    );
    const chips = await screen.findByRole("list", { name: "Active filters" });
    expect(within(chips).getByText(/^ARS.2M\+\/month$/)).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Rates By Exchange Rate API" })).toBeInTheDocument();
  });

  it("explains a currency the salary filter cannot use (400 UNKNOWN_CURRENCY)", async () => {
    api.getFeed.mockRejectedValue(
      apiError(400, { statusCode: 400, code: "UNKNOWN_CURRENCY", message: "Unknown currency XAU" })
    );
    renderView("salaryMin=10&salaryCur=XAU");

    expect(
      await screen.findByText(
        "Salaries in that currency cannot be compared yet. Choose another currency for the salary filter.",
        {},
        { timeout: 5000 }
      )
    ).toBeInTheDocument();
  });

  it("shows no USD line and no rates credit for salaries in USD", async () => {
    const usd = makeItem(POSTING_A, 1, {
      job: { salaryMin: 90000, salaryMax: 120000, salaryCurrency: "USD", salaryMinUsd: 90000, salaryMaxUsd: 120000 },
    });
    api.getFeed.mockResolvedValue(makeFeed([usd]));
    api.getPosting.mockResolvedValue(usd);
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(factDetail(drawer, "Salary").textContent).toBe("$90K - $120K/yr");
    expect(drawer).not.toHaveTextContent(/USD a year/);
    expect(screen.queryByRole("link", { name: "Rates By Exchange Rate API", hidden: true })).not.toBeInTheDocument();
  });

  it("shows no eligibility and no credit for an on-site posting without attribution", async () => {
    api.getPosting.mockResolvedValue(
      makeItem(POSTING_A, 1, { job: { remoteScope: null, locationRestrictions: [], timezoneRestrictions: [], attribution: null } })
    );
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(await within(drawer).findByRole("link", { name: /View original posting/ })).toBeInTheDocument();
    expect(within(drawer).queryByText("Who can apply", { selector: "dt" })).not.toBeInTheDocument();
    expect(within(drawer).queryByText("Time zones", { selector: "dt" })).not.toBeInTheDocument();
    expect(drawer).not.toHaveTextContent(/Job data from/);
    expect(screen.queryByRole("link", { name: /Remote jobs from/ })).not.toBeInTheDocument();
  });

  it("closes the drawer after Add to Chat added its job, so the chat shows; a card's Add to Chat changes nothing else", async () => {
    // As getPosting returns it: with the pasted description (none).
    api.getPosting.mockResolvedValue(
      makeItem(POSTING_A, 1, { job: { description: "Full description." }, customDescription: null })
    );
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    await within(drawer).findByText("Full description.");
    fireEvent.click(within(drawer).getByRole("button", { name: "Add to Chat" }));

    expect(mockShowSnackbar).toHaveBeenCalledWith('Added "Engineer 1" to chat context', "success");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(mockCurrentSearch()).toBe("");

    // From a card: added, and nothing opens or closes.
    jest.clearAllMocks();
    api.getPosting.mockResolvedValue(makeItem(POSTING_B, 2, { job: { description: "Full description." } }));
    const card = screen.getByRole("article", { name: "Engineer 2" });
    fireEvent.click(within(card).getByRole("button", { name: "Add to Chat" }));
    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith('Added "Engineer 2" to chat context', "success")
    );
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it("adds the job but leaves the URL alone when the drawer closed and a filter changed during Add to Chat", async () => {
    let answer: (detail: FeedItem) => void = () => undefined;
    // The drawer's own read never ends, so Add to Chat reads the posting itself.
    api.getPosting
      .mockReturnValueOnce(new Promise(() => undefined))
      .mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(await within(drawer).findByRole("button", { name: "Add to Chat" }));
    fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    // A filter changes before the read ends.
    act(() => mockRouter.replace(`${PATH}?remote=true`));
    jest.clearAllMocks();

    await act(async () => answer(makeItem(POSTING_A, 1, { customDescription: null })));

    expect(mockShowSnackbar).toHaveBeenCalledWith('Added "Engineer 1" to chat context', "success");
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(mockRouter.back).not.toHaveBeenCalled();
    expect(mockCurrentSearch()).toBe("remote=true");
  });

  it("leaves the drawer open on another job when an earlier job's Add to Chat ends", async () => {
    let answer: (detail: FeedItem) => void = () => undefined;
    api.getPosting.mockImplementation((postingId: string) =>
      postingId === POSTING_A
        ? new Promise(() => undefined)
        : Promise.resolve(makeItem(POSTING_B, 2, { customDescription: null }))
    );
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    api.getPosting.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
    fireEvent.click(await within(drawer).findByRole("button", { name: "Add to Chat" }));
    // The drawer moves on to another job before the read ends.
    act(() => mockRouter.replace(`${PATH}?job=${POSTING_B}`));
    expect(await screen.findByRole("dialog", { name: "Engineer 2" })).toBeInTheDocument();
    jest.clearAllMocks();

    await act(async () => answer(makeItem(POSTING_A, 1, { customDescription: null })));

    expect(mockShowSnackbar).toHaveBeenCalledWith('Added "Engineer 1" to chat context', "success");
    expect(screen.getByRole("dialog", { name: "Engineer 2" })).toBeInTheDocument();
    expect(mockCurrentSearch()).toBe(`job=${POSTING_B}`);
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  it("keeps the drawer open when Add to Chat could not add its job", async () => {
    // The drawer's own read never ends, so Add to Chat reads the posting itself, and fails.
    api.getPosting
      .mockReturnValueOnce(new Promise(() => undefined))
      .mockRejectedValueOnce(apiError(500, "Internal server error"));
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(await within(drawer).findByRole("button", { name: "Add to Chat" }));

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not add this job to the chat. Please try again.", "error")
    );
    expect(screen.getByRole("dialog", { name: "Engineer 1" })).toBeInTheDocument();
    expect(mockCurrentSearch()).toBe(`job=${POSTING_A}`);
  });

  it("opens the drawer from a card, marks the job seen once, shows the full description and closes with back", async () => {
    api.getPosting.mockResolvedValue(makeItem(POSTING_A, 1, { job: { description: "Full description.\nSecond paragraph." } }));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    expect(mockRouter.push).toHaveBeenLastCalledWith(`${PATH}?job=${POSTING_A}`, { scroll: false });

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(await within(drawer).findByText(/Second paragraph/)).toBeInTheDocument();
    await waitFor(() => expect(api.markSeen).toHaveBeenCalledWith(POSTING_A));
    const original = within(drawer).getByRole("link", { name: /View original posting/ });
    expect(original).toHaveAttribute("href", "https://example.com/jobs/1");
    expect(original).toHaveAttribute("rel", "noopener noreferrer");
    expect(original).toHaveAttribute("target", "_blank");
    expect(openSpy).not.toHaveBeenCalled();

    fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(mockCurrentSearch()).toBe("");
    expect(api.markSeen).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["the job is no longer in the list (404)", POSTING_B, apiError(404, { statusCode: 404, code: "JOB_NOT_FOUND", message: "Not found" })],
    [
      // UUID shaped, so the URL keeps it, but no UUID version: ParseUUIDPipe answers 400.
      "the job param is not a valid posting id (400)",
      "00000000-0000-0000-0000-000000000001",
      apiError(400, { statusCode: 400, message: "Validation failed (uuid is expected)" }),
    ],
  ])("closes the drawer with a message when %s", async (_label, job, error) => {
    api.getPosting.mockRejectedValue(error);
    renderView(`job=${job}&page=1`);

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("This job is no longer in your list.", "info"));
    await waitFor(() => expect(mockCurrentSearch()).toBe(""));
    expect(api.getPosting).toHaveBeenCalledTimes(1);
  });

  it("says when the drawer could only show the card's details, and tries again", async () => {
    let failDetail: (error: unknown) => void = () => undefined;
    api.getPosting
      .mockReturnValueOnce(new Promise<FeedItem>((_resolve, reject) => (failDetail = reject)))
      .mockResolvedValue(makeItem(POSTING_A, 1, { job: { description: "Full description.\nSecond paragraph." } }));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(within(drawer).getByText("Snippet")).toBeInTheDocument();
    expect(within(drawer).queryByText("Could not load all the details of this job.")).not.toBeInTheDocument();

    await act(async () => failDetail(apiError(500, "boom")));
    expect(await within(drawer).findByText("Could not load all the details of this job.")).toBeInTheDocument();
    expect(within(drawer).getByText("Snippet")).toBeInTheDocument();
    expect(within(drawer).queryByText("boom")).not.toBeInTheDocument();

    fireEvent.click(within(drawer).getByRole("button", { name: "Try again" }));
    expect(await within(drawer).findByText(/Second paragraph/)).toBeInTheDocument();
    expect(within(drawer).queryByText("Could not load all the details of this job.")).not.toBeInTheDocument();
  });

  it("keeps the earlier list when the list cannot be updated, says so and tries again", async () => {
    renderView();
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();

    api.getFeed.mockRejectedValue(apiError(500, "Invalid prisma.jobPosting.findMany() invocation"));
    fireEvent.click(screen.getByRole("tab", { name: "Saved (0)" }));

    expect(await screen.findByText("Could not update the list. Showing earlier results.")).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    expect(screen.queryByText(/prisma/)).not.toBeInTheDocument();

    api.getFeed.mockResolvedValue(makeFeed([makeItem(POSTING_B, 2, { state: { savedAt: FOUND_AT } })]));
    fireEvent.click(screen.getByRole("button", { name: "Try again to load the list" }));

    await waitFor(() => expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument());
    expect(screen.getByRole("article", { name: "Engineer 2" })).toBeInTheDocument();
    expect(screen.queryByText("Could not update the list. Showing earlier results.")).not.toBeInTheDocument();
  });

  it("keeps a closed list warning closed while that list keeps failing, and says it again for another list", async () => {
    // One quick automatic retry, as SWR makes after a failure (each one a new error).
    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0, errorRetryCount: 1, errorRetryInterval: 400 }}>
        <JobsForYouView />
      </SWRConfig>
    );
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();

    const reads = api.getFeed.mock.calls.length;
    api.getFeed.mockImplementation(() => Promise.reject(apiError(500, "boom")));
    fireEvent.click(screen.getByRole("tab", { name: "Saved (0)" }));
    const warning = (await screen.findByText("Could not update the list. Showing earlier results.")).closest(
      '[role="alert"]'
    ) as HTMLElement;
    fireEvent.click(within(warning).getByRole("button", { name: "Close" }));
    expect(screen.queryByText(/Showing earlier results/)).not.toBeInTheDocument();

    // The retry fails too: still closed.
    await waitFor(() => expect(api.getFeed.mock.calls.length).toBeGreaterThanOrEqual(reads + 2), { timeout: 3000 });
    await act(async () => undefined);
    expect(screen.queryByText(/Showing earlier results/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /^Applied/ }));
    expect(await screen.findByText("Could not update the list. Showing earlier results.")).toBeInTheDocument();
  });

  it("explains a refused list request over the earlier list, without a Try again that cannot help", async () => {
    renderView();
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();

    api.getFeed.mockRejectedValue(
      apiError(400, { statusCode: 400, code: "UNKNOWN_CURRENCY", message: "Unknown currency XAU" })
    );
    fireEvent.click(screen.getByRole("tab", { name: "Saved (0)" }));

    expect(
      await screen.findByText(
        "Salaries in that currency cannot be compared yet. Choose another currency for the salary filter. " +
          "Showing earlier results."
      )
    ).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Try again/ })).not.toBeInTheDocument();
  });

  it.each<[string, unknown, string]>([
    [
      "the server could not be reached",
      Object.assign(new Error("Network Error: No response received"), { statusCode: 503 }),
      "Could not reach Curri. Check your connection and try again. Showing earlier results.",
    ],
    [
      "too many requests were made",
      apiError(429, "ThrottlerException: Too Many Requests"),
      "Too many requests. Please wait a moment and try again. Showing earlier results.",
    ],
  ])("says why the list was not updated when %s, and that earlier results show", async (_label, error, message) => {
    renderView();
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();

    api.getFeed.mockRejectedValue(error);
    fireEvent.click(screen.getByRole("tab", { name: "Saved (0)" }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again to load the list" })).toBeInTheDocument();
  });

  it("names the list's Try again apart from the searches' Try again", async () => {
    api.getSearchDraft.mockRejectedValue(apiError(500, "boom"));
    renderView();
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
    expect(await screen.findByText("Could not load your searches.")).toBeInTheDocument();

    api.getFeed.mockRejectedValue(apiError(500, "boom"));
    fireEvent.click(screen.getByRole("tab", { name: "Saved (0)" }));

    expect(await screen.findByRole("button", { name: "Try again to load the list" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("states nothing about a view whose list could not load, while an empty earlier list stays", async () => {
    api.getFeed.mockResolvedValue(makeFeed([]));
    renderView();
    expect(await screen.findByText("No jobs found")).toBeInTheDocument();

    api.getFeed.mockRejectedValue(apiError(500, "boom"));
    fireEvent.click(screen.getByRole("tab", { name: "Saved (0)" }));

    // No earlier results to point at: the reason alone.
    expect(await screen.findByText("Could not load this list.")).toBeInTheDocument();
    expect(screen.queryByText(/Showing earlier results/)).not.toBeInTheDocument();
    expect(screen.queryByText("No saved jobs yet")).not.toBeInTheDocument();
    expect(screen.queryByText("No jobs found")).not.toBeInTheDocument();
  });

  it("explains a list that cannot load without showing the server's text", async () => {
    api.getFeed.mockRejectedValue(apiError(500, "Invalid prisma.jobPosting.findMany() invocation"));
    renderView();

    expect(await screen.findByText("Could not load your jobs. Please try again.")).toBeInTheDocument();
    expect(screen.queryByText("Could not update the list. Showing earlier results.")).not.toBeInTheDocument();
    expect(screen.queryByText(/prisma/)).not.toBeInTheDocument();
  });

  it("points to the Hidden tab when every job found is hidden", async () => {
    api.getFeed.mockResolvedValue(makeFeed([], { counts: { new: 0, saved: 0, applied: 0, hidden: 3 } }));
    const view = renderView();

    expect(await screen.findByText("No jobs to show")).toBeInTheDocument();
    expect(screen.getByText("Jobs you hid are in the Hidden tab. Try different or broader searches.")).toBeInTheDocument();
    expect(screen.queryByText("No jobs found")).not.toBeInTheDocument();
    view.unmount();

    api.getFeed.mockResolvedValue(makeFeed([]));
    renderView();
    expect(await screen.findByText("No jobs found")).toBeInTheDocument();
    expect(screen.getByText("Try different or broader searches.")).toBeInTheDocument();
  });

  it.each<[string, () => void, string, string]>([
    [
      "built nothing",
      () =>
        api.buildQueries.mockResolvedValue({
          built: { queries: [], aiQueries: [] },
          charge: NO_CHARGE,
          draft: makeDraft({ queries: [] }),
        }),
      "We could not build searches from your profile yet. Add job titles or skills to your profile, or add searches yourself.",
      "info",
    ],
    [
      "was a paid build",
      () =>
        api.buildQueries.mockResolvedValue({
          built: { queries: ["Frontend engineer", "React developer", "UI engineer"], aiQueries: [] },
          charge: { free: false, costCents: 4.2, promptTokens: 3300, completionTokens: 600 },
          draft: makeDraft({ queries: ["Frontend engineer", "React developer", "UI engineer"] }),
        }),
      "Added 3 searches (charged $0.042)",
      "success",
    ],
    [
      "was a paid build that found nothing",
      () =>
        api.buildQueries.mockResolvedValue({
          built: { queries: [], aiQueries: [] },
          charge: { free: false, costCents: 4.2, promptTokens: 3300, completionTokens: 20 },
          draft: makeDraft({ queries: [] }),
        }),
      "No searches could be built from your profile this time (charged $0.042)",
      "info",
    ],
  ])("says so when Build from my profile %s", async (_label, mockBuild, message, severity) => {
    api.getSearchStatus.mockResolvedValue(makeStatus({ hasPreviousSearch: false, lastCompletedRun: null }));
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [] }));
    api.getLatestSearchRun.mockResolvedValue({ run: null });
    api.getFeed.mockResolvedValue(makeFeed([]));
    mockBuild();
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Build from my profile" }));

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith(message, severity));
    expect(api.buildQueries).toHaveBeenCalledWith("seed");
  });

  it.each<[string, unknown, string]>([
    ["failed", apiError(500, "Invalid prisma.profile.findUnique() invocation"), "Could not build searches from your profile."],
    [
      "found the AI model down (503)",
      apiError(503, { statusCode: 503, message: "AI model unavailable" }),
      "Could not build searches from your profile.",
    ],
    [
      "met a build or suggestion already running (409)",
      apiError(409, {
        statusCode: 409,
        code: "MATCH_IN_PROGRESS",
        message: "A query suggestion or build is already running for this account. Wait for it to finish.",
      }),
      "A query suggestion or build is already running for this account. Wait for it to finish.",
    ],
  ])("shows why Build from my profile %s in a toast, with Try again", async (_label, error, message) => {
    api.getSearchStatus.mockResolvedValue(makeStatus({ hasPreviousSearch: false, lastCompletedRun: null }));
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [] }));
    api.getLatestSearchRun.mockResolvedValue({ run: null });
    api.getFeed.mockResolvedValue(makeFeed([]));
    api.buildQueries.mockRejectedValueOnce(error).mockResolvedValueOnce({
      built: { queries: ["Frontend engineer"], aiQueries: ["Frontend engineer"] },
      charge: NO_CHARGE,
      draft: makeDraft({ queries: ["Frontend engineer"], aiQueryKeys: ["frontend engineer"] }),
    });
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Build from my profile" }));
    const alert = (await screen.findByText(message)).closest(".MuiAlert-root") as HTMLElement;
    // A toast (filled), not a line on the page.
    expect(alert).toHaveClass("MuiAlert-filled", "MuiAlert-colorError");
    expect(mockShowSnackbar).not.toHaveBeenCalled();

    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(api.buildQueries).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText(message)).not.toBeInTheDocument());
    expect(within(await screen.findByRole("list", { name: "Search queries" })).getByText("Frontend engineer")).toBeInTheDocument();
  });

  it("keeps a search added while a paid build runs, with the built ones, and names what was added", async () => {
    api.getSearchStatus.mockResolvedValue(makeStatus({ hasPreviousSearch: false, lastCompletedRun: null }));
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [] }));
    api.getLatestSearchRun.mockResolvedValue({ run: null });
    api.getFeed.mockResolvedValue(makeFeed([]));
    let answer: (response: Awaited<ReturnType<typeof api.buildQueries>>) => void = () => undefined;
    api.buildQueries.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Build from my profile" }));
    await waitFor(() => expect(api.buildQueries).toHaveBeenCalledWith("seed"));
    const input = screen.getByRole("textbox", { name: "Search jobs" });
    fireEvent.change(input, { target: { value: "Go developer" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await act(async () =>
      answer({
        built: { queries: ["Frontend engineer", "React developer", "UI engineer"], aiQueries: [] },
        charge: { free: false, costCents: 4.2, promptTokens: 3300, completionTokens: 600 },
        draft: makeDraft({ queries: ["Frontend engineer", "React developer", "UI engineer"] }),
      })
    );

    const list = await screen.findByRole("list", { name: "Search queries" });
    await waitFor(() =>
      expect(within(list).getAllByRole("listitem").map((item) => item.textContent?.replace(/Remove .*$/, ""))).toEqual([
        "Go developer",
        "Frontend engineer",
        "React developer",
        "UI engineer",
      ])
    );
    expect(mockShowSnackbar).toHaveBeenCalledWith("Added 3 searches (charged $0.042)", "success");
  });

  it("says nothing about the cost of a free or cached build", async () => {
    api.getSearchStatus.mockResolvedValue(makeStatus({ hasPreviousSearch: false, lastCompletedRun: null }));
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [] }));
    api.getLatestSearchRun.mockResolvedValue({ run: null });
    api.getFeed.mockResolvedValue(makeFeed([]));
    api.buildQueries.mockResolvedValue({
      built: { queries: ["Frontend engineer"], aiQueries: ["Frontend engineer"] },
      charge: NO_CHARGE,
      draft: makeDraft({ queries: ["Frontend engineer"], aiQueryKeys: ["frontend engineer"] }),
    });
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Build from my profile" }));
    expect(await within(await screen.findByRole("list", { name: "Search queries" })).findByText("Frontend engineer")).toBeInTheDocument();
    expect(mockShowSnackbar).not.toHaveBeenCalled();
    expect(mockFetchBalance).not.toHaveBeenCalled();
  });

  it("shows the top-up toast when Build from my profile has no balance for its AI call (402)", async () => {
    api.getSearchStatus.mockResolvedValue(makeStatus({ hasPreviousSearch: false, lastCompletedRun: null }));
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [] }));
    api.getLatestSearchRun.mockResolvedValue({ run: null });
    api.getFeed.mockResolvedValue(makeFeed([]));
    api.buildQueries.mockRejectedValue(
      apiError(402, {
        statusCode: 402,
        message: "Insufficient funds",
        error: "InsufficientFunds",
        details: { requiredCents: 6, availableCents: 1, shortfallCents: 5 },
      })
    );
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Build from my profile" }));
    expect(await screen.findByText("Insufficient balance")).toBeInTheDocument();
    expect(screen.getByText("Insufficient balance").closest('[role="alert"]')).toHaveClass("MuiAlert-filled", "MuiAlert-colorWarning");
    expect(screen.getByText("Required $0.06, available $0.01, short by $0.05.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add balance" })).toHaveAttribute("href", "/dashboard/billing");
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  describe("a build's alert once the list has searches", () => {
    const noBalance = () =>
      apiError(402, {
        statusCode: 402,
        message: "Insufficient funds",
        error: "InsufficientFunds",
        details: { requiredCents: 6, availableCents: 1, shortfallCents: 5 },
      });

    beforeEach(() => {
      api.getSearchStatus.mockResolvedValue(makeStatus({ hasPreviousSearch: false, lastCompletedRun: null }));
      api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [] }));
      api.getLatestSearchRun.mockResolvedValue({ run: null });
      api.getFeed.mockResolvedValue(makeFeed([]));
    });

    const addSearch = (query: string) => {
      const input = screen.getByRole("textbox", { name: "Search jobs" });
      fireEvent.change(input, { target: { value: query } });
      fireEvent.keyDown(input, { key: "Enter" });
    };

    it.each<[string, () => unknown, string]>([
      ["failed", () => apiError(500, "Internal server error"), "Could not build searches from your profile."],
      ["had no balance (402)", noBalance, "Insufficient balance"],
    ])("drops the alert of a build that %s once the user adds a search", async (_label, error, text) => {
      api.buildQueries.mockRejectedValue(error());
      renderView();

      fireEvent.click(await screen.findByRole("button", { name: "Build from my profile" }));
      expect(await screen.findByText(text)).toBeInTheDocument();

      addSearch("Go developer");
      await waitFor(() => expect(screen.queryByText(text)).not.toBeInTheDocument());
      // No Try again left that would send a build into a list that is no longer empty.
      expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Add balance" })).not.toBeInTheDocument();
      expect(api.buildQueries).toHaveBeenCalledTimes(1);
    });

    it("shows no alert for a build that fails after the user added a search while it ran", async () => {
      let fail: (err: unknown) => void = () => undefined;
      api.buildQueries.mockImplementation(() => new Promise((_resolve, reject) => (fail = reject)));
      renderView();

      fireEvent.click(await screen.findByRole("button", { name: "Build from my profile" }));
      await waitFor(() => expect(api.buildQueries).toHaveBeenCalledTimes(1));
      addSearch("Go developer");
      await act(async () => fail(apiError(500, "Internal server error")));

      expect(within(screen.getByRole("list", { name: "Search queries" })).getByText("Go developer")).toBeInTheDocument();
      expect(screen.queryByText("Could not build searches from your profile.")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument();
    });
  });

  it("says that active filters may hide some of the jobs a search found", async () => {
    jest.useFakeTimers();
    api.startSearchRun.mockResolvedValue(makeSearchRun({ status: "queued", finishedAt: null }));
    renderView("remote=true");

    const search = await screen.findByRole("button", { name: "Search" });
    await waitFor(() => expect(search).toBeEnabled());
    fireEvent.click(search);
    await waitFor(() => expect(api.startSearchRun).toHaveBeenCalledTimes(1));
    await advance(RUN_POLL_INTERVAL_MS);

    const summary = await screen.findByText("Found 12 jobs, 5 new. Your filters may hide some of them.");

    // Said once: removing the filter afterwards does not rewrite (and announce again) the summary.
    fireEvent.click(screen.getByRole("button", { name: "Remove Remote" }));
    await waitFor(() => expect(mockCurrentSearch()).toBe(""));
    expect(summary).toHaveTextContent("Found 12 jobs, 5 new. Your filters may hide some of them.");
  });

  it("labels the job list as the tab panel of the selected status view", async () => {
    renderView();

    const tab = await screen.findByRole("tab", { name: "All" });
    const panel = await screen.findByRole("tabpanel", { name: "All" });
    expect(tab).toHaveAttribute("aria-selected", "true");
    expect(tab).toHaveAttribute("aria-controls", panel.id);
    expect(panel).toHaveAttribute("aria-labelledby", tab.id);
    expect(await within(panel).findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
  });

  it("switches to the Hidden view and unhides a job", async () => {
    const hidden = makeItem(POSTING_B, 2, { state: { hiddenAt: "2026-10-07T00:00:00.000Z" } });
    let hiddenFeed = makeFeed([hidden], { counts: { new: 0, saved: 0, applied: 0, hidden: 1 } });
    api.getFeed.mockImplementation(async (query) =>
      query?.view === "hidden"
        ? hiddenFeed
        : makeFeed([itemA()], { counts: { new: 0, saved: 0, applied: 0, hidden: hiddenFeed.counts.hidden } })
    );
    api.unhidePosting.mockResolvedValue({ postingId: POSTING_B, state: makeState() });
    renderView();

    fireEvent.click(await screen.findByRole("tab", { name: "Hidden (1)" }));
    expect(mockCurrentSearch()).toBe("view=hidden");
    const card = await screen.findByRole("article", { name: "Engineer 2" });
    expect(within(card).getByText("Hidden")).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: "Not interested" })).not.toBeInTheDocument();
    expect(api.getFeed).toHaveBeenLastCalledWith({ view: "hidden", sort: "found", page: 1 });

    hiddenFeed = makeFeed([], { counts: { new: 0, saved: 0, applied: 0, hidden: 0 } });
    fireEvent.click(within(card).getByRole("button", { name: "Unhide" }));
    await waitFor(() => expect(api.unhidePosting).toHaveBeenCalledWith(POSTING_B));
    expect(await screen.findByText("No hidden jobs")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Hidden (0)" })).toHaveAttribute("aria-selected", "true");
  });

  it("hides a job with an undo", async () => {
    api.hidePosting.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hiddenAt: FOUND_AT }) });
    api.unhidePosting.mockResolvedValue({ postingId: POSTING_A, state: makeState() });
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Not interested" }));
    await waitFor(() => expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument());
    expect(api.hidePosting).toHaveBeenCalledWith(POSTING_A);
    expect(await screen.findByText('Hidden "Engineer 1"')).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(api.unhidePosting).toHaveBeenCalledWith(POSTING_A));
  });

  it("shows May be closed and Score may be outdated, and Re-score opens the score dialog for that job", async () => {
    const stale = makeItem(POSTING_A, 1, {
      isStale: true,
      scoreOutdated: true,
      outdatedReason: "description",
      match: makeMatch(72),
    });
    api.getFeed.mockResolvedValue(makeFeed([stale, itemB()]));
    api.estimateMatchRun.mockResolvedValue(paidEstimate(1));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(within(card).getByText("May be closed")).toBeInTheDocument();
    expect(within(card).getByText("Score may be outdated")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Score jobs" })).toBeEnabled();

    fireEvent.click(within(card).getByRole("button", { name: "Re-score" }));
    expect(await screen.findByRole("dialog", { name: "Score 1 job" })).toBeInTheDocument();
    expect(api.estimateMatchRun).toHaveBeenCalledWith(ids(POSTING_A));
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(api.startMatchRun).not.toHaveBeenCalled();
  });

  it("never opens a score dialog by itself when a search ends, an older run's free match outcome included", async () => {
    jest.useFakeTimers();
    const requested = { status: "requested" as const, matchRunId: null, postingIds: [], reason: null };
    api.getLatestSearchRun.mockImplementation(
      script(
        { run: makeSearchRun({ status: "running", finishedAt: null, freeMatch: requested }) },
        {
          run: makeSearchRun({
            freeMatch: {
              status: "unavailable",
              matchRunId: null,
              postingIds: [POSTING_A, POSTING_B],
              reason: "FREE_MATCH_UNAVAILABLE",
            },
          }),
        }
      )
    );
    renderView();
    await advance(RUN_POLL_INTERVAL_MS);

    expect(await screen.findByText("Found 12 jobs, 5 new.")).toBeInTheDocument();
    expect(screen.queryByText(/free match/)).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.estimateMatchRun).not.toHaveBeenCalled();
    expect(api.startMatchRun).not.toHaveBeenCalled();
  });

  it("Apply asks Did you apply? on the card; Yes, I applied without a CV records the application, which marks the job, and it leaves All with an Undo", async () => {
    const { undone } = serveAppliedLeavingAll();
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    const feedCalls = api.getFeed.mock.calls.length;
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    expect(openSpy).toHaveBeenCalledWith("https://example.com/jobs/1", "_blank", "noopener,noreferrer");

    const panel = within(card).getByRole("group", { name: "Did you apply?" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(await within(panel).findByRole("button", { name: "Yes, I applied" }));

    await waitFor(() => expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument());
    const toast = (await screen.findByText('Marked "Engineer 1" as applied')).closest(
      "[role='alert'], [role='status']"
    ) as HTMLElement;
    expect(screen.getByRole("article", { name: "Engineer 2" })).toBeInTheDocument();
    // The new application marked the job applied on the server: no second request.
    expect(api.markApplied).not.toHaveBeenCalled();
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
    expect(mockCreateApplication).toHaveBeenCalledWith({
      posting_id: POSTING_A,
      application_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      status: "APPLIED",
    });
    expect(mockShowSnackbar).not.toHaveBeenCalled();
    await waitFor(() => expect(api.getFeed.mock.calls.length).toBeGreaterThan(feedCalls));

    // Undo marks it not applied: it comes back to All, and its Apply asks again.
    fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(api.unmarkApplied).toHaveBeenCalledWith(POSTING_A));
    expect(undone()).toBe(true);
    const back = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(back).getByRole("button", { name: "Apply" }));
    expect(await within(back).findByRole("button", { name: "Yes, I applied" })).toBeInTheDocument();
  });

  it("Mark as applied asks Did you apply? without opening the posting, and Mark as not applied in Applied brings the job back", async () => {
    serveAppliedLeavingAll();
    const view = renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Mark as applied" }));
    expect(openSpy).not.toHaveBeenCalled();
    const panel = within(card).getByRole("group", { name: "Did you apply?" });
    expect(panel).toHaveFocus();
    fireEvent.click(await within(panel).findByRole("button", { name: "Yes, I applied" }));
    expect(await screen.findByText('Marked "Engineer 1" as applied')).toBeInTheDocument();
    expect(mockCreateApplication).toHaveBeenCalledWith(expect.objectContaining({ posting_id: POSTING_A }));
    view.unmount();

    renderView("view=applied");
    const applied = await screen.findByRole("article", { name: "Engineer 1" });
    expect(within(applied).getByText("Applied")).toBeInTheDocument();
    fireEvent.click(within(applied).getByRole("button", { name: "Mark as not applied" }));
    await waitFor(() => expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument());
    expect(api.unmarkApplied).toHaveBeenCalledWith(POSTING_A);
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it("says why Mark as not applied failed, and keeps the job in Applied", async () => {
    api.getFeed.mockResolvedValue(makeFeed([makeItem(POSTING_A, 1, { state: { appliedAt: FOUND_AT } })]));
    api.unmarkApplied.mockRejectedValue(apiError(500, { statusCode: 500, message: "boom" }));
    renderView("view=applied");

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Mark as not applied" }));

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not mark the job as not applied.", "error")
    );
    expect(await screen.findByRole("article", { name: "Engineer 1" })).toBeInTheDocument();
  });
});
