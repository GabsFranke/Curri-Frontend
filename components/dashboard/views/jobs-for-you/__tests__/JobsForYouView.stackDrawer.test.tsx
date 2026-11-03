// Shared mocks, fixtures and helpers: see JobsForYouView.harness.tsx. Import it first.
import {
  AFTER_DIALOG,
  PATH,
  mockHistory,
  mockCurrentSearch,
  mockSearchOf,
  mockNotify,
  mockRouter,
  api,
  mockCreateApplication,
  FOUND_AT,
  makeState,
  recordedApplication,
  makeFeed,
  apiError,
  renderView,
  companyJobs,
  stackedPage,
  stackBatch,
  serveStacks,
  deferred,
  barOf,
  hiddenState,
  batchCalls,
  mercado,
  acme,
} from "./JobsForYouView.harness";
import type { StackFixture } from "./JobsForYouView.harness";
import { act, configure, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { FeedResponse } from "@/types/jobs.types";

describe("JobsForYouView: stacks by company", () => {
  // Each test walks many async steps (pages, batches, the drawer and its detail): in a loaded full run
  // the default 1 s per wait can run out. Waits still end as soon as what they wait for is there.
  beforeAll(() => configure({ asyncUtilTimeout: 5000 }));
  afterAll(() => configure({ asyncUtilTimeout: 1000 }));

  describe("the job drawer of a stacked job", () => {
    /** Answers the detail of any posting of these stacks. */
    const serveDetails = (...stacks: StackFixture[]) =>
      api.getPosting.mockImplementation(async (postingId) => {
        const found = stacks.flatMap((stack) => stack.jobs).find((item) => item.postingId === postingId);
        if (!found) throw apiError(404, { code: "JOB_NOT_FOUND", message: "gone" });
        return found;
      });

    /** Opens the drawer from the card that shows `title`. */
    const openFromCard = async (title: string) => {
      const card = await screen.findByRole("article", { name: title });
      fireEvent.click(within(card).getByRole("button", { name: title }));
      return screen.findByRole("dialog", { name: title });
    };

    const drawerBar = (drawer: HTMLElement) => within(drawer).getByRole("group", { name: /jobs at Mercado Libre$/ });
    const drawerNext = (drawer: HTMLElement) => within(drawer).getByRole("button", { name: "Next job at Mercado Libre" });
    const drawerPrevious = (drawer: HTMLElement) =>
      within(drawer).getByRole("button", { name: "Previous job at Mercado Libre" });
    const shownDrawer = () => screen.getByRole("dialog");

    it("focuses the details that scroll when it opens, so the keys scroll them, and gives focus back on close", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();

      const card = await screen.findByRole("article", { name: "Mercado Libre job 1" });
      const title = within(card).getByRole("button", { name: "Mercado Libre job 1" });
      title.focus();
      fireEvent.click(title);
      const drawer = await screen.findByRole("dialog", { name: "Mercado Libre job 1" }, AFTER_DIALOG);
      const details = within(drawer).getByRole("region", { name: "Mercado Libre job 1" });
      // The area under the stack bar that scrolls, reachable with Tab too; not the paper, which no longer scrolls.
      expect(details).toBe(drawer.lastElementChild);
      expect(details).toHaveAttribute("tabindex", "0");
      await waitFor(() => expect(details).toHaveFocus());

      fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);
      await waitFor(() => expect(title).toHaveFocus());
    });

    it("focuses the details again when it reopens while it still slides out", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      await waitFor(() => expect(within(drawer).getByRole("region", { name: "Mercado Libre job 1" })).toHaveFocus());
      fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
      // Before the slide-out ends (its content is still there), the same card opens it again; focus
      // is back on that card's title by then, as after any close.
      const card = screen.getByRole("article", { name: "Mercado Libre job 1", hidden: true });
      const title = within(card).getByRole("button", { name: "Mercado Libre job 1", hidden: true });
      act(() => title.focus());
      fireEvent.click(title);

      const reopened = await screen.findByRole("dialog", { name: "Mercado Libre job 1" });
      expect(reopened).toBe(drawer);
      await waitFor(() => expect(within(reopened).getByRole("region", { name: "Mercado Libre job 1" })).toHaveFocus());
    });

    it("shows the stack bar at the top of the drawer only for a job in a stack of 2 or more", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack, acme()]));
      serveDetails(stack, acme());
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      expect(within(drawer).getByRole("group", { name: "1 of 3 jobs at Mercado Libre" })).toBeInTheDocument();
      // A fixed row under the header, above the details that scroll.
      expect(drawer.children[1]).toContainElement(drawerBar(drawer));
      const bar = drawerBar(drawer);
      const details = within(drawer).getByRole("region", { name: "Mercado Libre job 1" });
      expect(within(drawer).getByRole("heading", { name: "Mercado Libre job 1" }).compareDocumentPosition(bar) &
        Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(bar.compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(details).not.toContainElement(bar);

      fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);
      const single = await openFromCard("Acme job 1");
      expect(within(single).queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument();
    });

    it("› and ‹ open the neighbour in place of the history entry, mark it seen and move the card's shown job", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      expect(mockRouter.push).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(api.markSeen).toHaveBeenCalledWith(stack.jobs[0].postingId));
      const next = drawerNext(drawer);
      next.focus();
      fireEvent.click(next);

      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();
      expect(mockRouter.replace).toHaveBeenLastCalledWith(`${PATH}?job=${stack.jobs[1].postingId}`, { scroll: false });
      expect(mockRouter.push).toHaveBeenCalledTimes(1);
      expect(drawerBar(shownDrawer())).toHaveAccessibleName("2 of 3 jobs at Mercado Libre");
      // The bar stays mounted from job to job: focus stays on the arrow pressed.
      expect(drawerNext(shownDrawer())).toBe(next);
      expect(next).toHaveFocus();
      await waitFor(() => expect(api.markSeen).toHaveBeenCalledWith(stack.jobs[1].postingId));

      // ‹ back to job 1, in place of the entry too; then › again.
      fireEvent.click(drawerPrevious(shownDrawer()));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 1" })).toBeInTheDocument();
      expect(mockRouter.replace).toHaveBeenLastCalledWith(`${PATH}?job=${stack.jobs[0].postingId}`, { scroll: false });
      expect(barOf("Mercado Libre")).toHaveAccessibleName("1 of 3 jobs at Mercado Libre");
      fireEvent.click(drawerNext(shownDrawer()));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();
      expect(mockRouter.replace).toHaveBeenCalledTimes(3);
      expect(mockRouter.push).toHaveBeenCalledTimes(1);

      // Back closes the drawer; the card shows the job the user ended on.
      fireEvent.click(within(shownDrawer()).getByRole("button", { name: "Close job details" }));
      expect(mockRouter.back).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);
      expect(barOf("Mercado Libre")).toHaveAccessibleName("2 of 3 jobs at Mercado Libre");
      expect(screen.getByRole("article", { name: "Mercado Libre job 2" })).toBeInTheDocument();
    });

    it("stops at the ends with focus on the other arrow, moves with the keys and says the job it moved to", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      expect(drawerPrevious(drawer)).toBeDisabled();
      const region = drawerBar(drawer).querySelector("[aria-live='polite']") as HTMLElement;
      expect(region).toHaveTextContent(/^$/);

      drawerNext(drawer).focus();
      fireEvent.keyDown(drawerBar(drawer), { key: "ArrowRight" });
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();
      await waitFor(() => expect(region).toHaveTextContent("Job 2 of 3: Mercado Libre job 2"));
      // With a modifier the keys are the browser's.
      expect(fireEvent.keyDown(drawerBar(shownDrawer()), { key: "ArrowRight", altKey: true })).toBe(true);
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();

      fireEvent.keyDown(drawerBar(shownDrawer()), { key: "ArrowRight" });
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 3" })).toBeInTheDocument();
      await waitFor(() => expect(drawerNext(shownDrawer())).toBeDisabled());
      expect(drawerPrevious(shownDrawer())).toHaveFocus();
      await waitFor(() => expect(region).toHaveTextContent("Job 3 of 3: Mercado Libre job 3"));

      fireEvent.keyDown(drawerBar(shownDrawer()), { key: "ArrowLeft" });
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();
    });

    it("keeps its bar, inert, while it slides out on close", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      const bar = drawerBar(drawer);
      expect(bar.closest("[inert]")).toBeNull();
      fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));

      // Still there (the content does not jump up), but nothing in it can move the drawer any more.
      expect(bar).toBeInTheDocument();
      expect(bar.closest("[inert]")).not.toBeNull();
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);
    });

    it("scrolls the details back to the top on each move", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      // The details scroll in the drawer's last area, under the bar.
      const area = drawer.lastElementChild as HTMLElement;
      expect(area).toBe(within(drawer).getByRole("region", { name: "Mercado Libre job 1" }));
      let top = 480;
      Object.defineProperty(area, "scrollTop", {
        configurable: true,
        get: () => top,
        set: (value: number) => {
          top = value;
        },
      });

      fireEvent.click(drawerNext(drawer));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();
      expect(top).toBe(0);
    });

    it("waits past the loaded jobs with the spinner, then shows the next job; a failure says so and › tries again", async () => {
      const stack = mercado(58);
      let fail = true;
      const batch = deferred<FeedResponse>();
      serveStacks(
        () => stackedPage([stack]),
        async (query) => {
          if (fail) throw apiError(500, "boom");
          await batch.promise;
          return stackBatch(stack.jobs, query.page ?? 1);
        }
      );
      serveDetails(stack);
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      for (let press = 0; press < 4; press += 1) fireEvent.click(drawerNext(shownDrawer()));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 5" })).toBeInTheDocument();
      // Job 4 asked for the next batch (through the card's shown job), and it failed.
      expect(await within(drawerBar(shownDrawer())).findByRole("alert")).toHaveTextContent(
        "Could not load more jobs from Mercado Libre."
      );
      expect(drawerNext(shownDrawer())).toBeEnabled();
      expect(drawerNext(shownDrawer())).not.toHaveAttribute("aria-busy");
      // Each job shown in the drawer is marked seen, and that refresh reads the failed batch again too.
      const failedCalls = batchCalls().length;

      fail = false;
      fireEvent.click(drawerNext(shownDrawer()));
      await waitFor(() => expect(batchCalls().length).toBeGreaterThan(failedCalls));
      await waitFor(() => expect(within(drawerNext(shownDrawer())).getByRole("progressbar")).toBeInTheDocument());
      expect(drawerNext(shownDrawer())).toHaveAttribute("aria-busy", "true");
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 5" })).toBe(drawer);

      await act(async () => batch.resolve(stackBatch(stack.jobs, 1)));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 6" })).toBeInTheDocument();
      expect(within(drawerBar(shownDrawer())).queryByRole("alert")).not.toBeInTheDocument();
      expect(drawerBar(shownDrawer())).toHaveAccessibleName("6 of 58 jobs at Mercado Libre");
    });

    /** Opens job 1 of a stack of 58 and presses › at job 5, the last loaded: it waits for a batch held open. */
    const waitAtJob5 = async () => {
      const stack = mercado(58);
      const batch = deferred<FeedResponse>();
      serveStacks(() => stackedPage([stack]), () => batch.promise);
      serveDetails(stack);
      renderView();

      await openFromCard("Mercado Libre job 1");
      for (let press = 0; press < 4; press += 1) fireEvent.click(drawerNext(shownDrawer()));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 5" })).toBeInTheDocument();
      fireEvent.click(drawerNext(shownDrawer()));
      expect(drawerNext(shownDrawer())).toHaveAttribute("aria-busy", "true");
      return { stack, batch };
    };

    it("drops a waiting › press once the drawer shows another job some other way", async () => {
      const { stack, batch } = await waitAtJob5();

      // Another job comes into the drawer from the URL (e.g. the history), not from the bar.
      act(() => {
        mockRouter.replace(`${PATH}?job=${stack.jobs[2].postingId}`);
      });
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 3" })).toBeInTheDocument();
      await act(async () => batch.resolve(stackBatch(stack.jobs, 1)));
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 3" })).toBeInTheDocument();
      expect(drawerBar(shownDrawer())).toHaveAccessibleName("3 of 58 jobs at Mercado Libre");
      expect(mockCurrentSearch()).toBe(`job=${stack.jobs[2].postingId}`);
    });

    it("drops a waiting › press when the drawer closes: the next jobs never open it again", async () => {
      const { stack, batch } = await waitAtJob5();
      const replaces = mockRouter.replace.mock.calls.length;

      fireEvent.click(within(shownDrawer()).getByRole("button", { name: "Close job details" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);
      await act(async () => batch.resolve(stackBatch(stack.jobs, 1)));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(mockRouter.push).toHaveBeenCalledTimes(1);
      expect(mockRouter.replace).toHaveBeenCalledTimes(replaces);
      expect(mockCurrentSearch()).toBe("");
    });

    it("follows quick presses while the router shows them late, and keeps a question opened meanwhile", async () => {
      const stack = mercado(4);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();
      await openFromCard("Mercado Libre job 1");

      // From here on the router commits each replace only when told (a navigation waiting for the server).
      const late: string[] = [];
      mockRouter.replace.mockImplementation((href: string) => {
        late.push(mockSearchOf(href));
      });
      const commitNext = () =>
        act(() => {
          mockHistory[mockHistory.length - 1] = late.shift() as string;
          mockNotify();
        });
      const shows = async (n: number) => {
        expect(await screen.findByRole("dialog", { name: `Mercado Libre job ${n}` })).toBeInTheDocument();
        expect(drawerBar(shownDrawer())).toHaveAccessibleName(`${n} of 4 jobs at Mercado Libre`);
      };

      fireEvent.click(drawerNext(shownDrawer()));
      await shows(2);
      // A second press before the URL shows the first builds on it, and ‹ comes back from there.
      fireEvent.click(drawerNext(shownDrawer()));
      await shows(3);
      fireEvent.click(drawerPrevious(shownDrawer()));
      await shows(2);
      expect(mockCurrentSearch()).toBe(`job=${stack.jobs[0].postingId}`);

      // Apply before the URL caught up: its question is about job 2 and stays.
      fireEvent.click(within(shownDrawer()).getByRole("button", { name: "Apply" }));
      expect(await within(shownDrawer()).findByRole("group", { name: "Did you apply?" })).toBeInTheDocument();
      expect(late).toEqual([2, 3, 2].map((n) => `job=${stack.jobs[n - 1].postingId}`));

      for (const _commit of [2, 3, 2]) {
        commitNext();
        await shows(2);
        expect(within(shownDrawer()).getByRole("group", { name: "Did you apply?" })).toBeInTheDocument();
      }
      expect(mockCurrentSearch()).toBe(`job=${stack.jobs[1].postingId}`);
    });

    it("disables the arrows while the drawer's Did you apply? question is open, and says why", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      expect(drawerNext(drawer)).toBeEnabled();
      fireEvent.click(within(drawer).getByRole("button", { name: "Apply" }));
      expect(await within(drawer).findByRole("group", { name: "Did you apply?" })).toBeInTheDocument();

      // Focusable, so a keyboard user can reach the reason; it does nothing.
      expect(drawerNext(drawer)).toHaveAttribute("aria-disabled", "true");
      expect(drawerNext(drawer)).toHaveAccessibleDescription('Answer "Did you apply?" first');
      // ‹ is at its end (job 1), disabled outright.
      expect(drawerPrevious(drawer)).toBeDisabled();
      fireEvent.keyDown(drawerBar(drawer), { key: "ArrowRight" });
      fireEvent.click(drawerNext(drawer));
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 1" })).toBeInTheDocument();
      expect(mockRouter.replace).not.toHaveBeenCalled();
      fireEvent.mouseOver(drawerNext(drawer).parentElement as HTMLElement);
      expect(await screen.findByRole("tooltip")).toHaveTextContent('Answer "Did you apply?" first');
    });

    it("never moves the drawer for a waiting › while a dialog is open over it", async () => {
      const stack = mercado(58);
      const batch = deferred<FeedResponse>();
      serveStacks(() => stackedPage([stack]), () => batch.promise);
      serveDetails(stack);
      renderView();

      await openFromCard("Mercado Libre job 1");
      for (let press = 0; press < 4; press += 1) fireEvent.click(drawerNext(shownDrawer()));
      const drawer = await screen.findByRole("dialog", { name: "Mercado Libre job 5" });
      fireEvent.click(drawerNext(drawer));
      expect(drawerNext(drawer)).toHaveAttribute("aria-busy", "true");

      fireEvent.click(within(drawer).getByRole("button", { name: "Replace description" }));
      const dialog = await screen.findByRole("dialog", { name: "Replace the description" });
      fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), {
        target: { value: "The description from the company's site." },
      });
      await act(async () => batch.resolve(stackBatch(stack.jobs, 1)));

      // The drawer under the dialog still shows job 5, and the dialog keeps what was typed.
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 5", hidden: true })).toBe(drawer);
      expect(mockRouter.replace).toHaveBeenLastCalledWith(`${PATH}?job=${stack.jobs[4].postingId}`, { scroll: false });
      expect(within(dialog).getByRole("textbox", { name: "Full description" })).toHaveValue(
        "The description from the company's site."
      );
    });

    it("with Hide viewed keeps every job of a stack that left the page once its best job was seen", async () => {
      const stack = mercado(8);
      let moved = false;
      // Job 1 seen, the company sorts by its job 2 now: on a later page.
      serveStacks(() => stackedPage(moved ? [acme()] : [stack, acme()]));
      serveDetails(stack, acme());
      const seenRequest = deferred<void>();
      api.markSeen.mockImplementation(async (postingId) => {
        await seenRequest.promise;
        moved = true;
        return { postingId, state: makeState({ seenAt: FOUND_AT }) };
      });
      renderView("hideViewed=1");

      const drawer = await openFromCard("Mercado Libre job 1");
      expect(drawerBar(drawer)).toHaveAccessibleName("1 of 8 jobs at Mercado Libre");
      await waitFor(() => expect(api.markSeen).toHaveBeenCalledWith(stack.jobs[0].postingId));
      await act(async () => seenRequest.resolve());
      await waitFor(() =>
        expect(screen.queryByRole("article", { name: /Mercado Libre/, hidden: true })).not.toBeInTheDocument()
      );

      // The bar keeps the jobs the page held, unseen ones too: they left the page, not the list.
      expect(drawerBar(shownDrawer())).toHaveAccessibleName("1 of 5 jobs at Mercado Libre");
      fireEvent.click(drawerNext(shownDrawer()));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();
      expect(drawerBar(shownDrawer())).toHaveAccessibleName("2 of 5 jobs at Mercado Libre");
    });

    it.each([
      ["with Hide viewed", "hideViewed=1"],
      ["without it", ""],
    ])("%s, Not interested then Undo in the drawer brings the job back into its bar", async (_mode, search) => {
      const stack = mercado(3);
      const seen = new Set<string>();
      const hidden = new Set<string>();
      const listed = () =>
        stack.jobs.filter((item) => (!search || !seen.has(item.postingId)) && !hidden.has(item.postingId));
      serveStacks(() => stackedPage([{ ...stack, jobs: listed() }]));
      serveDetails(stack);
      api.markSeen.mockImplementation(async (postingId) => {
        seen.add(postingId);
        return { postingId, state: makeState({ seenAt: FOUND_AT }) };
      });
      api.hidePosting.mockImplementation(async (postingId) => {
        hidden.add(postingId);
        return { postingId, state: hiddenState() };
      });
      api.unhidePosting.mockImplementation(async (postingId) => {
        hidden.delete(postingId);
        return { postingId, state: makeState({ seenAt: FOUND_AT }) };
      });
      renderView(search);

      const drawer = await openFromCard("Mercado Libre job 1");
      await waitFor(() => expect(api.markSeen).toHaveBeenCalledWith(stack.jobs[0].postingId));
      expect(drawerBar(drawer)).toHaveAccessibleName("1 of 3 jobs at Mercado Libre");
      fireEvent.click(within(drawer).getByRole("button", { name: "Not interested" }));
      await waitFor(() => expect(within(drawer).queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument());

      fireEvent.click(await screen.findByRole("button", { name: "Undo", hidden: true }));
      await waitFor(() => expect(api.unhidePosting).toHaveBeenCalledWith(stack.jobs[0].postingId));
      expect(await within(drawer).findByRole("group", { name: "1 of 3 jobs at Mercado Libre" })).toBeInTheDocument();
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 1" })).toBe(drawer);
    });

    it("with Hide viewed, a job applied to in the drawer leaves its bar like any other", async () => {
      const stack = mercado(3);
      const seen = new Set<string>();
      const applied = new Set<string>();
      const listed = () => stack.jobs.filter((item) => !seen.has(item.postingId) && !applied.has(item.postingId));
      serveStacks(() => stackedPage([{ ...stack, jobs: listed() }]));
      serveDetails(stack);
      api.markSeen.mockImplementation(async (postingId) => {
        seen.add(postingId);
        return { postingId, state: makeState({ seenAt: FOUND_AT }) };
      });
      mockCreateApplication.mockImplementation(async (request) => {
        applied.add(request.posting_id as string);
        return recordedApplication();
      });
      renderView("hideViewed=1");

      const drawer = await openFromCard("Mercado Libre job 1");
      // Seen, so out of the list, but still in the bar.
      expect(await screen.findByRole("article", { name: "Mercado Libre job 2", hidden: true })).toBeInTheDocument();
      expect(drawerBar(drawer)).toHaveAccessibleName("1 of 3 jobs at Mercado Libre");

      fireEvent.click(within(drawer).getByRole("button", { name: "Apply" }));
      const panel = await within(drawer).findByRole("group", { name: "Did you apply?" });
      fireEvent.click(await within(panel).findByRole("button", { name: "Yes, I applied" }));
      await waitFor(() =>
        expect(mockCreateApplication).toHaveBeenCalledWith(expect.objectContaining({ posting_id: stack.jobs[0].postingId }))
      );

      // Applied: All lists it no more either, so it leaves the bar.
      await waitFor(() => expect(within(drawer).queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument());
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 1" })).toBe(drawer);
    });

    it("with Hide viewed keeps the stack while open: jobs that left only because they were seen stay reachable", async () => {
      const stack = mercado(3);
      const seen = new Set<string>();
      const hidden = new Set<string>();
      // The server leaves out seen jobs (Hide viewed) and hidden ones.
      const listed = () => stack.jobs.filter((item) => !seen.has(item.postingId) && !hidden.has(item.postingId));
      serveStacks(() => stackedPage([{ ...stack, jobs: listed() }]));
      serveDetails(stack);
      api.markSeen.mockImplementation(async (postingId) => {
        seen.add(postingId);
        return { postingId, state: makeState({ seenAt: FOUND_AT }) };
      });
      api.hidePosting.mockImplementation(async (postingId) => {
        hidden.add(postingId);
        return { postingId, state: hiddenState() };
      });
      renderView("hideViewed=1");

      const drawer = await openFromCard("Mercado Libre job 1");
      // Shown, so seen: the list read again leaves job 1 out (its card shows job 2 now), the drawer's bar stays.
      expect(await screen.findByRole("article", { name: "Mercado Libre job 2", hidden: true })).toBeInTheDocument();
      expect(drawerBar(drawer)).toHaveAccessibleName("1 of 3 jobs at Mercado Libre");

      fireEvent.click(drawerNext(drawer));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 2" })).toBeInTheDocument();
      // Job 2 seen too: the list keeps only job 3.
      expect(await screen.findByRole("article", { name: "Mercado Libre job 3", hidden: true })).toBeInTheDocument();
      expect(drawerBar(shownDrawer())).toHaveAccessibleName("2 of 3 jobs at Mercado Libre");
      fireEvent.click(drawerPrevious(shownDrawer()));
      expect(await screen.findByRole("dialog", { name: "Mercado Libre job 1" })).toBeInTheDocument();
      expect(drawerBar(shownDrawer())).toHaveAccessibleName("1 of 3 jobs at Mercado Libre");

      // Hidden is another reason to leave: the bar goes, the drawer keeps the job.
      fireEvent.click(within(shownDrawer()).getByRole("button", { name: "Not interested" }));
      await waitFor(() =>
        expect(within(shownDrawer()).queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument()
      );
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 1" })).toBeInTheDocument();
    });

    it("drops the bar when the drawer's job leaves its stack, and keeps showing the job", async () => {
      const stack = mercado(3);
      serveStacks(() => stackedPage([stack]));
      serveDetails(stack);
      // The hide stays on its way: no revalidation comes meanwhile.
      api.hidePosting.mockReturnValue(new Promise(() => undefined));
      renderView();

      const drawer = await openFromCard("Mercado Libre job 1");
      await within(drawer).findByRole("button", { name: "Not interested" });
      fireEvent.click(within(drawer).getByRole("button", { name: "Not interested" }));

      await waitFor(() => expect(within(drawer).queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument());
      expect(screen.getByRole("dialog", { name: "Mercado Libre job 1" })).toBe(drawer);
    });

    it("shows no bar in a flat view (Saved)", async () => {
      const saved = companyJobs(1, "Mercado Libre", 1, 3).map((item) => ({
        ...item,
        state: makeState({ savedAt: FOUND_AT }),
      }));
      api.getFeed.mockImplementation(async (query) => (query?.view === "saved" ? makeFeed(saved) : makeFeed([])));
      api.getPosting.mockResolvedValue(saved[0]);
      renderView("view=saved");

      const drawer = await openFromCard("Mercado Libre job 1");
      expect(within(drawer).queryByRole("group", { name: /jobs at/ })).not.toBeInTheDocument();
      // Without a bar too, the details that scroll take the focus.
      await waitFor(() => expect(within(drawer).getByRole("region", { name: "Mercado Libre job 1" })).toHaveFocus());
    });
  });
});
