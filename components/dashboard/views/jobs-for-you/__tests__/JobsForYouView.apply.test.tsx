// Shared mocks, fixtures and helpers: see JobsForYouView.harness.tsx. Import it first.
import {
  PATH,
  mockRouter,
  mockShowSnackbar,
  api,
  mockCreateApplication,
  mockDeleteApplication,
  mockFetcherCvs,
  POSTING_A,
  POSTING_B,
  FOUND_AT,
  makeState,
  recordedApplication,
  makeMatch,
  makeItem,
  makeFeed,
  apiError,
  factDetail,
  renderView,
  itemA,
  itemB,
  serveAppliedLeavingAll,
  openSpy,
} from "./JobsForYouView.harness";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { FeedResponse } from "@/types/jobs.types";

describe("JobsForYouView: Apply and seen cards", () => {
  const panelOf = (container: HTMLElement) => within(container).queryByRole("group", { name: "Did you apply?" });

  /**
   * A CV linked to Engineer 1's URL (preselected), the application the
   * posting had already (so the panel marks the job itself), and a mark
   * that fails once.
   */
  const failMarkAfterRecording = () => {
    mockFetcherCvs.mockResolvedValue([
      { id: "cv-1", auth0_user_id: "user-1", cv_name: "Main CV", job_post_url: "https://example.com/jobs/1", created_at: new Date("2026-01-01"), updated_at: new Date("2026-01-01") },
    ] as never);
    mockCreateApplication.mockResolvedValue(recordedApplication("cv-1", false));
    api.markApplied
      .mockRejectedValueOnce(apiError(500, { statusCode: 500, message: "boom" }))
      .mockResolvedValue({ postingId: POSTING_A, state: makeState({ appliedAt: FOUND_AT }) });
  };

  /** Applies from the panel with the preselected CV and waits for the failed mark. */
  const recordThenFailMark = async (panel: HTMLElement) => {
    await waitFor(() => expect(within(panel).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("Main CV"));
    fireEvent.click(within(panel).getByRole("button", { name: "Yes, I applied" }));
    expect(await within(panel).findByRole("alert")).toHaveTextContent("Could not mark this job as applied. Please try again.");
    // Shown in the open panel only, not in a snackbar too.
    expect(mockShowSnackbar).not.toHaveBeenCalled();
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
  };

  it("closes a card's panel when the card leaves the screen; back there, nothing takes focus and a retry records no second application", async () => {
    failMarkAfterRecording();
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    await recordThenFailMark(panelOf(card) as HTMLElement);

    const searchesTab = screen.getByRole("tab", { name: /^Saved searches/ });
    searchesTab.focus();
    fireEvent.click(searchesTab);
    await waitFor(() => expect(searchesTab).toHaveAttribute("aria-selected", "true"));
    expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument();
    const jobsTab = screen.getByRole("tab", { name: "Jobs" });
    jobsTab.focus();
    fireEvent.click(jobsTab);
    const back = await screen.findByRole("article", { name: "Engineer 1" });
    await act(async () => undefined);
    expect(panelOf(back)).not.toBeInTheDocument();
    expect(jobsTab).toHaveFocus();

    fireEvent.click(within(back).getByRole("button", { name: "Apply" }));
    const again = panelOf(back) as HTMLElement;
    expect(again).toHaveFocus();
    expect(within(again).getByText("The application is tracked in Applications. Retry to mark this job as applied.")).toBeInTheDocument();
    fireEvent.click(within(again).getByRole("button", { name: "Yes, I applied" }));
    // Marked applied, it leaves All: the toast says it.
    expect(await screen.findByText('Marked "Engineer 1" as applied')).toBeInTheDocument();
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
    expect(api.markApplied).toHaveBeenCalledTimes(2);
  });

  it("says Marked as applied in a toast with Undo, not a snackbar, when the applied card leaves All", async () => {
    serveAppliedLeavingAll();
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    const panel = panelOf(card) as HTMLElement;
    fireEvent.click(await within(panel).findByRole("button", { name: "Yes, I applied" }));

    await waitFor(() => expect(screen.queryByRole("article", { name: "Engineer 1" })).not.toBeInTheDocument());
    const toast = (await screen.findByText('Marked "Engineer 1" as applied')).closest(
      "[role='alert'], [role='status']"
    ) as HTMLElement;
    expect(within(toast).getByRole("button", { name: "Undo" })).toBeInTheDocument();
    expect(screen.getAllByText('Marked "Engineer 1" as applied')).toHaveLength(1);
    expect(mockShowSnackbar).not.toHaveBeenCalled();
    expect(api.markApplied).not.toHaveBeenCalled();
  });

  it("records no second application when a job seen in Applied and marked not applied is answered again", async () => {
    serveAppliedLeavingAll();
    mockFetcherCvs.mockResolvedValue([
      { id: "cv-1", auth0_user_id: "user-1", cv_name: "Main CV", job_post_url: "https://example.com/jobs/1", created_at: new Date("2026-01-01"), updated_at: new Date("2026-01-01") },
    ] as never);
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    const panel = panelOf(card) as HTMLElement;
    await waitFor(() => expect(within(panel).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("Main CV"));
    fireEvent.click(within(panel).getByRole("button", { name: "Yes, I applied" }));
    expect(await screen.findByText('Marked "Engineer 1" as applied')).toBeInTheDocument();
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);

    // The Applied tab lists it as applied, then it is marked not applied there.
    fireEvent.click(screen.getByRole("tab", { name: /^Applied/ }));
    const applied = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(applied).getByRole("button", { name: "Mark as not applied" }));
    await waitFor(() => expect(api.unmarkApplied).toHaveBeenCalledWith(POSTING_A));

    fireEvent.click(screen.getByRole("tab", { name: /^All/ }));
    const back = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(back).getByRole("button", { name: "Mark as applied" }));
    const again = panelOf(back) as HTMLElement;
    expect(within(again).getByText("The application is tracked in Applications. Retry to mark this job as applied.")).toBeInTheDocument();
    fireEvent.click(within(again).getByRole("button", { name: "Yes, I applied" }));
    // Only the second answer marks the job: the first one's new application did.
    await waitFor(() => expect(api.markApplied).toHaveBeenCalledTimes(1));
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
  });

  it("deletes the application the answer made when Undo is pressed on Marked as applied, and records a new one next time", async () => {
    serveAppliedLeavingAll();
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    fireEvent.click(await within(panelOf(card) as HTMLElement).findByRole("button", { name: "Yes, I applied" }));
    const toast = (await screen.findByText('Marked "Engineer 1" as applied')).closest("[role='alert'], [role='status']") as HTMLElement;
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);

    fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));

    await waitFor(() => expect(mockDeleteApplication).toHaveBeenCalledWith("app-1"));
    await waitFor(() => expect(api.unmarkApplied).toHaveBeenCalledWith(POSTING_A));
    const back = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(back).getByRole("button", { name: "Mark as applied" }));
    const again = panelOf(back) as HTMLElement;
    expect(within(again).queryByText(/already tracked|is tracked in Applications/)).not.toBeInTheDocument();
    fireEvent.click(within(again).getByRole("button", { name: "Yes, I applied" }));
    await waitFor(() => expect(mockCreateApplication).toHaveBeenCalledTimes(2));
  });

  it("keeps the job applied and says why when the application cannot be deleted on Undo", async () => {
    serveAppliedLeavingAll();
    mockDeleteApplication.mockRejectedValue(apiError(500, { statusCode: 500, message: "boom" }));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    fireEvent.click(await within(panelOf(card) as HTMLElement).findByRole("button", { name: "Yes, I applied" }));
    const toast = (await screen.findByText('Marked "Engineer 1" as applied')).closest("[role='alert'], [role='status']") as HTMLElement;

    fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith(expect.stringContaining("Could not undo"), "error"));
    expect(api.unmarkApplied).not.toHaveBeenCalled();
  });

  it("only unmarks, deleting nothing, when Undo follows an answer for an application the job already had", async () => {
    serveAppliedLeavingAll();
    mockCreateApplication.mockResolvedValue(recordedApplication(null, false));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    fireEvent.click(await within(panelOf(card) as HTMLElement).findByRole("button", { name: "Yes, I applied" }));
    const toast = (await screen.findByText('Marked "Engineer 1" as applied')).closest("[role='alert'], [role='status']") as HTMLElement;

    fireEvent.click(within(toast).getByRole("button", { name: "Undo" }));

    await waitFor(() => expect(api.unmarkApplied).toHaveBeenCalledWith(POSTING_A));
    expect(mockDeleteApplication).not.toHaveBeenCalled();
  });

  it("moves focus to the Mark as applied of the job that takes the applied card's place in its stack", async () => {
    const stack = (count: number) =>
      Array.from({ length: count }, (_, at) =>
        makeItem(`9a0b1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2${at}`, at + 1, { job: { company: "Acme" } })
      );
    const jobs = stack(2);
    const applied = new Set<string>();
    api.getFeed.mockImplementation(async () => {
      const left = jobs.filter((item) => !applied.has(item.postingId));
      return makeFeed(left, {
        stacks: [{ key: "acme", company: "Acme", total: left.length, postingIds: left.map((item) => item.postingId) }],
        stackTotal: 1,
      });
    });
    mockCreateApplication.mockImplementation(async (request) => {
      applied.add(request.posting_id as string);
      return recordedApplication();
    });
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Mark as applied" }));
    fireEvent.click(await within(panelOf(card) as HTMLElement).findByRole("button", { name: "Yes, I applied" }));

    const next = await screen.findByRole("article", { name: "Engineer 2" });
    await waitFor(() => expect(within(next).getByRole("button", { name: "Mark as applied" })).toHaveFocus());
    expect(await screen.findByText('Marked "Engineer 1" as applied')).toBeInTheDocument();
  });

  it("shows a job as applied on its card at once, before the list answers again (Saved, where it stays)", async () => {
    let listPending = false;
    const saved = { state: { savedAt: FOUND_AT } };
    api.getFeed.mockImplementation(() =>
      listPending
        ? new Promise<FeedResponse>(() => undefined)
        : Promise.resolve(makeFeed([makeItem(POSTING_A, 1, saved), makeItem(POSTING_B, 2, saved)]))
    );
    renderView("view=saved");

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(within(card).queryByText("Applied")).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    const panel = panelOf(card) as HTMLElement;
    const yes = await within(panel).findByRole("button", { name: "Yes, I applied" });
    listPending = true;
    fireEvent.click(yes);

    expect(await within(card).findByText("Marked as applied")).toBeInTheDocument();
    expect(within(card).getByText("Applied")).toBeInTheDocument();
  });

  /** Starts "Yes, I applied" on Engineer 1's card with a new application that waits, then opens the job's drawer (URL). */
  const startOnCardThenOpenDrawer = async () => {
    failMarkAfterRecording();
    api.markApplied.mockReset();
    api.markApplied.mockResolvedValue({ postingId: POSTING_A, state: makeState({ appliedAt: FOUND_AT }) });
    let finishRecording: () => void = () => undefined;
    mockCreateApplication.mockReturnValue(
      new Promise((resolve) => (finishRecording = () => resolve(recordedApplication("cv-1"))))
    );
    api.getPosting.mockResolvedValue(itemA());
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    const panel = panelOf(card) as HTMLElement;
    await waitFor(() => expect(within(panel).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("Main CV"));
    fireEvent.click(within(panel).getByRole("button", { name: "Yes, I applied" }));
    await waitFor(() => expect(mockCreateApplication).toHaveBeenCalledTimes(1));

    act(() => mockRouter.push(`${PATH}?job=${POSTING_A}`));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Apply" }));
    return { drawer, inline: panelOf(drawer) as HTMLElement, finishRecording };
  };

  it("keeps the drawer's panel busy while the card's answer runs, then shows its result, recording once", async () => {
    const { drawer, inline, finishRecording } = await startOnCardThenOpenDrawer();
    expect(within(inline).getByRole("button", { name: "Yes, I applied" })).toBeDisabled();
    expect(within(inline).getByRole("combobox", { name: "Sent with" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(within(inline).getByRole("button", { name: "Yes, I applied" }));

    await act(async () => finishRecording());
    expect(await within(drawer).findByText("Marked as applied")).toBeInTheDocument();
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
    expect(api.markApplied).not.toHaveBeenCalled();
  });

  it("adds no Marked as applied snackbar when the job's panel at the other placement confirms it", async () => {
    const { drawer, finishRecording } = await startOnCardThenOpenDrawer();
    await act(async () => finishRecording());
    expect(await within(drawer).findByText("Marked as applied")).toBeInTheDocument();
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it("writes only appliedAt from the answer, keeping a save made while the panel was open (Hidden, where it stays)", async () => {
    let listPending = false;
    const hidden = { state: { hiddenAt: FOUND_AT } };
    api.getFeed.mockImplementation(() =>
      listPending
        ? new Promise<FeedResponse>(() => undefined)
        : Promise.resolve(makeFeed([makeItem(POSTING_A, 1, hidden), makeItem(POSTING_B, 2, hidden)]))
    );
    api.savePosting.mockReturnValue(new Promise(() => undefined));
    // The posting had its application, so the panel marks the job; the answer carries the state from before the save.
    mockCreateApplication.mockResolvedValue(recordedApplication(null, false));
    api.markApplied.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hiddenAt: FOUND_AT, appliedAt: FOUND_AT }) });
    renderView("view=hidden");

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    listPending = true;
    fireEvent.click(within(card).getByRole("button", { name: "Save job" }));
    expect(await within(card).findByText("Saved")).toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    fireEvent.click(await within(panelOf(card) as HTMLElement).findByRole("button", { name: "Yes, I applied" }));

    expect(await within(card).findByText("Applied")).toBeInTheDocument();
    expect(within(card).getByText("Saved")).toBeInTheDocument();
  });

  it("never asks again, nor records twice, for a job answered while the list and the drawer still say otherwise", async () => {
    // Every list and detail answer stays the one from before the job was marked applied (in Saved, where it stays).
    failMarkAfterRecording();
    api.markApplied.mockReset();
    api.markApplied.mockResolvedValue({ postingId: POSTING_A, state: makeState({ savedAt: FOUND_AT, appliedAt: FOUND_AT }) });
    const saved = makeItem(POSTING_A, 1, { state: { savedAt: FOUND_AT } });
    api.getFeed.mockResolvedValue(makeFeed([saved, makeItem(POSTING_B, 2, { state: { savedAt: FOUND_AT } })]));
    api.getPosting.mockResolvedValue(saved);
    renderView("view=saved");

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    const panel = panelOf(card) as HTMLElement;
    await waitFor(() => expect(within(panel).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("Main CV"));
    fireEvent.click(within(panel).getByRole("button", { name: "Yes, I applied" }));
    expect(await within(card).findByText("Marked as applied")).toBeInTheDocument();
    await waitFor(() => expect(panelOf(card)).not.toBeInTheDocument(), { timeout: 4000 });
    // The list answered again with the old state.
    await waitFor(() => expect(within(card).queryByText("Applied")).not.toBeInTheDocument());

    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    const again = panelOf(card) as HTMLElement;
    expect(within(again).getByText("Marked as applied")).toBeInTheDocument();
    expect(within(again).queryByRole("button", { name: "Yes, I applied" })).not.toBeInTheDocument();
    await waitFor(() => expect(panelOf(card)).not.toBeInTheDocument(), { timeout: 4000 });

    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Apply" }));
    const inline = panelOf(drawer) as HTMLElement;
    expect(within(inline).getByText("Marked as applied")).toBeInTheDocument();
    expect(within(inline).queryByRole("combobox", { name: "Sent with" })).not.toBeInTheDocument();

    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
    expect(api.markApplied).toHaveBeenCalledTimes(1);
  });

  it("adds no snackbar when the drawer closes over its own Marked as applied", async () => {
    api.getPosting.mockResolvedValue(itemA());
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Apply" }));
    fireEvent.click(await within(panelOf(drawer) as HTMLElement).findByRole("button", { name: "Yes, I applied" }));
    expect(await within(drawer).findByText("Marked as applied")).toBeInTheDocument();

    fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(mockShowSnackbar).not.toHaveBeenCalled();
  });

  it("says why Yes, I applied failed when the drawer closed while it ran", async () => {
    // The posting had its application, so the panel marks the job.
    mockCreateApplication.mockResolvedValue(recordedApplication(null, false));
    let failMark: (error: unknown) => void = () => undefined;
    api.markApplied.mockReturnValue(new Promise((_resolve, reject) => (failMark = reject)));
    api.getPosting.mockResolvedValue(itemA());
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Apply" }));
    const inline = panelOf(drawer) as HTMLElement;
    fireEvent.click(await within(inline).findByRole("button", { name: "Yes, I applied" }));
    await waitFor(() => expect(api.markApplied).toHaveBeenCalledTimes(1));

    fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await act(async () => failMark(apiError(500, { statusCode: 500, message: "boom" })));

    expect(mockShowSnackbar).toHaveBeenCalledWith("Could not mark this job as applied. Please try again.", "error");
    expect(mockShowSnackbar).not.toHaveBeenCalledWith("boom", expect.anything());
  });

  it("keeps a recorded application through Not yet, and the drawer's panel for the same job knows it", async () => {
    failMarkAfterRecording();
    api.getPosting.mockResolvedValue(itemA());
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));
    const panel = panelOf(card) as HTMLElement;
    await recordThenFailMark(panel);
    await waitFor(() => expect(within(panel).getByRole("button", { name: "Not yet" })).toBeEnabled());
    fireEvent.click(within(panel).getByRole("button", { name: "Not yet" }));
    expect(panelOf(card)).not.toBeInTheDocument();

    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Apply" }));
    const inline = panelOf(drawer) as HTMLElement;
    expect(within(inline).getByText("The application is tracked in Applications. Retry to mark this job as applied.")).toBeInTheDocument();
    expect(within(inline).getByRole("combobox", { name: "Sent with" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(within(inline).getByRole("button", { name: "Yes, I applied" }));

    expect(await within(drawer).findByText("Marked as applied")).toBeInTheDocument();
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
    expect(api.markApplied).toHaveBeenCalledTimes(2);
  });

  it("shows Did you apply? over each card that applied, several at once, never as a dialog", async () => {
    renderView();

    const cardA = await screen.findByRole("article", { name: "Engineer 1" });
    const cardB = screen.getByRole("article", { name: "Engineer 2" });
    fireEvent.click(within(cardA).getByRole("button", { name: "Apply" }));
    fireEvent.click(within(cardB).getByRole("button", { name: "Apply" }));

    expect(openSpy).toHaveBeenCalledTimes(2);
    expect(panelOf(cardA)).toBeInTheDocument();
    expect(panelOf(cardB)).toBeInTheDocument();
    expect(within(panelOf(cardB) as HTMLElement).getByText("Engineer 2")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    // The card under the panel is out of reach until the panel closes.
    expect(within(cardA).getByRole("button", { name: "Engineer 1" }).closest("[inert]")).not.toBeNull();
    expect(api.markApplied).not.toHaveBeenCalled();
  });

  it("closes the panel with Escape or Not yet and gives focus back to Apply", async () => {
    renderView();

    const cardA = await screen.findByRole("article", { name: "Engineer 1" });
    const applyA = within(cardA).getByRole("button", { name: "Apply" });
    fireEvent.click(applyA);
    const panelA = panelOf(cardA) as HTMLElement;
    expect(panelA).toHaveFocus();
    fireEvent.keyDown(panelA, { key: "Escape" });
    expect(panelOf(cardA)).not.toBeInTheDocument();
    expect(applyA).toHaveFocus();

    const cardB = screen.getByRole("article", { name: "Engineer 2" });
    const applyB = within(cardB).getByRole("button", { name: "Apply" });
    fireEvent.click(applyB);
    fireEvent.click(within(panelOf(cardB) as HTMLElement).getByRole("button", { name: "Not yet" }));
    expect(panelOf(cardB)).not.toBeInTheDocument();
    expect(applyB).toHaveFocus();
    expect(api.markApplied).not.toHaveBeenCalled();
  });

  it("only opens the posting of a job already applied to", async () => {
    api.getFeed.mockResolvedValue(makeFeed([makeItem(POSTING_A, 1, { state: { appliedAt: FOUND_AT } }), itemB()]));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(within(card).getByText("Applied")).toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Apply" }));

    expect(openSpy).toHaveBeenCalledWith("https://example.com/jobs/1", "_blank", "noopener,noreferrer");
    expect(panelOf(card)).not.toBeInTheDocument();
  });

  it("lays the drawer out as a job page: header, actions, chips, How you match, facts, description, credit", async () => {
    const scored = makeItem(POSTING_A, 1, {
      job: { company: "Acme Robotics", location: "Berlin, DE", isRemote: true, minYearsExperience: 3, description: "Intro.\n\nTasks:\n- Build" },
      state: { savedAt: FOUND_AT },
      match: {
        ...makeMatch(82),
        experience: {
          verdict: "meets",
          note: "Four years against the three asked.",
          candidateYears: 4,
          candidateLevel: "mid",
          requiredYears: 3,
          requiredLevel: "mid",
        },
        role: { verdict: "match", note: "Frontend is the main work.", category: "frontend" },
      },
      scoreOutdated: true,
      outdatedReason: "description",
      isStale: true,
    });
    api.getPosting.mockResolvedValue(scored);
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(within(drawer).getByRole("heading", { level: 2, name: "Engineer 1" })).toBeInTheDocument();
    expect(within(drawer).getByText("A")).toHaveAttribute("aria-hidden", "true");
    expect(within(drawer).getByText("Acme Robotics")).toBeInTheDocument();
    expect(factDetail(drawer, "Location").textContent).toBe("Berlin, DE (Remote)");
    expect(within(drawer).getByText("82% Strong match")).toBeInTheDocument();
    for (const chip of ["Remote", "3+ yrs", "May be closed", "Saved"]) expect(within(drawer).getByText(chip)).toBeInTheDocument();
    expect(within(drawer).queryByText("New")).not.toBeInTheDocument();

    const buttons = within(drawer).getAllByRole("button").map((button) => button.textContent);
    expect(buttons.indexOf("Apply")).toBeLessThan(buttons.indexOf("Tailor CV"));
    expect(within(drawer).getByRole("button", { name: "Re-score this job" })).toBeInTheDocument();

    const match = within(drawer).getByRole("region", { name: "How you match" });
    expect(within(match).getByText("82%")).toBeInTheDocument();
    expect(within(match).getByText("Strong match")).toBeInTheDocument();
    expect(within(match).getByText("Score may be outdated")).toBeInTheDocument();
    expect(within(match).getByText("Strong on React, but the role asks for Go.")).toBeInTheDocument();
    // The judge's checklist: each requirement met or missing with its evidence, then the experience and the role.
    const mustHave = within(match).getByRole("list", { name: "Must-have" });
    expect(within(mustHave).getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "Met: ReactListed in the Skills section",
      "Missing: GoNot found in your profile",
    ]);
    expect(within(match).getByText("Meets the experience asked. Four years against the three asked.")).toBeInTheDocument();
    expect(within(match).getByText("You: 4 years, mid. Asks: 3+ years, mid.")).toBeInTheDocument();
    expect(within(match).getByText("Frontend: your main kind of work. Frontend is the main work.")).toBeInTheDocument();
    expect(within(match).queryByRole("table")).not.toBeInTheDocument();
    expect(within(match).queryByRole("button", { name: /score breakdown/ })).not.toBeInTheDocument();

    expect(factDetail(drawer, "Experience").textContent).toBe("3+ years experience");
    const description = within(drawer).getByRole("region", { name: "Job description" });
    expect(within(description).getByRole("heading", { level: 4, name: "Tasks" })).toBeInTheDocument();
    expect(within(within(description).getByRole("list")).getByText("Build")).toBeInTheDocument();
    expect(within(drawer).getByRole("link", { name: /View original posting/ })).toBeInTheDocument();
  });

  it("shows the title, the company and Close in the header, the actions in a row and the match badge in the chips row", async () => {
    api.getPosting.mockResolvedValue(
      makeItem(POSTING_A, 1, { job: { company: "Acme Robotics", isRemote: true }, match: makeMatch(82), state: { savedAt: FOUND_AT } })
    );
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const title = within(drawer).getByRole("heading", { level: 2, name: "Engineer 1" });
    const header = title.parentElement?.parentElement as HTMLElement;
    expect(within(header).getByText("Acme Robotics")).toBeInTheDocument();
    expect(within(header).getByRole("button", { name: "Close job details" })).toBeInTheDocument();

    // The actions are a fixed row between the header and the scrolling body.
    const body = within(drawer).getByRole("region", { name: "Engineer 1" });
    const apply = within(drawer).getByRole("button", { name: "Apply" });
    expect(body).not.toContainElement(apply);
    expect(header.compareDocumentPosition(apply) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // The chips row is the body's first row: the match badge, then the fact and state chips.
    const chipsRow = within(drawer).getByText("82% Strong match").closest(".MuiChip-root")?.parentElement as HTMLElement;
    expect(body.firstElementChild).toBe(chipsRow);
    expect(within(chipsRow).getByText("Remote")).toBeInTheDocument();
    expect(within(chipsRow).getByText("Saved")).toBeInTheDocument();
  });

  it("shows the panel inline in the drawer, where Escape closes the panel and not the drawer", async () => {
    api.getPosting.mockResolvedValue(itemA());
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const apply = within(drawer).getByRole("button", { name: "Apply" });
    expect(apply).toHaveClass("MuiButton-contained");
    fireEvent.click(apply);

    const panel = panelOf(drawer) as HTMLElement;
    expect(panel).toHaveFocus();
    // Above the match section, under the action bar.
    const match = within(drawer).getByRole("region", { name: "How you match" });
    expect(panel.compareDocumentPosition(match) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const card = screen.getByRole("article", { name: "Engineer 1", hidden: true });
    expect(within(card).queryByRole("group", { name: "Did you apply?", hidden: true })).not.toBeInTheDocument();

    fireEvent.keyDown(panel, { key: "Escape" });
    expect(panelOf(drawer)).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Engineer 1" })).toBeInTheDocument();
    expect(mockRouter.back).not.toHaveBeenCalled();
    expect(apply).toHaveFocus();
  });

  it("dims a card as seen as soon as its drawer opens, and keeps it so when focus returns to its title", async () => {
    const SEEN_AT = "2026-10-08T10:00:00.000Z";
    // The server says seen once the request is through.
    let serverSeen = false;
    api.getFeed.mockImplementation(async () =>
      makeFeed([makeItem(POSTING_A, 1, { state: { seenAt: serverSeen ? SEEN_AT : null } }), itemB()])
    );
    let finishSeen: () => void = () => undefined;
    api.markSeen.mockReturnValue(
      new Promise((resolve) => {
        finishSeen = () => {
          serverSeen = true;
          resolve({ postingId: POSTING_A, state: makeState({ seenAt: SEEN_AT }) });
        };
      })
    );
    api.getPosting.mockResolvedValue(itemA());
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(card).not.toHaveAttribute("data-seen");
    const title = within(card).getByRole("button", { name: "Engineer 1" });
    title.focus();
    fireEvent.click(title);
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });

    // Optimistic: seen before the request answers.
    await waitFor(() => expect(api.markSeen).toHaveBeenCalledWith(POSTING_A));
    expect(screen.getByRole("article", { name: "Engineer 1", hidden: true })).toHaveAttribute("data-seen", "true");
    await act(async () => finishSeen());

    fireEvent.click(within(drawer).getByRole("button", { name: "Close job details" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const seenCard = screen.getByRole("article", { name: "Engineer 1" });
    expect(seenCard).toHaveAttribute("data-seen", "true");
    expect(seenCard).toHaveTextContent("Viewed");
    await waitFor(() => expect(within(seenCard).getByRole("button", { name: "Engineer 1" })).toHaveFocus());
  });
});
