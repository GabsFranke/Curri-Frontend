// Shared mocks, fixtures and helpers: see JobsForYouView.harness.tsx. Import it first.
import {
  AFTER_DIALOG,
  api,
  POSTING_A,
  FOUND_AT,
  makeState,
  makeItem,
  makeFeed,
  makeMatchRun,
  paidEstimate,
  active,
  ids,
  apiError,
  advance,
  renderView,
  companyJobs,
  stackedPage,
  stackBatch,
  serveStacks,
  deferred,
  barOf,
  nextAt,
  hiddenState,
  batchCalls,
  mercado,
  acme,
  RUN_POLL_INTERVAL_MS,
} from "./JobsForYouView.harness";
import { act, configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { FeedResponse } from "@/types/jobs.types";

describe("JobsForYouView: stacks by company", () => {
  // Each test walks many async steps (pages, batches, the drawer and its detail): in a loaded full run
  // the default 1 s per wait can run out. Waits still end as soon as what they wait for is there.
  beforeAll(() => configure({ asyncUtilTimeout: 5000 }));
  afterAll(() => configure({ asyncUtilTimeout: 1000 }));

  it("shows one card per company, the bar on stacks of 2 or more, and pages over companies", async () => {
    serveStacks(() => stackedPage([mercado(3), acme()], { total: 64, stackTotal: 25, hasMore: true }));
    renderView();

    const list = await screen.findByRole("list", { name: "Your jobs" });
    await waitFor(() => expect(within(list).getAllByRole("article")).toHaveLength(2));
    const stacked = within(list).getByRole("article", { name: "Mercado Libre job 1" });
    expect(within(stacked).getByRole("group", { name: "1 of 3 jobs at Mercado Libre" })).toBeInTheDocument();
    const single = within(list).getByRole("article", { name: "Acme job 1" });
    expect(within(single).queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument();
    expect(api.getFeed).toHaveBeenCalledWith({ view: "all", sort: "found", page: 1, stack: true });
    // The pages go over companies; the toolbar still counts jobs.
    expect(screen.getByText("Showing 1 to 20 of 25 companies")).toBeInTheDocument();
    expect(screen.getByText("64 jobs")).toBeInTheDocument();
  });

  it("renders today's flat cards when the page has no stacks (the Saved tab)", async () => {
    const saved = companyJobs(1, "Mercado Libre", 1, 2).map((item) => ({
      ...item,
      state: makeState({ savedAt: FOUND_AT }),
    }));
    api.getFeed.mockImplementation(async (query) =>
      query?.view === "saved" ? makeFeed(saved, { total: 45 }) : makeFeed([])
    );
    renderView("view=saved");

    expect(await screen.findByRole("article", { name: "Mercado Libre job 1" })).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "Mercado Libre job 2" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument();
    expect(api.getFeed).toHaveBeenLastCalledWith({ view: "saved", sort: "found", page: 1 });
    expect(screen.getByText("Showing 1 to 20 of 45 jobs")).toBeInTheDocument();
  });

  it("flips without marking jobs seen, and keeps the shown job through a revalidation", async () => {
    const stack = mercado(3);
    let page = stackedPage([stack]);
    serveStacks(() => page);
    api.savePosting.mockResolvedValue({ postingId: stack.jobs[1].postingId, state: makeState({ savedAt: FOUND_AT }) });
    renderView();

    await screen.findByRole("group", { name: "1 of 3 jobs at Mercado Libre" });
    fireEvent.click(nextAt("Mercado Libre"));
    const card = screen.getByRole("article", { name: "Mercado Libre job 2" });
    expect(within(card).getByRole("group", { name: "2 of 3 jobs at Mercado Libre" })).toBeInTheDocument();
    expect(api.markSeen).not.toHaveBeenCalled();

    // The revalidation after a save puts job 2 first (its score landed under Best match, say): it stays shown.
    page = stackedPage([{ ...stack, jobs: [stack.jobs[1], stack.jobs[0], stack.jobs[2]] }]);
    fireEvent.click(within(card).getByRole("button", { name: "Save job" }));
    await waitFor(() => expect(barOf("Mercado Libre")).toHaveAccessibleName("1 of 3 jobs at Mercado Libre"));
    expect(screen.getByRole("article", { name: "Mercado Libre job 2" })).toBeInTheDocument();
  });

  it("hiding the shown job shows the next one, moves focus to its Hide button and updates both totals; Undo keeps it shown", async () => {
    const stack = mercado(3);
    let page = stackedPage([stack, acme()]);
    serveStacks(() => page);
    api.hidePosting.mockImplementation(async (postingId) => {
      page = stackedPage([{ ...stack, jobs: stack.jobs.slice(1) }, acme()]);
      return { postingId, state: hiddenState() };
    });
    api.unhidePosting.mockImplementation(async (postingId) => {
      page = stackedPage([stack, acme()]);
      return { postingId, state: makeState() };
    });
    renderView();

    const first = await screen.findByRole("article", { name: "Mercado Libre job 1" });
    expect(screen.getByText("4 jobs")).toBeInTheDocument();
    fireEvent.click(within(first).getByRole("button", { name: "Not interested" }));

    const next = await screen.findByRole("article", { name: "Mercado Libre job 2" });
    await waitFor(() => expect(within(next).getByRole("button", { name: "Not interested" })).toHaveFocus());
    expect(within(next).getByRole("group", { name: "1 of 2 jobs at Mercado Libre" })).toBeInTheDocument();
    expect(screen.getByText("3 jobs")).toBeInTheDocument();
    expect(api.hidePosting).toHaveBeenCalledWith(stack.jobs[0].postingId);

    // The job comes back with the revalidation, at its place: the stack keeps showing job 2.
    fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
    await waitFor(() => expect(barOf("Mercado Libre")).toHaveAccessibleName("2 of 3 jobs at Mercado Libre"));
    expect(screen.getByRole("article", { name: "Mercado Libre job 2" })).toBeInTheDocument();
    expect(screen.getByText("4 jobs")).toBeInTheDocument();
  });

  it("a stack down to one job renders a plain card in the same cell", async () => {
    const stack = mercado(2);
    let page = stackedPage([stack]);
    serveStacks(() => page);
    api.hidePosting.mockImplementation(async (postingId) => {
      page = stackedPage([{ ...stack, jobs: stack.jobs.slice(1) }]);
      return { postingId, state: hiddenState() };
    });
    renderView();

    const first = await screen.findByRole("article", { name: "Mercado Libre job 1" });
    const cell = first.closest("li");
    fireEvent.click(within(first).getByRole("button", { name: "Not interested" }));

    const second = await screen.findByRole("article", { name: "Mercado Libre job 2" });
    await waitFor(() => expect(screen.queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument());
    expect(second.closest("li")).toBe(cell);
    await waitFor(() => expect(within(second).getByRole("button", { name: "Not interested" })).toHaveFocus());
  });

  it("hiding a company's only job moves focus to the first control of the next card", async () => {
    let page = stackedPage([acme(), mercado(3)]);
    serveStacks(() => page);
    api.hidePosting.mockImplementation(async (postingId) => {
      page = stackedPage([mercado(3)]);
      return { postingId, state: hiddenState() };
    });
    renderView();

    const single = await screen.findByRole("article", { name: "Acme job 1" });
    fireEvent.click(within(single).getByRole("button", { name: "Not interested" }));

    await waitFor(() => expect(screen.queryByRole("article", { name: "Acme job 1" })).not.toBeInTheDocument());
    // At the first job ‹ is disabled: › is the first control of the Mercado Libre card.
    await waitFor(() => expect(nextAt("Mercado Libre")).toHaveFocus());
  });

  describe("loading the rest of a stack", () => {
    it("asks for the next 20 with stackKey and no stack at the second-to-last loaded job, merged without duplicates", async () => {
      const stack = mercado(58);
      serveStacks(
        () => stackedPage([stack]),
        async (query) => stackBatch(stack.jobs, query.page ?? 1)
      );
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      const next = nextAt("Mercado Libre");
      fireEvent.click(next);
      fireEvent.click(next);
      expect(batchCalls()).toHaveLength(0);
      // Job 4 of the 5 loaded: the next batch is asked for.
      fireEvent.click(next);
      await waitFor(() =>
        expect(api.getFeed).toHaveBeenCalledWith({
          view: "all",
          sort: "found",
          page: 1,
          limit: 20,
          stackKey: "mercado libre",
        })
      );
      fireEvent.click(next);
      await waitFor(() => expect(next).not.toHaveAttribute("aria-busy"));
      fireEvent.click(next);
      fireEvent.click(next);
      // Job 7, past the first batch the page held; the batch's first 5 jobs are not shown twice.
      expect(screen.getByRole("article", { name: "Mercado Libre job 7" })).toBeInTheDocument();
      expect(barOf("Mercado Libre")).toHaveAccessibleName("7 of 58 jobs at Mercado Libre");
      expect(batchCalls()).toHaveLength(1);
    });

    it("waits on › with a spinner while the next job loads, then moves to it", async () => {
      const stack = mercado(58);
      const batch = deferred<FeedResponse>();
      serveStacks(() => stackedPage([stack]), () => batch.promise);
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      const next = nextAt("Mercado Libre");
      for (let press = 0; press < 4; press += 1) fireEvent.click(next);
      expect(barOf("Mercado Libre")).toHaveAccessibleName("5 of 58 jobs at Mercado Libre");
      await waitFor(() => expect(within(next).getByRole("progressbar")).toBeInTheDocument());

      fireEvent.click(next);
      expect(screen.getByRole("article", { name: "Mercado Libre job 5" })).toBeInTheDocument();
      await act(async () => batch.resolve(stackBatch(stack.jobs, 1)));
      expect(await screen.findByRole("article", { name: "Mercado Libre job 6" })).toBeInTheDocument();
      expect(within(next).queryByRole("progressbar")).not.toBeInTheDocument();
    });

    it("a scoring run's progress refreshes the page but not the stacks' loaded batches", async () => {
      jest.useFakeTimers();
      const stack = mercado(58);
      serveStacks(
        () => stackedPage([stack]),
        async (query) => stackBatch(stack.jobs, query.page ?? 1)
      );
      api.getActiveMatchRun.mockResolvedValue(active(makeMatchRun({ scored: 1 })));
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      expect(await screen.findByText("Scoring 1 of 3")).toBeInTheDocument();
      const next = nextAt("Mercado Libre");
      for (let press = 0; press < 4; press += 1) fireEvent.click(next);
      await waitFor(() => expect(batchCalls()).toHaveLength(1));
      await waitFor(() => expect(next).not.toHaveAttribute("aria-busy"));
      const pageCalls = () => api.getFeed.mock.calls.filter(([query]) => query?.stack).length;
      const pages = pageCalls();

      api.getActiveMatchRun.mockResolvedValue(active(makeMatchRun({ scored: 2 })));
      await advance(RUN_POLL_INTERVAL_MS);
      expect(await screen.findByText("Scoring 2 of 3")).toBeInTheDocument();
      await waitFor(() => expect(pageCalls()).toBeGreaterThan(pages));
      expect(batchCalls()).toHaveLength(1);
    });

    it("drops a card's waiting › press when a modal opens over the list before the next jobs come", async () => {
      const stack = mercado(58);
      const batch = deferred<FeedResponse>();
      serveStacks(() => stackedPage([stack]), () => batch.promise);
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      const next = nextAt("Mercado Libre");
      for (let press = 0; press < 4; press += 1) fireEvent.click(next);
      // Job 5, the last loaded: › waits for the batch.
      fireEvent.click(next);
      expect(next).toHaveAttribute("aria-busy", "true");

      // A modal (here Save search) hides the list; the jobs come meanwhile: nothing moves under it.
      fireEvent.click(screen.getByRole("button", { name: "Save search" }));
      const saving = await screen.findByRole("dialog", { name: "Save this search" });
      await act(async () => batch.resolve(stackBatch(stack.jobs, 1)));
      fireEvent.keyDown(saving, { key: "Escape" });
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);

      expect(barOf("Mercado Libre")).toHaveAccessibleName("5 of 58 jobs at Mercado Libre");
      // The press was dropped, not kept: a new one moves at once.
      fireEvent.click(nextAt("Mercado Libre"));
      expect(barOf("Mercado Libre")).toHaveAccessibleName("6 of 58 jobs at Mercado Libre");
    });

    it("hiding every held job of a stack in a row keeps the stack on the jobs its batch loaded", async () => {
      const stack = mercado(58);
      serveStacks(
        () => stackedPage([stack]),
        async (query) => stackBatch(stack.jobs, query.page ?? 1)
      );
      // The hides stay on their way: no revalidation refills the page meanwhile.
      api.hidePosting.mockReturnValue(new Promise(() => undefined));
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      const next = nextAt("Mercado Libre");
      for (let press = 0; press < 3; press += 1) fireEvent.click(next);
      await waitFor(() => expect(batchCalls()).toHaveLength(1));
      fireEvent.click(next);
      await waitFor(() => expect(next).not.toHaveAttribute("aria-busy"));
      const previous = screen.getByRole("button", { name: "Previous job at Mercado Libre" });
      for (let press = 0; press < 4; press += 1) fireEvent.click(previous);
      expect(screen.getByRole("article", { name: "Mercado Libre job 1" })).toBeInTheDocument();

      for (let n = 1; n <= 5; n += 1) {
        const card = screen.getByRole("article", { name: `Mercado Libre job ${n}` });
        fireEvent.click(within(card).getByRole("button", { name: "Not interested" }));
        expect(await screen.findByRole("article", { name: `Mercado Libre job ${n + 1}` })).toBeInTheDocument();
      }
      // The page held only jobs 1 to 5: the stack stays, on job 6 from its batch.
      expect(barOf("Mercado Libre")).toHaveAccessibleName("1 of 53 jobs at Mercado Libre");
    });

    it("hiding the shown job while › waits leaves the stack where it is when the batch lands", async () => {
      const stack = mercado(58);
      const fifth = stack.jobs[4].postingId;
      const batch = deferred<FeedResponse>();
      let page = stackedPage([stack]);
      serveStacks(() => page, () => batch.promise);
      api.hidePosting.mockImplementation(async (postingId) => {
        page = stackedPage([{ ...stack, jobs: stack.jobs.filter((item) => item.postingId !== postingId) }]);
        return { postingId, state: hiddenState() };
      });
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      const next = nextAt("Mercado Libre");
      for (let press = 0; press < 4; press += 1) fireEvent.click(next);
      // Job 5, the last loaded: › waits for the batch.
      fireEvent.click(next);
      expect(next).toHaveAttribute("aria-busy", "true");

      const card = screen.getByRole("article", { name: "Mercado Libre job 5" });
      fireEvent.click(within(card).getByRole("button", { name: "Not interested" }));
      expect(await screen.findByRole("article", { name: "Mercado Libre job 4" })).toBeInTheDocument();
      const hideButton = () =>
        within(screen.getByRole("article", { name: "Mercado Libre job 4" })).getByRole("button", { name: "Not interested" });
      await waitFor(() => expect(hideButton()).toHaveFocus());
      expect(api.hidePosting).toHaveBeenCalledWith(fifth);

      await act(async () =>
        batch.resolve(stackBatch(stack.jobs.filter((item) => item.postingId !== fifth), 1))
      );
      expect(screen.getByRole("article", { name: "Mercado Libre job 4" })).toBeInTheDocument();
      expect(barOf("Mercado Libre")).toHaveAccessibleName("4 of 57 jobs at Mercado Libre");
      expect(hideButton()).toHaveFocus();
    });

    it("says a failed load in the bar, and › tries again", async () => {
      const stack = mercado(58);
      let fail = true;
      serveStacks(
        () => stackedPage([stack]),
        async (query) => {
          if (fail) throw apiError(500, "boom");
          return stackBatch(stack.jobs, query.page ?? 1);
        }
      );
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      const next = nextAt("Mercado Libre");
      for (let press = 0; press < 4; press += 1) fireEvent.click(next);
      expect(await within(barOf("Mercado Libre")).findByRole("alert")).toHaveTextContent(
        "Could not load more jobs from Mercado Libre."
      );
      expect(batchCalls()).toHaveLength(1);
      expect(next).toBeEnabled();
      expect(within(next).queryByRole("progressbar")).not.toBeInTheDocument();

      fail = false;
      fireEvent.click(next);
      await waitFor(() => expect(batchCalls()).toHaveLength(2));
      expect(await screen.findByRole("article", { name: "Mercado Libre job 6" })).toBeInTheDocument();
      expect(within(barOf("Mercado Libre")).queryByRole("alert")).not.toBeInTheDocument();
    });

    it("a job hidden from a loaded batch leaves the stack", async () => {
      const stack = mercado(58);
      const hidden = new Set<string>();
      const shown = () => stack.jobs.filter((item) => !hidden.has(item.postingId));
      serveStacks(
        () => stackedPage([{ ...stack, jobs: shown() }]),
        async (query) => stackBatch(shown(), query.page ?? 1)
      );
      api.hidePosting.mockImplementation(async (postingId) => {
        hidden.add(postingId);
        return { postingId, state: hiddenState() };
      });
      renderView();

      await screen.findByRole("group", { name: "1 of 58 jobs at Mercado Libre" });
      const next = nextAt("Mercado Libre");
      for (let press = 0; press < 4; press += 1) fireEvent.click(next);
      await waitFor(() => expect(next).not.toHaveAttribute("aria-busy"));
      fireEvent.click(next);
      fireEvent.click(next);
      const seventh = screen.getByRole("article", { name: "Mercado Libre job 7" });

      fireEvent.click(within(seventh).getByRole("button", { name: "Not interested" }));
      const eighth = await screen.findByRole("article", { name: "Mercado Libre job 8" });
      expect(within(eighth).getByRole("group", { name: "7 of 57 jobs at Mercado Libre" })).toBeInTheDocument();
      await waitFor(() => expect(within(eighth).getByRole("button", { name: "Not interested" })).toHaveFocus());
      expect(api.hidePosting).toHaveBeenCalledWith(stack.jobs[6].postingId);
      // Back to job 6, then forward: job 7 is gone.
      fireEvent.click(screen.getByRole("button", { name: "Previous job at Mercado Libre" }));
      expect(screen.getByRole("article", { name: "Mercado Libre job 6" })).toBeInTheDocument();
      fireEvent.click(next);
      expect(screen.getByRole("article", { name: "Mercado Libre job 8" })).toBeInTheDocument();
    });
  });

  describe("Score jobs, this page", () => {
    it("scores every unscored job of the page's companies with the filters and sort", async () => {
      const queued = makeMatchRun({ status: "queued", total: 12, estimatedCostCents: 3, startedAt: null, queuePosition: 1 });
      serveStacks(() => stackedPage([mercado(8), acme()]));
      api.estimateMatchRun.mockImplementation(async (selection) =>
        paidEstimate(selection.kind === "stacks" ? 12 : 2, { selectionKind: selection.kind })
      );
      api.startMatchRun.mockResolvedValue(queued);
      renderView("sort=match&remote=true");

      fireEvent.click(await screen.findByRole("button", { name: "Score jobs" }));
      const dialog = await screen.findByRole("dialog", { name: "Score jobs" });
      expect(
        await within(dialog).findByRole("radio", { name: "Unscored jobs on this page (12 from 2 companies)" })
      ).toBeChecked();
      const selection = {
        kind: "stacks",
        stackKeys: ["mercado libre", "acme"],
        filters: { remote: true },
        view: "all",
        sort: "match",
      };
      expect(api.estimateMatchRun).toHaveBeenCalledWith(selection);

      fireEvent.click(await within(dialog).findByRole("button", { name: "Score 12 jobs" }));
      await waitFor(() => expect(api.startMatchRun).toHaveBeenCalledWith(selection, { maxCostCents: 3 }));
    });

    it("still sends the page's ids from a flat view", async () => {
      const saved = [makeItem(POSTING_A, 1, { state: { savedAt: FOUND_AT } })];
      api.getFeed.mockImplementation(async (query) =>
        query?.view === "saved" ? makeFeed(saved, { counts: { new: 0, saved: 1, applied: 0, hidden: 0 } }) : makeFeed([])
      );
      api.estimateMatchRun.mockResolvedValue(paidEstimate(1));
      renderView("view=saved");

      fireEvent.click(await screen.findByRole("button", { name: "Score jobs" }));
      const dialog = await screen.findByRole("dialog", { name: "Score jobs" });
      expect(within(dialog).getByRole("radio", { name: "Unscored jobs on this page (1)" })).toBeChecked();
      await waitFor(() => expect(api.estimateMatchRun).toHaveBeenCalledWith(ids(POSTING_A)));
    });
  });
});
