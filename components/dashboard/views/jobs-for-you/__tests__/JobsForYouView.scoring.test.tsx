// Shared mocks, fixtures and helpers: see JobsForYouView.harness.tsx. Import it first.
import {
  AFTER_DIALOG,
  mockShowSnackbar,
  api,
  POSTING_A,
  POSTING_B,
  FOUND_AT,
  makeMatch,
  makeItem,
  makeFeed,
  makeStatus,
  firstTimeStatus,
  makeDraft,
  makeSearchRun,
  makeMatchRun,
  paidEstimate,
  makeSettings,
  active,
  ids,
  apiError,
  script,
  advance,
  factDetail,
  renderView,
  itemB,
  RUN_POLL_INTERVAL_MS,
} from "./JobsForYouView.harness";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { MatchRun, SearchRun } from "@/types/jobs.types";

describe("JobsForYouView: scoring control", () => {

  const autoOutcome = (overrides: Partial<NonNullable<SearchRun["autoScore"]>> = {}): NonNullable<SearchRun["autoScore"]> => ({
    status: "queued",
    skipReason: null,
    matchRunId: "auto-1",
    limitCents: 100,
    candidates: 19,
    inOtherRuns: 0,
    unscorable: 0,
    queued: 12,
    leftUnscored: 7,
    stoppedBy: "cost_limit",
    estimatedCostCents: 15.2,
    requiredCents: null,
    balanceCents: 900,
    availableCents: 900,
    remainingSelection: { kind: "top", n: 7, filters: { remote: true }, view: "all" },
    run: null,
    ...overrides,
  });

  const autoRun = (overrides: Partial<MatchRun> = {}) =>
    makeMatchRun({
      id: "auto-1",
      origin: "auto",
      status: "queued",
      queuePosition: 1,
      estimatedCostCents: 15.2,
      total: 12,
      startedAt: null,
      ...overrides,
    });

  it("puts the auto-score toggle inside the search bar and nowhere else, without a notice", async () => {
    let answer: (settings: ReturnType<typeof makeSettings>) => void = () => undefined;
    api.getScoreSettings.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    renderView();

    const search = await screen.findByRole("search", { name: "Job search" });
    // Disabled while the settings load, already in its place so the bar does not jump.
    const toggle = within(search).getByRole("button", { name: "Auto-score" });
    expect(toggle).toBeDisabled();
    await act(async () => answer(makeSettings({ updatedAt: null })));
    expect(toggle).toBeEnabled();
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    expect(within(search).getByRole("button", { name: "Auto-score options" })).toBeEnabled();
    // The only auto-score controls on the page; the one-time notice is gone, and nothing is saved to dismiss it.
    expect(screen.getAllByRole("button", { name: /auto-score/i })).toHaveLength(2);
    expect(screen.queryByText("Auto-score is on: up to $1.00 per search.")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Got it" })).not.toBeInTheDocument();
    expect(api.putScoreSettings).not.toHaveBeenCalled();
  });

  it("turns auto-score off in one click on the toggle, and the queue is read again", async () => {
    api.putScoreSettings.mockResolvedValue({
      ...makeSettings({ autoScore: false }),
      cancelledRunIds: ["auto-1"],
    });
    renderView();
    const search = await screen.findByRole("search", { name: "Job search" });
    const toggle = within(search).getByRole("button", { name: "Auto-score" });
    await waitFor(() => expect(toggle).toHaveAttribute("aria-pressed", "true"));
    const reads = api.getActiveMatchRun.mock.calls.length;

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    // Sent after the toggle's pause.
    await waitFor(() => expect(api.putScoreSettings).toHaveBeenCalledWith({ autoScore: false }), { timeout: 3000 });
    // Its waiting auto runs were cancelled: the queue says so.
    await waitFor(() => expect(api.getActiveMatchRun.mock.calls.length).toBeGreaterThan(reads));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-pressed", "false");
  });

  it("goes back after a failed toggle and says so in a toast", async () => {
    api.putScoreSettings.mockRejectedValue(apiError(500, "Internal server error"));
    renderView();
    const search = await screen.findByRole("search", { name: "Job search" });
    const toggle = within(search).getByRole("button", { name: "Auto-score" });
    await waitFor(() => expect(toggle).toHaveAttribute("aria-pressed", "true"));

    fireEvent.click(toggle);
    const error = await screen.findByText("Could not change auto-score. Please try again.", undefined, { timeout: 3000 });
    expect(error.closest('[role="alert"]')).toHaveClass("MuiAlert-filled", "MuiAlert-colorError");
    expect(search).not.toContainElement(error);
    expect(screen.queryByText(/Internal server error/)).not.toBeInTheDocument();
    // The settings are read again: the toggle shows what is saved.
    await waitFor(() => expect(toggle).toHaveAttribute("aria-pressed", "true"));

    // The next try clears it.
    api.putScoreSettings.mockResolvedValue({ ...makeSettings({ autoScore: false }), cancelledRunIds: [] });
    fireEvent.click(toggle);
    await waitFor(() =>
      expect(screen.queryByText("Could not change auto-score. Please try again.")).not.toBeInTheDocument()
    );
  });

  it("says a limit saved as the options close that fails in a toast, and in the options while they are open", async () => {
    api.putScoreSettings.mockRejectedValue(apiError(500, "Internal server error"));
    renderView();
    const search = await screen.findByRole("search", { name: "Job search" });
    await waitFor(() => expect(within(search).getByRole("button", { name: "Auto-score" })).toHaveAttribute("aria-pressed", "true"));

    fireEvent.click(within(search).getByRole("button", { name: "Auto-score options" }));
    let menu = await screen.findByRole("dialog", { name: "Auto-score" });
    const field = within(menu).getByRole("textbox", { name: "Limit per search" });
    fireEvent.change(field, { target: { value: "2" } });
    fireEvent.keyDown(field, { key: "Enter" });
    // Open: said in the options, not in a toast.
    expect(
      await within(menu).findByText("Could not save your auto-score settings. Please check them and try again.")
    ).toBeInTheDocument();
    expect(screen.getAllByText("Could not save your auto-score settings. Please check them and try again.")).toHaveLength(1);

    // Opening again clears it; a limit sent as the options close fails: in a toast.
    fireEvent.click(within(menu).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    fireEvent.click(within(search).getByRole("button", { name: "Auto-score options" }));
    menu = await screen.findByRole("dialog", { name: "Auto-score" });
    expect(screen.queryByText("Could not save your auto-score settings. Please check them and try again.")).not.toBeInTheDocument();
    fireEvent.change(within(menu).getByRole("textbox", { name: "Limit per search" }), { target: { value: "3" } });
    fireEvent.click(within(menu).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(api.putScoreSettings).toHaveBeenLastCalledWith({ limitCents: 300 }));
    const line = await screen.findByText("Could not save your auto-score settings. Please check them and try again.");
    expect(line.closest('[role="alert"]')).toHaveClass("MuiAlert-filled", "MuiAlert-colorError");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the auto-score control to a new user too, and none on the Saved searches tab", async () => {
    api.getSearchStatus.mockResolvedValue(firstTimeStatus());
    api.getSearchDraft.mockResolvedValue(makeDraft({ queries: [], locations: [] }));
    api.getLatestSearchRun.mockResolvedValue({ run: null });
    api.importBoardJobs.mockResolvedValue({ added: 0 });
    const first = renderView();
    expect(await screen.findByRole("button", { name: "Auto-score" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Auto-score options" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Find my jobs" })).not.toBeInTheDocument();
    first.unmount();

    api.getSearchStatus.mockResolvedValue(makeStatus());
    renderView("tab=searches");
    expect(await screen.findByRole("button", { name: "Save current search" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /auto-score/i })).not.toBeInTheDocument();
  });

  it("says what auto-score queued after a search, follows its run, and Score them opens the dialog on what was left", async () => {
    jest.useFakeTimers();
    api.getLatestSearchRun.mockImplementation(
      script(
        { run: makeSearchRun({ status: "running", finishedAt: null }) },
        { run: makeSearchRun({ autoScore: autoOutcome() }) }
      )
    );
    api.getActiveMatchRun.mockImplementation(script(active(), active(autoRun())));
    api.getMatchRun.mockResolvedValue(autoRun());
    api.estimateMatchRun.mockResolvedValue(paidEstimate(7, { selectionKind: "top", estimatedCostCents: 8.4 }));
    renderView();

    expect(await screen.findByText("Searching 2 searches...")).toBeInTheDocument();
    await advance(RUN_POLL_INTERVAL_MS);
    expect(
      await screen.findByText(
        "Found 12 jobs, 5 new. Auto-score is scoring 12 new jobs (about $0.16). 7 more were left unscored by your $1.00 limit."
      )
    ).toBeInTheDocument();
    // Followed by its id: the queue is read again at once and shows it.
    expect(await screen.findByText("12 waiting (about $0.16)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Score them" }));
    const dialog = await screen.findByRole("dialog", { name: "Score jobs" });
    expect(within(dialog).getByRole("radio", { name: "Top unscored jobs by relevance" })).toBeChecked();
    expect(within(dialog).getByRole("textbox", { name: "Number of jobs" })).toHaveValue("7");
    await advance(0);
    expect(api.estimateMatchRun).toHaveBeenCalledWith({ kind: "top", n: 7, filters: { remote: true }, view: "all" });
    expect(api.startMatchRun).not.toHaveBeenCalled();
  });

  it("opens the setting from Change when the limit is too low to score a job", async () => {
    api.getLatestSearchRun.mockImplementation(
      script(
        { run: makeSearchRun({ status: "running", finishedAt: null }) },
        {
          run: makeSearchRun({
            autoScore: autoOutcome({
              status: "skipped",
              skipReason: "limit_too_low",
              matchRunId: null,
              queued: 0,
              leftUnscored: 19,
              stoppedBy: null,
              remainingSelection: null,
            }),
          }),
        }
      )
    );
    jest.useFakeTimers();
    renderView();
    expect(await screen.findByText("Searching 2 searches...")).toBeInTheDocument();
    await advance(RUN_POLL_INTERVAL_MS);

    const summary = (await screen.findByText(/Your auto-score limit is too low to score a job\./)).closest(
      "[role='alert']"
    ) as HTMLElement;
    expect(summary).toHaveClass("MuiAlert-colorWarning");
    // The bar comes into view and the menu opens next to its control; focus goes back to Change.
    const segment = screen.getByRole("button", { name: "Auto-score" }).parentElement as HTMLElement;
    const scrolled = jest.fn();
    segment.scrollIntoView = scrolled;
    const at = (top: number) => ({ top, bottom: top + 40, left: 0, right: 120, width: 120, height: 40, x: 0, y: top }) as DOMRect;
    // Partly above the top: only as far as needed.
    const measured = jest.spyOn(segment, "getBoundingClientRect").mockReturnValue(at(-20));
    const change = within(summary).getByRole("button", { name: "Change" });
    change.focus();
    fireEvent.click(change);
    let menu = await screen.findByRole("dialog", { name: "Auto-score" });
    expect(scrolled).toHaveBeenLastCalledWith({ block: "nearest" });
    expect(measured).toHaveBeenCalled();
    fireEvent.click(within(menu).getByRole("button", { name: "Done" }));
    await advance(1000);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(change).toHaveFocus();

    // Scrolled out of view: centered, so the menu fits under the bar.
    measured.mockReturnValue(at(-400));
    fireEvent.click(change);
    menu = await screen.findByRole("dialog", { name: "Auto-score" });
    expect(scrolled).toHaveBeenLastCalledWith({ block: "center" });
    fireEvent.click(within(menu).getByRole("button", { name: "Done" }));
    await advance(1000);
    measured.mockReturnValue(at(window.innerHeight + 300));
    fireEvent.click(change);
    await screen.findByRole("dialog", { name: "Auto-score" });
    expect(scrolled).toHaveBeenLastCalledWith({ block: "center" });
  });

  it("queues every unscored job matching the filters from Score jobs, with the cost the user saw", async () => {
    const queued = makeMatchRun({ status: "queued", total: 2, estimatedCostCents: 3, startedAt: null, queuePosition: 1 });
    api.estimateMatchRun.mockImplementation(async (selection) =>
      paidEstimate(2, { selectionKind: selection.kind, matchingJobs: 2 })
    );
    api.startMatchRun.mockResolvedValue(queued);
    renderView("remote=true");

    fireEvent.click(await screen.findByRole("button", { name: "Score jobs" }));
    const dialog = await screen.findByRole("dialog", { name: "Score jobs" });
    fireEvent.click(await within(dialog).findByRole("radio", { name: "All unscored jobs matching your filters (2)" }));
    await waitFor(() =>
      expect(api.estimateMatchRun).toHaveBeenLastCalledWith({ kind: "filters", filters: { remote: true }, view: "all" })
    );
    api.getActiveMatchRun.mockResolvedValue(active(queued));
    // Once queued, the feed says the jobs are waiting: it is read again.
    api.getFeed.mockResolvedValue(
      makeFeed([
        makeItem(POSTING_A, 1, { scoring: "queued", scoringRunId: "match-1" }),
        makeItem(POSTING_B, 2, { scoring: "queued", scoringRunId: "match-1" }),
      ])
    );
    fireEvent.click(await within(dialog).findByRole("button", { name: "Score 2 jobs" }));

    await waitFor(() =>
      expect(api.startMatchRun).toHaveBeenCalledWith(
        { kind: "filters", filters: { remote: true }, view: "all" },
        { maxCostCents: 3 }
      )
    );
    expect(await screen.findByText("2 waiting (about $0.03)")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Score jobs" })).not.toBeInTheDocument(), AFTER_DIALOG);
    const card = screen.getByRole("article", { name: "Engineer 1" });
    expect(await within(card).findByRole("button", { name: "Queued" })).toBeInTheDocument();
    expect(within(card).queryByRole("button", { name: "Score this job" })).not.toBeInTheDocument();
  });

  it("cancels a waiting paid run after a confirmation, and a free one at once", async () => {
    const running = makeMatchRun({ scored: 1, total: 3 });
    const paid = autoRun({ id: "paid-2", total: 40, estimatedCostCents: 52.3 });
    const free = autoRun({ id: "free-3", origin: "manual", free: true, total: 25, estimatedCostCents: null, queuePosition: 2 });
    api.getActiveMatchRun.mockResolvedValue(active(running, paid, free));
    api.cancelMatchRun.mockImplementation(async (runId) => ({
      ...(runId === "paid-2" ? paid : free),
      status: "cancelled",
      error: "CANCELLED",
      charge: {
        free: runId !== "paid-2",
        costCents: 0,
        promptTokens: 0,
        completionTokens: 0,
        jobsMatched: 0,
        cachedJobs: 0,
        freeMatchUsed: false,
      },
    }));
    renderView();

    const waiting = await screen.findByRole("list", { name: "Waiting to be scored" });
    fireEvent.click(within(waiting).getByRole("button", { name: "Cancel: 40 more waiting (about $0.53)" }));
    const confirm = await screen.findByRole("dialog", { name: "Cancel scoring 40 jobs?" });
    expect(confirm).toHaveAccessibleDescription("They have not started, so nothing is charged. You can score them again later.");
    expect(api.cancelMatchRun).not.toHaveBeenCalled();
    api.getActiveMatchRun.mockResolvedValue(active(running, free));
    // Focus moves only once the confirmation has closed and the page is no longer hidden.
    const scoreJobs = screen.getByRole("button", { name: "Score jobs", hidden: true });
    expect(scoreJobs.closest('[aria-hidden="true"]')).not.toBeNull();
    const focusedWhileHidden: boolean[] = [];
    scoreJobs.addEventListener("focus", () => focusedWhileHidden.push(scoreJobs.closest('[aria-hidden="true"]') !== null));
    fireEvent.click(within(confirm).getByRole("button", { name: "Cancel scoring" }));
    await waitFor(() => expect(api.cancelMatchRun).toHaveBeenCalledWith("paid-2"));
    expect(await screen.findByText("Cancelled. No charge.")).toBeInTheDocument();
    // Its row went away: focus waits on the toolbar's Score jobs, not on a removed button.
    await waitFor(() => expect(scoreJobs).toHaveFocus(), AFTER_DIALOG);
    expect(focusedWhileHidden).toEqual([false]);

    fireEvent.click(await screen.findByRole("button", { name: "Cancel: 25 more waiting (free)" }));
    await waitFor(() => expect(api.cancelMatchRun).toHaveBeenCalledWith("free-3"));
    expect(screen.queryByRole("dialog", { name: /^Cancel scoring/ })).not.toBeInTheDocument();
    expect(await screen.findByText("Cancelled. Your free scores were not used.")).toBeInTheDocument();
  });

  it("asks to cancel one job in the singular", async () => {
    api.getActiveMatchRun.mockResolvedValue(active(autoRun({ id: "one-1", total: 1, estimatedCostCents: 1.4 })));
    renderView();
    const cancel = await screen.findByRole("button", { name: "Cancel: 1 waiting (about $0.02)" });
    cancel.focus();
    fireEvent.click(cancel);
    const confirm = await screen.findByRole("dialog", { name: "Cancel scoring 1 job?" });
    expect(confirm).toHaveAccessibleDescription("It has not started, so nothing is charged. You can score it again later.");
    // Keep waiting gives the focus back to the row's Cancel.
    fireEvent.click(within(confirm).getByRole("button", { name: "Keep waiting" }));
    await waitFor(
      () => expect(screen.getByRole("button", { name: "Cancel: 1 waiting (about $0.02)" })).toHaveFocus(),
      AFTER_DIALOG
    );
  });

  it("names the job of a card's run that could not score it", async () => {
    jest.useFakeTimers();
    const cardRun = makeMatchRun({
      id: "card-9",
      origin: "card",
      lane: "single",
      status: "running",
      postingIds: [POSTING_A],
      total: 1,
    });
    api.getActiveMatchRun.mockImplementation(script(active(cardRun), active()));
    api.getMatchRun.mockResolvedValue({
      ...cardRun,
      status: "failed",
      error: "INSUFFICIENT_BALANCE",
      charge: {
        free: false,
        costCents: 0,
        promptTokens: 0,
        completionTokens: 0,
        jobsMatched: 0,
        cachedJobs: 0,
        freeMatchUsed: false,
      },
    });
    renderView();
    await screen.findByRole("article", { name: "Engineer 1" });
    await advance(RUN_POLL_INTERVAL_MS);

    expect(await screen.findByText('Could not score "Engineer 1": not enough balance. No charge.')).toBeInTheDocument();
  });

  it("says why a cancel came too late, never the server's text", async () => {
    const paid = autoRun({ id: "paid-2", total: 40, estimatedCostCents: 52.3 });
    api.getActiveMatchRun.mockResolvedValue(active(paid));
    api.cancelMatchRun.mockRejectedValue(
      apiError(409, { statusCode: 409, code: "RUN_NOT_CANCELLABLE", message: "Run is running", details: { status: "running" } })
    );
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Cancel: 40 waiting (about $0.53)" }));
    fireEvent.click(within(await screen.findByRole("dialog", { name: "Cancel scoring 40 jobs?" })).getByRole("button", { name: "Cancel scoring" }));
    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("This scoring already started and can no longer be cancelled.", "error")
    );
    // The run is still there: focus is not moved away from it.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);
    expect(screen.getByRole("button", { name: "Score jobs" })).not.toHaveFocus();
  });

  it("moves focus to the progress area after a cancel while Score jobs cannot take it (no jobs listed)", async () => {
    api.getFeed.mockResolvedValue(makeFeed([]));
    const free = autoRun({ id: "free-3", origin: "manual", free: true, total: 25, estimatedCostCents: null });
    api.getActiveMatchRun.mockResolvedValue(active(free));
    api.cancelMatchRun.mockResolvedValue({
      ...free,
      status: "cancelled",
      error: "CANCELLED",
      charge: {
        free: true,
        costCents: 0,
        promptTokens: 0,
        completionTokens: 0,
        jobsMatched: 0,
        cachedJobs: 0,
        freeMatchUsed: false,
      },
    });
    renderView();

    const waiting = await screen.findByRole("list", { name: "Waiting to be scored" });
    const area = waiting.closest('[tabindex="-1"]') as HTMLElement;
    expect(area).not.toBeNull();
    // An empty list: Score jobs is disabled, so it cannot take the focus.
    expect(await screen.findByRole("button", { name: "Score jobs" })).toBeDisabled();
    api.getActiveMatchRun.mockResolvedValue(active());
    const cancel = within(waiting).getByRole("button", { name: "Cancel: 25 waiting (free)" });
    cancel.focus();
    fireEvent.click(cancel);

    expect(await screen.findByText("Cancelled. Your free scores were not used.")).toBeInTheDocument();
    await waitFor(() => expect(area).toHaveFocus());
    expect(area).toBeInTheDocument();
  });

  it("scores a job from its card at once: Queued, then Scoring..., then its match", async () => {
    jest.useFakeTimers();
    const cardRun = makeMatchRun({
      id: "card-1",
      origin: "card",
      lane: "single",
      status: "queued",
      queuePosition: 1,
      total: 1,
      postingIds: [POSTING_A],
      startedAt: null,
    });
    api.scorePosting.mockResolvedValue({ postingId: POSTING_A, scoring: "queued", run: cardRun });
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    const score = within(card).getByRole("button", { name: "Score this job" });
    expect(score).toHaveAccessibleDescription("Score this job, usually 1 to 2 cents");
    api.getActiveMatchRun.mockResolvedValue(active(cardRun));
    fireEvent.click(score);

    await waitFor(() => expect(api.scorePosting).toHaveBeenCalledWith(POSTING_A));
    // The same button now says the job waits (no place in line: that is its run's, not the job's).
    expect(await within(card).findByRole("button", { name: "Queued" })).toBe(score);
    expect(score).toHaveAccessibleDescription("Waiting to be scored");
    expect(api.estimateMatchRun).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // The other card can be scored meanwhile.
    expect(within(screen.getByRole("article", { name: "Engineer 2" })).getByRole("button", { name: "Score this job" })).toBeEnabled();

    const running = { ...cardRun, status: "running" as const, queuePosition: null };
    api.getActiveMatchRun.mockResolvedValue(active(running));
    api.getFeed.mockResolvedValue(makeFeed([makeItem(POSTING_A, 1, { scoring: "scoring", scoringRunId: "card-1" }), itemB()]));
    await advance(RUN_POLL_INTERVAL_MS);
    expect(await within(card).findByRole("button", { name: "Scoring" })).toBe(score);

    api.getActiveMatchRun.mockResolvedValue(active());
    api.getMatchRun.mockResolvedValue({ ...running, status: "completed", scored: 1 });
    api.getFeed.mockResolvedValue(makeFeed([makeItem(POSTING_A, 1, { match: makeMatch(84) }), itemB()]));
    await advance(RUN_POLL_INTERVAL_MS);
    expect(await within(card).findByRole("img", { name: "84% Strong match" })).toBeInTheDocument();
    expect(within(card).queryByText("Scoring...")).not.toBeInTheDocument();
    // A card that scored cleanly needs no summary: its match says it.
    expect(screen.queryByText("Scored 1 job.")).not.toBeInTheDocument();
  });

  it("explains on the card why it could not be scored, with Add balance", async () => {
    api.scorePosting.mockRejectedValue(
      apiError(402, {
        statusCode: 402,
        message: "Insufficient funds",
        error: "InsufficientFunds",
        details: { requiredCents: 1.5, availableCents: 0, shortfallCents: 1.5 },
      })
    );
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Score this job" }));
    const alert = await within(card).findByRole("alert");
    expect(alert).toHaveTextContent("Not enough balance.");
    expect(within(alert).getByRole("link", { name: "Add balance" })).toHaveAttribute("href", "/dashboard/billing");
    expect(within(screen.getByRole("article", { name: "Engineer 2" })).queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows a job's skills on its card and lists them all in the drawer", async () => {
    const requirements = {
      mustHaveSkills: ["React", "TypeScript", "GraphQL", "Testing"],
      niceToHaveSkills: ["Storybook", "WebGL"],
      minYearsExperience: 4,
      seniority: "senior" as const,
    };
    const requirement = (text: string, kind: "must" | "nice", met: boolean) => ({ text, kind, met, evidence: null }) as const;
    const scored = makeItem(POSTING_A, 1, {
      match: {
        ...makeMatch(82),
        requirements: [
          requirement("React", "must", true),
          requirement("TypeScript", "must", false),
          requirement("GraphQL", "must", false),
          requirement("Testing", "must", false),
          requirement("Storybook", "nice", false),
          requirement("WebGL", "nice", false),
        ],
      },
      requirements,
      state: { savedAt: FOUND_AT },
    });
    api.getFeed.mockResolvedValue(makeFeed([scored, itemB()]));
    api.getPosting.mockResolvedValue(scored);
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(within(card).getByText("4+ yrs")).toBeInTheDocument();
    // Scored: requirement chips (met or missing) in place of the skill chips, four and then +N.
    expect(within(card).getByText("React").closest("[data-status]")).toHaveAttribute("data-status", "met");
    expect(within(card).getByText("GraphQL").closest("[data-status]")).toHaveAttribute("data-status", "missing");
    expect(card.querySelectorAll("[data-matched]")).toHaveLength(0);
    expect(within(card).getByText(/^\+\d$/)).toBeInTheDocument();
    expect(within(card).queryByText("Storybook")).not.toBeInTheDocument();

    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    // In the chips row (the body's first row), the state chips come before the skills, so they never read as skills.
    const chipsRow = within(drawer).getByRole("region", { name: "Engineer 1" }).firstElementChild as HTMLElement;
    const labels = Array.from(chipsRow.querySelectorAll(".MuiChip-label"), (label) => label.firstChild?.textContent);
    expect(labels.indexOf("Saved")).toBeGreaterThanOrEqual(0);
    expect(labels.indexOf("Saved")).toBeLessThan(labels.indexOf("React"));
    expect(within(chipsRow).getByText("React").closest(".MuiChip-root")).toHaveAttribute("data-matched", "true");
    const match = within(drawer).getByRole("region", { name: "How you match" });
    expect(
      within(within(match).getByRole("list", { name: "Must-have" }))
        .getAllByRole("listitem")
        .map((entry) => entry.getAttribute("data-met"))
    ).toEqual(["true", "false", "false", "false"]);
    expect(
      within(within(match).getByRole("list", { name: "Nice-to-have" }))
        .getAllByRole("listitem")
        .map((entry) => entry.textContent)
    ).toEqual(["Missing: StorybookNot found in your profile", "Missing: WebGLNot found in your profile"]);
    // The requirements' seniority with their years.
    expect(factDetail(drawer, "Experience").textContent).toBe("Senior · 4+ years experience");
  });

  it("lists the extracted skills, plain, in the drawer of an older score (no requirements of its own)", async () => {
    const old = makeItem(POSTING_A, 1, {
      match: { ...makeMatch(72), requirements: [], summary: "Scored with an earlier version. Re-score to see the details." },
      requirements: { mustHaveSkills: ["Go", "PostgreSQL"], niceToHaveSkills: ["Kafka"], minYearsExperience: 0, seniority: "mid" },
      scoreOutdated: true,
      outdatedReason: "scorer",
      scoring: "queued",
      scoringRunId: "refresh-1",
    });
    api.getPosting.mockResolvedValue(old);
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const match = within(drawer).getByRole("region", { name: "How you match" });
    const mustHave = within(match).getByRole("list", { name: "Must-have skills" });
    expect(mustHave).toHaveAttribute("role", "list");
    expect(within(mustHave).getAllByRole("listitem").map((entry) => entry.textContent)).toEqual(["Go", "PostgreSQL"]);
    expect(within(within(match).getByRole("list", { name: "Nice-to-have skills" })).getByText("Kafka")).toBeInTheDocument();
    expect(match.querySelectorAll("[data-matched]")).toHaveLength(0);
    // No checklist to show: no requirement groups.
    expect(within(match).queryByRole("list", { name: "Must-have" })).not.toBeInTheDocument();
    expect(within(match).getByText("Updating...")).toBeInTheDocument();
    // Still an earlier version's score while it waits: no sentence about it.
    expect(within(match).queryByText(/Scored with an earlier version/)).not.toBeInTheDocument();
  });
});

describe("JobsForYouView: outdated scores are the user's to re-score", () => {
  /** A job whose score is outdated for `reason`. */
  const outdated = (postingId: string, index: number, reason: "profile" | "scorer" | "description") =>
    makeItem(postingId, index, { match: makeMatch(80), scoreOutdated: true, outdatedReason: reason });

  const POSTING_C = "2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e";

  it("never starts a run on load, whatever the reason or the auto-score setting, and says why on each card", async () => {
    api.getFeed.mockResolvedValue(
      makeFeed([outdated(POSTING_A, 1, "profile"), outdated(POSTING_B, 2, "description"), outdated(POSTING_C, 3, "scorer")])
    );
    renderView();

    const reasons: Array<[string, string]> = [
      ["Engineer 1", "Your profile changed since this score"],
      ["Engineer 2", "The description changed"],
      ["Engineer 3", "Scored with an earlier version"],
    ];
    for (const [name, why] of reasons) {
      const card = await screen.findByRole("article", { name });
      const chip = within(card).getByText("Score may be outdated").closest(".MuiChip-root") as HTMLElement;
      // The reason is the chip's tooltip, its accessible description, reachable by keyboard.
      expect(chip).toHaveAccessibleDescription(why);
      expect(chip).toHaveAttribute("tabindex", "0");
      expect(within(card).getByRole("button", { name: "Re-score" })).toBeInTheDocument();
    }
    // The judge's summary stays for a profile or description change; an earlier version's score has only its chip.
    expect(within(screen.getByRole("article", { name: "Engineer 1" })).getByText("Strong on React, but the role asks for Go.")).toBeInTheDocument();
    expect(within(screen.getByRole("article", { name: "Engineer 2" })).getByText("Strong on React, but the role asks for Go.")).toBeInTheDocument();
    expect(within(screen.getByRole("article", { name: "Engineer 3" })).queryByText("Strong on React, but the role asks for Go.")).not.toBeInTheDocument();

    // The settings (auto-score on) and the queue are read: nothing starts by itself.
    await waitFor(() => expect(screen.getByRole("button", { name: "Auto-score" })).toBeEnabled());
    await waitFor(() => expect(api.getActiveMatchRun).toHaveBeenCalled());
    await act(async () => undefined);
    expect(api.startMatchRun).not.toHaveBeenCalled();
    expect(api.scorePosting).not.toHaveBeenCalled();
  });

  it("re-scores an outdated job only through the score dialog its Re-score opens", async () => {
    api.getFeed.mockResolvedValue(makeFeed([outdated(POSTING_A, 1, "scorer"), itemB()]));
    api.estimateMatchRun.mockResolvedValue(paidEstimate(1));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Re-score" }));
    expect(await screen.findByRole("dialog", { name: "Score 1 job" })).toBeInTheDocument();
    expect(api.estimateMatchRun).toHaveBeenCalledWith(ids(POSTING_A));
    expect(api.startMatchRun).not.toHaveBeenCalled();
  });

  it("says an older score is outdated once, by its chip, on the card and in the drawer", async () => {
    const old = {
      ...outdated(POSTING_A, 1, "scorer"),
      match: { ...makeMatch(72), requirements: [], summary: "Scored with an earlier version. Re-score to see the details." },
    };
    api.getFeed.mockResolvedValue(makeFeed([old, itemB()]));
    api.getPosting.mockResolvedValue(old);
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(within(card).getByText("Score may be outdated")).toBeInTheDocument();
    expect(within(card).queryByText(/Scored with an earlier version/)).not.toBeInTheDocument();

    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const match = within(drawer).getByRole("region", { name: "How you match" });
    expect(within(match).queryByText(/Scored with an earlier version/)).not.toBeInTheDocument();
    expect(match.querySelector("[data-testid='FactCheckOutlinedIcon']")).toBeNull();
    const chip = within(match).getByText("Score may be outdated").closest(".MuiChip-root") as HTMLElement;
    expect(chip).toHaveAccessibleDescription("Scored with an earlier version");
    expect(within(drawer).getByRole("button", { name: "Re-score this job" })).toBeInTheDocument();
    expect(api.startMatchRun).not.toHaveBeenCalled();
  });

  it.each(["profile", "description"] as const)(
    "keeps the judge's summary in the drawer of a score outdated by a %s change",
    async (reason) => {
      const item = outdated(POSTING_A, 1, reason);
      api.getPosting.mockResolvedValue(item);
      renderView(`job=${POSTING_A}`);

      const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
      const match = within(drawer).getByRole("region", { name: "How you match" });
      expect(await within(match).findByText("Score may be outdated")).toBeInTheDocument();
      expect(within(match).getByText("Strong on React, but the role asks for Go.")).toBeInTheDocument();
    }
  );
});
