// Shared mocks, fixtures and helpers: see JobsForYouView.harness.tsx. Import it first.
import {
  mockCurrentSearch,
  api,
  mockCreateApplication,
  FOUND_AT,
  makeState,
  recordedApplication,
  makeFeed,
  renderView,
  companyJobs,
  stackedPage,
  stackBatch,
  deferred,
  barOf,
  hiddenState,
  batchCalls,
} from "./JobsForYouView.harness";
import type { StackFixture } from "./JobsForYouView.harness";
import { act, configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { FeedItem, FeedQuery } from "@/types/jobs.types";

describe("JobsForYouView: stacks by company", () => {
  // Each test walks many async steps (pages, batches, the drawer and its detail): in a loaded full run
  // the default 1 s per wait can run out. Waits still end as soon as what they wait for is there.
  beforeAll(() => configure({ asyncUtilTimeout: 5000 }));
  afterAll(() => configure({ asyncUtilTimeout: 1000 }));

  describe("a stack a job left keeps its place on the page", () => {
    const ml = companyJobs(1, "Mercado Libre", 1, 3);
    const [acme1] = companyJobs(2, "Acme", 1, 1);
    const [globex1] = companyJobs(3, "Globex", 1, 1);

    interface RankedOptions {
      limit?: number;
      batchGate?: Promise<void>;
      hold?: (query: FeedQuery) => Promise<void> | undefined;
    }

    /**
     * The server, ranking as the real one does: `ranked` is every job of the
     * list in feed order, and a stack sits where its best job not hidden nor
     * applied to ranks, `limit` stacks a page, each holding its first 5 jobs.
     * Its counts say how many jobs are hidden and applied to, so the Hidden
     * and Applied tabs show when a page read again has landed. A stack's
     * batch waits for `batchGate`, and a page for what `hold` gives for its
     * query.
     */
    const serveRanked = (ranked: FeedItem[], { limit = 20, batchGate, hold }: RankedOptions = {}) => {
      const hidden = new Set<string>();
      const applied = new Set<string>();
      const stacks = () => {
        const byKey = new Map<string, StackFixture>();
        for (const item of ranked.filter((job) => !hidden.has(job.postingId) && !applied.has(job.postingId))) {
          const key = item.job.company.toLowerCase();
          const stack = byKey.get(key) ?? { key, company: item.job.company, jobs: [] };
          stack.jobs.push(item);
          byKey.set(key, stack);
        }
        return Array.from(byKey.values());
      };
      api.getFeed.mockImplementation(async (query) => {
        if (query?.stackKey !== undefined) {
          await batchGate;
          return stackBatch(stacks().find((stack) => stack.key === query.stackKey)?.jobs ?? [], query.page ?? 1);
        }
        if (!query?.stack) return makeFeed([]);
        await hold?.(query);
        const all = stacks();
        const page = query.page ?? 1;
        return stackedPage(all.slice((page - 1) * limit, page * limit), {
          total: all.reduce((sum, stack) => sum + stack.jobs.length, 0),
          stackTotal: all.length,
          page,
          limit,
          hasMore: page * limit < all.length,
          counts: { new: 0, saved: 0, applied: applied.size, hidden: hidden.size },
        });
      });
      api.hidePosting.mockImplementation(async (postingId) => {
        hidden.add(postingId);
        return { postingId, state: hiddenState() };
      });
      api.unhidePosting.mockImplementation(async (postingId) => {
        hidden.delete(postingId);
        return { postingId, state: makeState() };
      });
      api.markApplied.mockImplementation(async (postingId) => {
        applied.add(postingId);
        return { postingId, state: makeState({ appliedAt: FOUND_AT }) };
      });
      // A new application marks its posting applied, as the server does.
      mockCreateApplication.mockImplementation(async (request) => {
        applied.add(request.posting_id as string);
        return recordedApplication();
      });
    };
    /** Mercado Libre's job 2 ranks below Acme: with its job 1 hidden, the server puts it after Acme. */
    const nextBelowAcme = () => serveRanked([ml[0], acme1, ml[1], ml[2]]);
    /** Two companies a page, and Mercado Libre's job 2 ranks last: with its job 1 hidden, it is on page 2. */
    const nextOnPage2 = (options: Omit<RankedOptions, "limit"> = {}) =>
      serveRanked([ml[0], acme1, globex1, ml[1], ml[2]], { limit: 2, ...options });

    /** The titles of the list's cards, in their order. */
    const cardTitles = () =>
      within(screen.getByRole("list", { name: "Your jobs" }))
        .getAllByRole("article")
        .map((card) => document.getElementById(card.getAttribute("aria-labelledby") ?? "")?.textContent);
    const hideButton = (title: string) =>
      within(screen.getByRole("article", { name: title })).getByRole("button", { name: "Not interested" });

    /** Hides Mercado Libre's job 1 from its card and waits for the page read again. */
    const hideFirstJob = async () => {
      await screen.findByRole("article", { name: "Mercado Libre job 1" });
      fireEvent.click(hideButton("Mercado Libre job 1"));
      await waitFor(() => expect(hideButton("Mercado Libre job 2")).toHaveFocus());
      await screen.findByRole("tab", { name: "Hidden (1)" });
    };

    it("stays in its cell on its next job when the server now ranks it below another stack", async () => {
      nextBelowAcme();
      renderView();

      await screen.findByRole("article", { name: "Mercado Libre job 1" });
      expect(cardTitles()).toEqual(["Mercado Libre job 1", "Acme job 1"]);
      await hideFirstJob();

      // The page read again puts Mercado Libre after Acme: it stays first, focus where it was.
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 1"]);
      expect(barOf("Mercado Libre")).toHaveAccessibleName("1 of 2 jobs at Mercado Libre");
      expect(hideButton("Mercado Libre job 2")).toHaveFocus();
      // Still on the page, it needs no batch.
      expect(batchCalls()).toHaveLength(0);
    });

    it("stays in its cell when the server now ranks it on a later page, and its next hide shows the job after", async () => {
      const batch = deferred<void>();
      nextOnPage2({ batchGate: batch.promise });
      // The save stays on its way: only the patch can mark the job saved.
      api.savePosting.mockReturnValueOnce(new Promise(() => undefined));
      renderView();

      await screen.findByRole("article", { name: "Mercado Libre job 1" });
      expect(cardTitles()).toEqual(["Mercado Libre job 1", "Acme job 1"]);
      await hideFirstJob();

      // The page read again holds Acme and Globex: Mercado Libre stays first, on the jobs it had.
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 1", "Globex job 1"]);
      expect(barOf("Mercado Libre")).toHaveAccessibleName("1 of 2 jobs at Mercado Libre");
      expect(hideButton("Mercado Libre job 2")).toHaveFocus();

      // Its jobs come from its first batch, asked at once and seeded with them meanwhile: a feed page, which
      // the patches reach before the server answers.
      await waitFor(() =>
        expect(api.getFeed).toHaveBeenCalledWith({ view: "all", sort: "found", page: 1, limit: 20, stackKey: "mercado libre" })
      );
      const second = screen.getByRole("article", { name: "Mercado Libre job 2" });
      fireEvent.click(within(second).getByRole("button", { name: "Save job" }));
      expect(await within(second).findByText("Saved")).toBeInTheDocument();
      await act(async () => batch.resolve());
      expect(within(screen.getByRole("article", { name: "Mercado Libre job 2" })).getByText("Saved")).toBeInTheDocument();

      fireEvent.click(hideButton("Mercado Libre job 2"));
      await waitFor(() => expect(hideButton("Mercado Libre job 3")).toHaveFocus());
      await screen.findByRole("tab", { name: "Hidden (2)" });
      expect(cardTitles()).toEqual(["Mercado Libre job 3", "Acme job 1", "Globex job 1"]);
      expect(screen.queryByRole("group", { name: /jobs at Mercado Libre$/ })).not.toBeInTheDocument();
      expect(api.hidePosting).toHaveBeenLastCalledWith(ml[1].postingId);
      expect(batchCalls()).toHaveLength(2);
    });

    it.each([
      ["below another stack", nextBelowAcme],
      ["on a later page", () => nextOnPage2()],
    ])("Undo keeps it in its cell on the job it shows, its next job ranked %s", async (_where, serve) => {
      serve();
      renderView();

      await hideFirstJob();
      expect(cardTitles()[0]).toBe("Mercado Libre job 2");

      // Job 1 is back, and so is Mercado Libre's place in the server's order: it shows job 2 still.
      fireEvent.click(await screen.findByRole("button", { name: "Undo" }));
      await screen.findByRole("tab", { name: "Hidden (0)" });
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 1"]);
      expect(barOf("Mercado Libre")).toHaveAccessibleName("2 of 3 jobs at Mercado Libre");
    });

    it.each([
      [
        "another sort, and back,",
        "",
        async () => {
          fireEvent.click(screen.getByRole("button", { name: "Sort: Recently found" }));
          fireEvent.click(screen.getByRole("menuitemradio", { name: "Recently posted" }));
          await waitFor(() =>
            expect(api.getFeed).toHaveBeenCalledWith({ view: "all", sort: "posted", page: 1, stack: true })
          );
          await waitFor(() => expect(cardTitles()).toEqual(["Acme job 1", "Globex job 1"]));
          fireEvent.click(screen.getByRole("button", { name: "Sort: Recently posted" }));
          fireEvent.click(screen.getByRole("menuitemradio", { name: "Recently found" }));
        },
      ],
      ["another filter", "remote=true", async () => fireEvent.click(screen.getByRole("button", { name: "Remove Remote" }))],
      [
        "page 2, and back,",
        "",
        async () => {
          fireEvent.click(screen.getByRole("button", { name: "Go to page 2" }));
          await waitFor(() => expect(cardTitles()).toEqual(["Mercado Libre job 2"]));
          fireEvent.click(screen.getByRole("button", { name: "Go to page 1" }));
        },
      ],
    ])("%s ends its place: the server's order shows", async (_change, search, change) => {
      nextOnPage2();
      renderView(search);

      await hideFirstJob();
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 1", "Globex job 1"]);

      await change();
      await waitFor(() => expect(cardTitles()).toEqual(["Acme job 1", "Globex job 1"]));
      expect(mockCurrentSearch()).toBe("");
    });

    it("goes once its last job is hidden, pinned or not", async () => {
      serveRanked([acme1, ml[0], globex1, ml[1]]);
      renderView();

      const acme = await screen.findByRole("article", { name: "Acme job 1" });
      expect(cardTitles()).toEqual(["Acme job 1", "Mercado Libre job 1", "Globex job 1"]);
      fireEvent.click(within(acme).getByRole("button", { name: "Not interested" }));
      await screen.findByRole("tab", { name: "Hidden (1)" });
      expect(cardTitles()).toEqual(["Mercado Libre job 1", "Globex job 1"]);

      // Mercado Libre keeps its cell on its job 2, which ranks after Globex, then goes with it.
      fireEvent.click(hideButton("Mercado Libre job 1"));
      await screen.findByRole("tab", { name: "Hidden (2)" });
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Globex job 1"]);
      fireEvent.click(hideButton("Mercado Libre job 2"));
      await screen.findByRole("tab", { name: "Hidden (3)" });
      expect(cardTitles()).toEqual(["Globex job 1"]);
    });

    it("keeps two pinned stacks in their order, before the stacks after them, when a stack before them leaves", async () => {
      const [initech1] = companyJobs(4, "Initech", 1, 1);
      const acme = companyJobs(2, "Acme", 1, 2);
      const [hooli1] = companyJobs(5, "Hooli", 1, 1);
      // Mercado Libre's and Acme's jobs 2 rank last.
      serveRanked([initech1, ml[0], acme[0], globex1, hooli1, ml[1], acme[1]]);
      renderView();

      await screen.findByRole("article", { name: "Initech job 1" });
      expect(cardTitles()).toEqual(["Initech job 1", "Mercado Libre job 1", "Acme job 1", "Globex job 1", "Hooli job 1"]);
      fireEvent.click(hideButton("Mercado Libre job 1"));
      await screen.findByRole("tab", { name: "Hidden (1)" });
      fireEvent.click(hideButton("Acme job 1"));
      await screen.findByRole("tab", { name: "Hidden (2)" });
      expect(cardTitles()).toEqual(["Initech job 1", "Mercado Libre job 2", "Acme job 2", "Globex job 1", "Hooli job 1"]);

      // Initech, before both, goes: they move up together, and Globex stays after them.
      fireEvent.click(hideButton("Initech job 1"));
      await screen.findByRole("tab", { name: "Hidden (3)" });
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 2", "Globex job 1", "Hooli job 1"]);
    });

    it("keeps its cell when its first job is marked applied from its card", async () => {
      nextBelowAcme();
      renderView();

      const first = await screen.findByRole("article", { name: "Mercado Libre job 1" });
      fireEvent.click(within(first).getByRole("button", { name: "Mark as applied" }));
      fireEvent.click(await within(first).findByRole("button", { name: "Yes, I applied" }));
      await waitFor(() =>
        expect(
          within(screen.getByRole("article", { name: "Mercado Libre job 2" })).getByRole("button", { name: "Mark as applied" })
        ).toHaveFocus()
      );
      expect(mockCreateApplication).toHaveBeenCalledWith(expect.objectContaining({ posting_id: ml[0].postingId }));

      // The page read again puts Mercado Libre after Acme: it stays first.
      await screen.findByRole("tab", { name: "Applied (1)" });
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 1"]);
      expect(barOf("Mercado Libre")).toHaveAccessibleName("1 of 2 jobs at Mercado Libre");
    });

    it("keeps the page as it is, its pinned stack included, while page 2 loads", async () => {
      const secondPage = deferred<void>();
      nextOnPage2({ hold: (query) => (query.page === 2 ? secondPage.promise : undefined) });
      renderView();

      await hideFirstJob();
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 1", "Globex job 1"]);

      fireEvent.click(screen.getByRole("button", { name: "Go to page 2" }));
      await waitFor(() => expect(api.getFeed).toHaveBeenCalledWith({ view: "all", sort: "found", page: 2, stack: true }));
      // Page 1 stays on screen until page 2 comes, and nothing on it moves meanwhile.
      expect(cardTitles()).toEqual(["Mercado Libre job 2", "Acme job 1", "Globex job 1"]);

      await act(async () => secondPage.resolve());
      await waitFor(() => expect(cardTitles()).toEqual(["Mercado Libre job 2"]));
      expect(screen.getByText("Showing 3 to 3 of 3 companies")).toBeInTheDocument();
    });

    it("pins nothing from the previous list's page, kept on screen while another sort loads", async () => {
      const posted = deferred<void>();
      nextOnPage2({ hold: (query) => (query.sort === "posted" ? posted.promise : undefined) });
      renderView();

      await screen.findByRole("article", { name: "Mercado Libre job 1" });
      fireEvent.click(screen.getByRole("button", { name: "Sort: Recently found" }));
      fireEvent.click(screen.getByRole("menuitemradio", { name: "Recently posted" }));
      await waitFor(() => expect(api.getFeed).toHaveBeenCalledWith({ view: "all", sort: "posted", page: 1, stack: true }));
      // The "Recently found" page is still on screen: its card hides as any, showing the next job.
      const first = await screen.findByRole("article", { name: "Mercado Libre job 1" });
      fireEvent.click(await within(first).findByRole("button", { name: "Not interested" }));
      expect(await screen.findByRole("article", { name: "Mercado Libre job 2" })).toBeInTheDocument();
      await waitFor(() => expect(api.hidePosting).toHaveBeenCalledWith(ml[0].postingId));

      // The "Recently posted" page comes in the server's order: Mercado Libre is on its page 2.
      await act(async () => posted.resolve());
      await screen.findByRole("tab", { name: "Hidden (1)" });
      expect(cardTitles()).toEqual(["Acme job 1", "Globex job 1"]);
    });
  });
});
