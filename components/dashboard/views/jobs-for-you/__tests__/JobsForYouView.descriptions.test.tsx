// Shared mocks, fixtures and helpers: see JobsForYouView.harness.tsx. Import it first.
import {
  AFTER_DIALOG,
  api,
  POSTING_A,
  POSTING_B,
  makeState,
  makeMatch,
  makeItem,
  makeFeed,
  makeMatchRun,
  paidEstimate,
  ids,
  apiError,
  renderView,
  itemB,
} from "./JobsForYouView.harness";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import type { FeedItem, JobState } from "@/types/jobs.types";

describe("JobsForYouView: full descriptions", () => {
  const FULL_TEXT = "We are looking for a frontend engineer to build our product. ".repeat(5).trim();
  const EXCERPT = "We are looking for a frontend engineer...";

  const shortItem = (state: Partial<JobState> = {}) =>
    makeItem(POSTING_A, 1, {
      job: { description: EXCERPT, descriptionComplete: false },
      state,
      scorable: state.hasCustomDescription === true,
    });
  const withCustom = (item: FeedItem, customDescription: string | null): FeedItem => ({ ...item, customDescription });

  it("adds the full description of a short job from the drawer and shows it with Edit and Remove", async () => {
    api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
    api.getPosting
      .mockResolvedValueOnce(withCustom(shortItem(), null))
      .mockResolvedValue(withCustom(shortItem({ hasCustomDescription: true }), FULL_TEXT));
    api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(await within(drawer).findByText("Short description: open the posting for full details")).toBeInTheDocument();
    expect(within(drawer).queryByRole("button", { name: "Replace description" })).not.toBeInTheDocument();
    const feedCalls = api.getFeed.mock.calls.length;
    fireEvent.click(within(drawer).getByRole("button", { name: "Add the full description" }));

    const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
    expect(
      within(dialog).getByText(
        "Copy it from the original posting. It is saved for you only and used for scoring and CV tailoring."
      )
    ).toBeInTheDocument();
    expect(within(dialog).getByText("0 / 12,000")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Save" })).toBeDisabled();
    const field = within(dialog).getByRole("textbox", { name: "Full description" });
    fireEvent.change(field, { target: { value: "Too short" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByText("Paste at least 200 characters (9 so far).")).toBeInTheDocument();
    expect(api.putPostingDescription).not.toHaveBeenCalled();

    fireEvent.change(field, { target: { value: `\n${FULL_TEXT}\n` } });
    expect(within(dialog).getByText(`${FULL_TEXT.length} / 12,000`)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    // The drawer is reachable again once the dialog has closed.
    expect(await within(drawer).findByRole("button", { name: "Edit the full description you added" }, AFTER_DIALOG)).toBeInTheDocument();
    expect(api.putPostingDescription).toHaveBeenCalledWith(POSTING_A, FULL_TEXT);
    expect(within(drawer).getByText("Full description you added")).toBeInTheDocument();
    expect(within(drawer).getByText(FULL_TEXT)).toBeInTheDocument();
    expect(within(drawer).queryByText(/Short description: open the posting/)).not.toBeInTheDocument();
    expect(within(drawer).getByRole("button", { name: "Remove the full description you added" })).toBeInTheDocument();
    // "Add the full description" is gone: focus moves to the section heading.
    await waitFor(() => expect(within(drawer).getByRole("heading", { name: "Job description" })).toHaveFocus(), AFTER_DIALOG);
    await waitFor(() => expect(api.getFeed.mock.calls.length).toBeGreaterThan(feedCalls));
    await waitFor(() => expect(api.getPosting).toHaveBeenCalledTimes(2));
  });

  it("edits and removes a pasted description, after a confirmation", async () => {
    const custom = shortItem({ hasCustomDescription: true });
    api.getFeed.mockResolvedValue(makeFeed([custom, itemB()]));
    api.getPosting
      .mockResolvedValueOnce(withCustom(custom, "My pasted description"))
      .mockResolvedValue(withCustom(shortItem(), null));
    api.deletePostingDescription.mockResolvedValue(undefined);
    renderView();

    // The card no longer calls the description short.
    const card = await screen.findByRole("article", { name: "Engineer 1" });
    expect(within(card).queryByText(/Short description/)).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(await within(drawer).findByText("My pasted description")).toBeInTheDocument();
    expect(within(drawer).getByText("Full description you added")).toBeInTheDocument();
    expect(within(drawer).queryByText(/Short description: open the posting/)).not.toBeInTheDocument();

    fireEvent.click(within(drawer).getByRole("button", { name: "Edit the full description you added" }));
    const editor = await screen.findByRole("dialog", { name: "Edit the full description" });
    expect(within(editor).getByRole("textbox", { name: "Full description" })).toHaveValue("My pasted description");
    fireEvent.click(within(editor).getByRole("button", { name: "Cancel" }));

    fireEvent.click(await within(drawer).findByRole("button", { name: "Remove the full description you added" }, AFTER_DIALOG));
    expect(await screen.findByRole("dialog", { name: "Remove the description you added?" })).toHaveAccessibleDescription(
      "The job's own description shows again, and scoring and CV tailoring use it."
    );
    expect(api.deletePostingDescription).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(api.deletePostingDescription).toHaveBeenCalledWith(POSTING_A));
    expect(await within(drawer).findByRole("button", { name: "Add the full description" }, AFTER_DIALOG)).toBeInTheDocument();
    expect(within(drawer).getByText(EXCERPT)).toBeInTheDocument();
    expect(within(drawer).getByText("Short description: open the posting for full details")).toBeInTheDocument();
    expect(within(drawer).queryByText("Full description you added")).not.toBeInTheDocument();
    await waitFor(() => expect(within(drawer).getByRole("heading", { name: "Job description" })).toHaveFocus(), AFTER_DIALOG);
  });

  it("keeps the pasted description when removing it fails", async () => {
    const custom = withCustom(shortItem({ hasCustomDescription: true }), "My pasted description");
    api.getPosting.mockResolvedValue(custom);
    api.deletePostingDescription.mockRejectedValue(
      apiError(404, { statusCode: 404, code: "JOB_NOT_FOUND", message: "This job is no longer in your list." })
    );
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    fireEvent.click(await within(drawer).findByRole("button", { name: "Remove the full description you added" }, AFTER_DIALOG));
    fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));

    expect(await within(drawer).findByText("This job is no longer in your list.")).toBeInTheDocument();
    expect(within(drawer).getByText("My pasted description")).toBeInTheDocument();
    expect(within(drawer).getByText("Full description you added")).toBeInTheDocument();
  });

  it("waits for the pasted description instead of showing the excerpt, and offers a retry when it fails", async () => {
    const custom = shortItem({ hasCustomDescription: true });
    api.getFeed.mockResolvedValue(makeFeed([custom, itemB()]));
    let failDetail: (error: unknown) => void = () => undefined;
    api.getPosting
      .mockReturnValueOnce(new Promise<FeedItem>((_resolve, reject) => (failDetail = reject)))
      .mockResolvedValue(withCustom(custom, "My pasted description"));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    expect(within(drawer).getByText("Loading the description you added...")).toBeInTheDocument();
    expect(within(drawer).queryByText(EXCERPT)).not.toBeInTheDocument();
    expect(within(drawer).queryByRole("button", { name: /description/ })).not.toBeInTheDocument();

    await act(async () => failDetail(apiError(500, "boom")));
    expect(await within(drawer).findByText("Could not load the description you added.")).toBeInTheDocument();
    fireEvent.click(within(drawer).getByRole("button", { name: "Try again" }));
    expect(await within(drawer).findByText("My pasted description")).toBeInTheDocument();
  });

  it("offers a low-emphasis Replace description for a full description", async () => {
    api.getPosting.mockResolvedValue(withCustom(makeItem(POSTING_A, 1, { job: { description: "The full text." } }), null));
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const replace = await within(drawer).findByRole("button", { name: "Replace description" });
    expect(replace).toHaveClass("MuiButton-text");
    expect(within(drawer).queryByRole("button", { name: "Add the full description" })).not.toBeInTheDocument();
    fireEvent.click(replace);
    const dialog = await screen.findByRole("dialog", { name: "Replace the description" });
    expect(within(dialog).getByRole("textbox", { name: "Full description" })).toHaveValue("");
  });

  it("adds the description and scores from the drawer's match section: saved first, then queued once", async () => {
    const queuedRun = makeMatchRun({
      id: "card-1",
      origin: "card",
      lane: "single",
      status: "queued",
      total: 1,
      postingIds: [POSTING_A],
      startedAt: null,
    });
    api.getPosting.mockResolvedValue(withCustom(shortItem(), null));
    api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
    api.scorePosting.mockResolvedValue({ postingId: POSTING_A, scoring: "queued", run: queuedRun });
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const matchSection = await within(drawer).findByRole("region", { name: "How you match" });
    fireEvent.click(within(matchSection).getByRole("button", { name: "Add description and score" }));

    const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save and score" }));

    await waitFor(() => expect(api.scorePosting).toHaveBeenCalledTimes(1));
    expect(api.putPostingDescription).toHaveBeenCalledWith(POSTING_A, FULL_TEXT);
    expect(api.putPostingDescription.mock.invocationCallOrder[0]).toBeLessThan(
      api.scorePosting.mock.invocationCallOrder[0]
    );
    expect(api.scorePosting).toHaveBeenCalledWith(POSTING_A);
    expect(api.estimateMatchRun).not.toHaveBeenCalled();
  });

  it("says the job waits while Save and score sends it, and moves focus to How you match", async () => {
    api.getPosting.mockResolvedValue(withCustom(shortItem(), null));
    api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const matchSection = await within(drawer).findByRole("region", { name: "How you match" });
    // The reads after the save and the score request hang: the request stays on its way.
    api.getFeed.mockReturnValue(new Promise(() => undefined));
    api.getPosting.mockReturnValue(new Promise(() => undefined));
    api.scorePosting.mockReturnValue(new Promise(() => undefined));
    const add = within(matchSection).getByRole("button", { name: "Add description and score" });
    add.focus();
    fireEvent.click(add);
    const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save and score" }));

    await waitFor(() => expect(api.scorePosting).toHaveBeenCalledWith(POSTING_A));
    expect(
      await within(matchSection).findByText("Waiting to be scored. The match shows here when it is ready.", undefined, AFTER_DIALOG)
    ).toBeInTheDocument();
    expect(within(matchSection).queryByText(/Not scored yet/)).not.toBeInTheDocument();
    expect(within(matchSection).queryByRole("button", { name: "See how you match" })).not.toBeInTheDocument();
    // The button that opened the dialog is gone: focus moves to the section heading, not the drawer.
    await waitFor(
      () => expect(within(matchSection).getByRole("heading", { name: "How you match" })).toHaveFocus(),
      AFTER_DIALOG
    );
  });

  it("leaves focus on Add description and score when its dialog is cancelled", async () => {
    api.getPosting.mockResolvedValue(withCustom(shortItem(), null));
    renderView(`job=${POSTING_A}`);

    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const matchSection = await within(drawer).findByRole("region", { name: "How you match" });
    const add = within(matchSection).getByRole("button", { name: "Add description and score" });
    add.focus();
    fireEvent.click(add);
    const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(add).toHaveFocus(), AFTER_DIALOG);
    // The dialog may still be leaving, so the drawer can be aria-hidden for a moment.
    expect(within(matchSection).getByRole("heading", { name: "How you match", hidden: true })).not.toHaveFocus();
  });

  it("offers Score on the card once a description is saved from the drawer, before the feed is read again (F7)", async () => {
    api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
    api.getPosting.mockResolvedValueOnce(withCustom(shortItem(), null));
    api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    // The reads after the save hang: only the cache update can turn the card.
    api.getFeed.mockReturnValue(new Promise(() => undefined));
    api.getPosting.mockReturnValue(new Promise(() => undefined));
    fireEvent.click(await within(drawer).findByRole("button", { name: "Add the full description" }));
    const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(api.putPostingDescription).toHaveBeenCalledWith(POSTING_A, FULL_TEXT));
    // The drawer is open: the cards behind it are hidden from the accessibility tree.
    expect(
      await within(card).findByRole("button", { name: "Score this job", hidden: true }, AFTER_DIALOG)
    ).toBeInTheDocument();
    expect(
      within(card).queryByRole("button", { name: "Add the full description to score this job", hidden: true })
    ).not.toBeInTheDocument();
  });

  it("says a job is too short to score in the drawer, with no button, when it is complete but tiny", async () => {
    const tiny = makeItem(POSTING_A, 1, { job: { description: "Remote React role." }, scorable: false });
    api.getFeed.mockResolvedValue(makeFeed([tiny, itemB()]));
    api.getPosting.mockResolvedValue(withCustom(tiny, null));
    renderView();

    const card = await screen.findByRole("article", { name: "Engineer 1" });
    // Nothing in Score's place: there is no description to add.
    expect(within(card).queryByRole("button", { name: /score this job/i })).not.toBeInTheDocument();
    fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
    const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
    const matchSection = await within(drawer).findByRole("region", { name: "How you match" });
    expect(within(matchSection).getByText("This job's description is too short to score.")).toBeInTheDocument();
    expect(within(matchSection).queryByRole("button")).not.toBeInTheDocument();
  });

  it("counts only the jobs that can be scored on this page", async () => {
    api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
    api.estimateMatchRun.mockResolvedValue(paidEstimate(1));
    renderView();

    fireEvent.click(await screen.findByRole("button", { name: "Score jobs" }));
    const dialog = await screen.findByRole("dialog", { name: "Score jobs" });
    expect(within(dialog).getByRole("radio", { name: "Unscored jobs on this page (1)" })).toBeChecked();
    await waitFor(() => expect(api.estimateMatchRun).toHaveBeenCalledWith(ids(POSTING_B)));
    expect(within(dialog).queryByText(/short description/)).not.toBeInTheDocument();
  });

  describe("Add description on a card", () => {
    const addOn = (card: HTMLElement) =>
      within(card).getByRole("button", { name: "Add the full description to score this job" });

    it("saves the pasted description, closes, then queues the job once through the card's Score", async () => {
      const queuedRun = makeMatchRun({
        id: "card-1",
        origin: "card",
        lane: "single",
        status: "queued",
        total: 1,
        postingIds: [POSTING_A],
        startedAt: null,
      });
      api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
      api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
      api.scorePosting.mockResolvedValue({ postingId: POSTING_A, scoring: "queued", run: queuedRun });
      renderView();

      const card = await screen.findByRole("article", { name: "Engineer 1" });
      api.getFeed.mockResolvedValue(
        makeFeed([
          { ...shortItem({ hasCustomDescription: true }), scoring: "queued", scoringRunId: "card-1" },
          itemB(),
        ])
      );
      const add = addOn(card);
      add.focus();
      fireEvent.click(add);
      const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
      expect(within(dialog).getByRole("button", { name: "Save and score" })).toBeDisabled();
      fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
      fireEvent.click(within(dialog).getByRole("button", { name: "Save and score" }));

      // The same button now says the job waits, and has the focus back.
      expect(await within(card).findByRole("button", { name: "Queued" }, AFTER_DIALOG)).toBe(add);
      await waitFor(() => expect(add).toHaveFocus(), AFTER_DIALOG);
      // Queued through this button: said politely.
      expect(within(add.parentElement as HTMLElement).getByRole("status")).toHaveTextContent("Queued");
      expect(api.putPostingDescription).toHaveBeenCalledWith(POSTING_A, FULL_TEXT);
      expect(api.scorePosting).toHaveBeenCalledTimes(1);
      expect(api.putPostingDescription.mock.invocationCallOrder[0]).toBeLessThan(
        api.scorePosting.mock.invocationCallOrder[0]
      );
      expect(within(card).queryByText(/Short description/)).not.toBeInTheDocument();
    });

    it("stays quiet when a bulk run queues the job after its dialog was cancelled", async () => {
      api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
      api.getPosting.mockResolvedValue(withCustom(shortItem(), null));
      api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
      renderView();

      const card = await screen.findByRole("article", { name: "Engineer 1" });
      const add = addOn(card);
      const status = within(add.parentElement as HTMLElement).getByRole("status");
      fireEvent.click(add);
      const cancelled = await screen.findByRole("dialog", { name: "Add the full description" });
      fireEvent.click(within(cancelled).getByRole("button", { name: "Cancel" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(), AFTER_DIALOG);

      // Later the user pastes it from the drawer (Save only), and a bulk run has taken the job when the feed is read again.
      api.getFeed.mockResolvedValue(
        makeFeed([
          { ...shortItem({ hasCustomDescription: true }), scorable: true, scoring: "queued", scoringRunId: "bulk-1" },
          itemB(),
        ])
      );
      fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
      const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
      fireEvent.click(await within(drawer).findByRole("button", { name: "Add the full description" }));
      const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
      fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
      fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

      // The drawer is open: the cards behind it are hidden from the accessibility tree.
      expect(await within(card).findByRole("button", { name: "Queued", hidden: true }, AFTER_DIALOG)).toBe(add);
      expect(status).toBeEmptyDOMElement();
    });

    it("keeps the dialog open with its error and queues nothing when the save fails", async () => {
      api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
      api.putPostingDescription.mockRejectedValue(
        apiError(404, { statusCode: 404, code: "JOB_NOT_FOUND", message: "Job not found" })
      );
      renderView();

      const card = await screen.findByRole("article", { name: "Engineer 1" });
      fireEvent.click(addOn(card));
      const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
      fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
      fireEvent.click(within(dialog).getByRole("button", { name: "Save and score" }));

      expect(await within(dialog).findByText("This job is no longer in your list.")).toBeInTheDocument();
      expect(screen.getByRole("dialog", { name: "Add the full description" })).toBe(dialog);
      expect(api.scorePosting).not.toHaveBeenCalled();
    });

    it("shows a lack of balance after the save on the card, with Add balance", async () => {
      api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
      api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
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
      api.getFeed.mockResolvedValue(makeFeed([shortItem({ hasCustomDescription: true }), itemB()]));
      fireEvent.click(addOn(card));
      const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
      fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
      fireEvent.click(within(dialog).getByRole("button", { name: "Save and score" }));

      const alert = await within(card).findByRole("alert", undefined, AFTER_DIALOG);
      expect(alert).toHaveTextContent("Not enough balance.");
      expect(within(alert).getByRole("link", { name: "Add balance" })).toBeInTheDocument();
      // The description is saved: the card offers Score now.
      expect(within(card).getByRole("button", { name: "Score this job" })).toBeInTheDocument();
    });

    it("shows Score as soon as the paste is saved, before the feed is read again (F7)", async () => {
      api.getFeed.mockResolvedValue(makeFeed([shortItem(), itemB()]));
      renderView();
      const card = await screen.findByRole("article", { name: "Engineer 1" });

      // The reads after the save hang: only the cache update can turn the card.
      api.getFeed.mockReturnValue(new Promise(() => undefined));
      api.getPosting.mockReturnValue(new Promise(() => undefined));
      api.putPostingDescription.mockResolvedValue({ postingId: POSTING_A, state: makeState({ hasCustomDescription: true }) });
      api.scorePosting.mockReturnValue(new Promise(() => undefined));
      fireEvent.click(addOn(card));
      const dialog = await screen.findByRole("dialog", { name: "Add the full description" });
      fireEvent.change(within(dialog).getByRole("textbox", { name: "Full description" }), { target: { value: FULL_TEXT } });
      fireEvent.click(within(dialog).getByRole("button", { name: "Save and score" }));

      await waitFor(() => expect(within(card).queryByText(/Short description/)).not.toBeInTheDocument());
      expect(within(card).queryByRole("button", { name: "Add the full description to score this job" })).not.toBeInTheDocument();
    });

    it("loses the score and offers Add description again once the pasted description of an excerpt is removed (F7)", async () => {
      const pasted = { ...shortItem({ hasCustomDescription: true }), scorable: true, match: makeMatch(81) };
      api.getFeed.mockResolvedValue(makeFeed([pasted, itemB()]));
      api.getPosting.mockResolvedValueOnce(withCustom(pasted, "My pasted description"));
      api.deletePostingDescription.mockResolvedValue(undefined);
      renderView();

      const card = await screen.findByRole("article", { name: "Engineer 1" });
      expect(within(card).getByRole("img", { name: "81% Strong match" })).toBeInTheDocument();
      fireEvent.click(within(card).getByRole("button", { name: "Engineer 1" }));
      const drawer = await screen.findByRole("dialog", { name: "Engineer 1" });
      // The reads after the removal hang: only the cache update can turn the card.
      api.getFeed.mockReturnValue(new Promise(() => undefined));
      api.getPosting.mockReturnValue(new Promise(() => undefined));
      fireEvent.click(await within(drawer).findByRole("button", { name: "Remove the full description you added" }));
      fireEvent.click(await screen.findByRole("button", { name: "Confirm" }));

      await waitFor(() => expect(api.deletePostingDescription).toHaveBeenCalledWith(POSTING_A));
      await waitFor(() => expect(within(card).queryByRole("img", { name: "81% Strong match" })).not.toBeInTheDocument());
      // The drawer is open: the cards behind it are hidden from the accessibility tree.
      expect(
        within(card).getByRole("button", { name: "Add the full description to score this job", hidden: true })
      ).toBeInTheDocument();
      expect(within(card).getByText("Short description, so this job is not scored")).toBeInTheDocument();
    });
  });
});
