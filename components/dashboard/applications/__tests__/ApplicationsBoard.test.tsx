import React from "react";
import { act, fireEvent, render as rtlRender, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { Application, SavedJob } from "@/lib/api/applications";
import type { PendingApplication } from "@/hooks/useApplications";
import ApplicationsBoard, { FRESH_RING_MS, type BoardSaved } from "../board/ApplicationsBoard";
import { CARD_MORE_CLASS } from "../board/ApplicationBoardCard";
import { useChatContextStore } from "@/store/chatContextStore";
import { SAVED_COLLAPSED_KEY } from "../board/SavedColumn";

/** The app theme (its tokens) around every render, as in the app. */
const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

const makeApplication = (overrides: Partial<Application> = {}): Application => ({
  id: "a1",
  auth0_user_id: "user-1",
  cv_metadata_id: null,
  posting_id: null,
  company_name: "Stripe",
  job_title: "Frontend Engineer",
  application_date: "2026-10-15T00:00:00.000Z",
  status: "APPLIED",
  stage: "APPLIED",
  notes: null,
  application_url: null,
  contact_person: null,
  follow_up_date: null,
  priority: null,
  source: null,
  created_at: "2026-10-15T09:00:00.000Z",
  updated_at: "2026-10-15T09:00:00.000Z",
  cv: null,
  ...overrides,
});

const APPLICATIONS = [
  makeApplication(),
  makeApplication({ id: "a2", company_name: "Linear", application_date: "2026-10-18T00:00:00.000Z" }),
  makeApplication({
    id: "a3",
    company_name: "Vercel",
    status: "INTERVIEWING",
    stage: "INTERVIEWING",
    cv_metadata_id: "cv-1",
    cv: { id: "cv-1", cv_name: "Frontend CV" },
  }),
  makeApplication({ id: "a4", company_name: "Figma", status: "REJECTED", stage: "INTERVIEWING" }),
];

const renderBoard = (applications = APPLICATIONS) => {
  const actions = { onMove: jest.fn(), onOpen: jest.fn(), onDelete: jest.fn() };
  render(<ApplicationsBoard applications={applications} {...actions} />);
  return actions;
};

const column = (name: RegExp) => screen.getByRole("region", { name }) as HTMLElement;
const titleOf = (company: string) => screen.getByRole("button", { name: company });

/** The keyboard sensor listens for moves from the next task on. */
const nextTask = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

const press = (code: string, key = code) => fireEvent.keyDown(document.activeElement ?? document.body, { code, key });

beforeAll(() => {
  // jsdom does not scroll; the keyboard sensor scrolls the picked card into view.
  Element.prototype.scrollIntoView = jest.fn();
});

describe("ApplicationsBoard", () => {
  it("shows each card like the prototype: company, role, the CV sent, the date and the follow-up flag", () => {
    renderBoard([
      makeApplication({
        cv_metadata_id: "cv-1",
        cv: { id: "cv-1", cv_name: "Frontend CV" },
        follow_up_date: "2000-01-01",
      }),
    ]);
    const card = titleOf("Stripe").closest("article") as HTMLElement;
    expect(within(card).getByRole("heading", { level: 3, name: "Stripe" })).toBeInTheDocument();
    expect(within(card).getByText("Frontend Engineer")).toBeInTheDocument();
    expect(within(card).getByText("Frontend CV")).toBeInTheDocument();
    expect(within(card).getByText(/^Applied /)).toBeInTheDocument();
    expect(within(card).getByText(/follow/i)).toBeInTheDocument();
  });

  it("adds a card's job to the chat as Role at Company, without opening the card", () => {
    useChatContextStore.getState().reset();
    const actions = renderBoard();
    const card = titleOf("Linear").closest("article") as HTMLElement;

    fireEvent.click(within(card).getByRole("button", { name: "Add Frontend Engineer at Linear to chat" }));

    const context = useChatContextStore.getState().activeContext;
    expect(context).toMatchObject({
      type: "job",
      label: "Frontend Engineer at Linear",
      data: { applicationId: "a2", jobTitle: "Frontend Engineer", companyName: "Linear" },
    });
    expect(actions.onOpen).not.toHaveBeenCalled();

    // And from its menu.
    useChatContextStore.getState().reset();
    fireEvent.click(screen.getByRole("button", { name: "More for Linear" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Add to chat" }));
    expect(useChatContextStore.getState().activeContext).toMatchObject({ label: "Frontend Engineer at Linear" });
  });

  it("never starts a drag from a press on Add to chat or More, while the same press elsewhere on the card does", async () => {
    renderBoard();
    const card = titleOf("Linear").closest("article") as HTMLElement;
    const pressAndMove = (target: HTMLElement) => {
      fireEvent.mouseDown(target, { button: 0, clientX: 10, clientY: 10 });
      fireEvent.mouseMove(document, { clientX: 60, clientY: 60 });
    };

    pressAndMove(within(card).getByRole("button", { name: "Add Frontend Engineer at Linear to chat" }));
    pressAndMove(within(card).getByRole("button", { name: "More for Linear" }));
    await nextTask();
    expect(screen.getByRole("status")).not.toHaveTextContent("Picked up");
    fireEvent.mouseUp(document);

    pressAndMove(within(card).getByText("Frontend Engineer"));
    await nextTask();
    expect(screen.getByRole("status")).toHaveTextContent("Picked up Linear");
    fireEvent.mouseUp(document);
    // The sensor swallows clicks on the document for 50ms after a drag: let that pass before the next test.
    await act(() => new Promise((resolve) => setTimeout(resolve, 60)));
  });

  it("shows the four columns with their counts, cards newest first", () => {
    renderBoard();

    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      "Applied 2",
      "Interviewing 1",
      "Offer 0",
      "Closed 1",
    ]);
    const applied = within(column(/^Applied/)).getAllByRole("heading", { level: 3 });
    expect(applied.map((heading) => heading.textContent)).toEqual(["Linear", "Stripe"]);
    expect(within(column(/^Offer/)).getByText("No applications")).toBeInTheDocument();
  });

  it("shows the CV a card was sent with, and how a closed one ended, in italics", () => {
    renderBoard();

    expect(within(column(/^Interviewing/)).getByText("Frontend CV")).toBeInTheDocument();
    expect(within(column(/^Closed/)).getByText("Rejected after interviews")).toHaveStyle({ fontStyle: "italic" });
    expect(within(column(/^Applied/)).getAllByText(/^Applied Oct 15/)).toHaveLength(1);
  });

  it("writes the company on one line beside its tile, with Add to chat, and keeps More for hover or focus", () => {
    renderBoard([makeApplication()]);
    const card = titleOf("Stripe").closest("article") as HTMLElement;

    expect(within(card).getByRole("heading", { level: 3, name: "Stripe" })).toHaveStyle({ whiteSpace: "nowrap" });
    expect(card.querySelector('[aria-hidden="true"]')).toHaveTextContent("S");
    expect(within(card).getByRole("button", { name: "Add Frontend Engineer at Stripe to chat" })).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: "More for Stripe" }).closest(`.${CARD_MORE_CLASS}`)).not.toBeNull();
  });

  it("puts an upcoming follow-up's day in the date's place, and flags no reply", () => {
    const soon = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const day = soon.toISOString().slice(0, 10);
    renderBoard([
      makeApplication({ follow_up_date: day }),
      makeApplication({
        id: "a2",
        company_name: "Linear",
        application_date: "2026-01-02T00:00:00.000Z",
        updated_at: "2026-01-02T09:00:00.000Z",
      }),
    ]);

    const stripe = titleOf("Stripe").closest("article") as HTMLElement;
    expect(within(stripe).getByText(/^Follow-up [A-Z][a-z]{2} \d{1,2}/)).toBeInTheDocument();
    expect(within(stripe).queryByText(/^Applied /)).not.toBeInTheDocument();
    const linear = titleOf("Linear").closest("article") as HTMLElement;
    expect(within(linear).getByText(/^Applied /)).toBeInTheDocument();
    expect(within(linear).getByText(/^No reply in \d+ days$/)).toBeInTheDocument();
  });

  describe("a new card", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const ringed = (company: string) => titleOf(company).closest("article")?.getAttribute("data-fresh") === "true";
    // The board remembers what it has shown for as long as the page is loaded: each test's new card has its own id.
    const justMade = (id: string) => makeApplication({ id, created_at: new Date().toISOString() });

    it("gets an accent ring for 2.5 seconds when just made, an older one none", () => {
      renderBoard([justMade("new-1"), makeApplication({ id: "a2", company_name: "Linear" })]);

      expect(ringed("Stripe")).toBe(true);
      expect(ringed("Linear")).toBe(false);
      act(() => jest.advanceTimersByTime(FRESH_RING_MS));
      expect(ringed("Stripe")).toBe(false);
    });

    it("rings a card added while the board shows, not one that only moved columns", () => {
      const actions = { onMove: jest.fn(), onOpen: jest.fn(), onDelete: jest.fn() };
      const old = makeApplication({ id: "a2", company_name: "Linear" });
      const { rerender } = render(<ApplicationsBoard applications={[old]} {...actions} />);

      const added = justMade("new-2");
      rerender(<ApplicationsBoard applications={[added, { ...old, status: "INTERVIEWING", stage: "INTERVIEWING" }]} {...actions} />);

      expect(ringed("Stripe")).toBe(true);
      expect(ringed("Linear")).toBe(false);
    });

    it("does not ring its cards again when the board goes and comes back (Board, List, Board)", () => {
      const applications = [justMade("new-3")];
      const board = () => render(<ApplicationsBoard applications={applications} onMove={jest.fn()} onOpen={jest.fn()} onDelete={jest.fn()} />);
      const first = board();
      expect(ringed("Stripe")).toBe(true);

      // Back while its ring would still show, and after.
      first.unmount();
      const second = board();
      expect(ringed("Stripe")).toBe(false);
      second.unmount();
      act(() => jest.advanceTimersByTime(FRESH_RING_MS));
      board();
      expect(ringed("Stripe")).toBe(false);
    });
  });

  it("opens an application from its card and from its menu", () => {
    const { onOpen } = renderBoard();

    fireEvent.click(titleOf("Stripe"));
    expect(onOpen).toHaveBeenLastCalledWith("a1");

    fireEvent.click(screen.getByRole("button", { name: "More for Linear" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Open" }));
    expect(onOpen).toHaveBeenLastCalledWith("a2");
  });

  it("moves an application with Move to, offering every status but its own", () => {
    const { onMove } = renderBoard();

    fireEvent.click(screen.getByRole("button", { name: "More for Stripe" }));
    const menu = screen.getByRole("menu", { name: "More for Stripe" });
    expect(within(menu).getByText("Move to")).toBeInTheDocument();
    expect(within(menu).getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Interviewing",
      "Offer",
      "Accepted",
      "Rejected",
      "Withdrawn",
      "Open",
      "Add to chat",
      "Delete",
    ]);

    fireEvent.click(within(menu).getByRole("menuitem", { name: "Rejected" }));
    expect(onMove).toHaveBeenCalledWith("a1", "REJECTED");
  });

  it("deletes an application from its menu once the inline confirm says so, with no dialog", () => {
    const { onDelete } = renderBoard();

    fireEvent.click(screen.getByRole("button", { name: "More for Figma" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(onDelete).not.toHaveBeenCalled();
    const confirm = within(screen.getByRole("menu")).getByRole("group", { name: "Delete the application to Figma?" });
    expect(confirm).toHaveAccessibleDescription("Its history goes with it. You can't undo this.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(within(confirm).getByRole("menuitem", { name: "Delete" }));
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: "a4" }));
  });

  it("shows Closed's three drop targets while a card is carried by keyboard, until Escape", async () => {
    const { onMove } = renderBoard();
    const closed = column(/^Closed/);
    expect(within(closed).queryByText("Accepted")).not.toBeInTheDocument();

    titleOf("Stripe").focus();
    press("Space", " ");
    await nextTask();

    for (const label of ["Accepted", "Rejected", "Withdrawn"]) {
      expect(within(closed).getByText(label)).toBeInTheDocument();
    }

    press("Escape");
    await nextTask();
    expect(within(closed).queryByText("Accepted")).not.toBeInTheDocument();
    expect(onMove).not.toHaveBeenCalled();
  });

  it("moves a card by keyboard: arrows choose the column and Closed's target, Space or Enter drops it", async () => {
    const { onMove } = renderBoard();

    titleOf("Stripe").focus();
    press("Space", " ");
    await nextTask();
    press("ArrowRight");
    press("Space", " ");
    expect(onMove).toHaveBeenLastCalledWith("a1", "INTERVIEWING");

    titleOf("Linear").focus();
    press("Space", " ");
    await nextTask();
    for (let i = 0; i < 3; i++) press("ArrowRight");
    press("ArrowDown");
    press("ArrowDown");
    press("Enter");
    expect(onMove).toHaveBeenLastCalledWith("a2", "WITHDRAWN");
  });

  it("tells screen readers which application moves, what it is over and where it lands", async () => {
    renderBoard();
    const live = () => screen.getByRole("status");

    titleOf("Stripe").focus();
    expect(titleOf("Stripe")).toHaveAccessibleDescription(/press Space to pick it up/);
    press("Space", " ");
    await nextTask();
    expect(live()).toHaveTextContent("Picked up Stripe, in Applied.");

    press("ArrowRight");
    await nextTask();
    expect(live()).toHaveTextContent("Stripe is over Interviewing.");

    press("Space", " ");
    await nextTask();
    expect(live()).toHaveTextContent("Moved Stripe to Interviewing.");
  });

  it("keeps the arrow keys from scrolling the page while a card is carried, even with nowhere to go", async () => {
    renderBoard();

    titleOf("Stripe").focus();
    press("Space", " ");
    await nextTask();

    // Applied is the first column: Left and Up lead nowhere.
    expect(press("ArrowLeft")).toBe(false);
    expect(press("ArrowUp")).toBe(false);
    press("Escape");
  });

  it("does nothing when a card is dropped where it is", async () => {
    const { onMove } = renderBoard();

    titleOf("Figma").focus();
    press("Space", " ");
    await nextTask();
    press("Space", " ");
    expect(onMove).not.toHaveBeenCalled();
  });
});

describe("ApplicationsBoard with saved jobs", () => {
  const makeSavedJob = (overrides: Partial<SavedJob> = {}): SavedJob => ({
    posting_id: "p1",
    title: "Product Designer",
    company: "Notion",
    location: "Dublin, IE",
    is_remote: false,
    url: "https://jobs.example.com/p1",
    saved_at: "2026-10-12T15:00:00.000Z",
    match_tier: "strong",
    match_overall: 86,
    tailored_cv_id: null,
    ...overrides,
  });
  const NOTION = makeSavedJob();
  const RAMP = makeSavedJob({
    posting_id: "p2",
    company: "Ramp",
    title: "Frontend Engineer",
    location: "",
    is_remote: true,
    url: "",
    saved_at: "2026-10-10T15:00:00.000Z",
    match_tier: null,
    match_overall: null,
  });

  const renderSavedBoard = (overrides: Partial<BoardSaved> = {}) => {
    const actions = { onMove: jest.fn(), onOpen: jest.fn(), onDelete: jest.fn() };
    const saved: BoardSaved = {
      jobs: [NOTION, RAMP],
      total: 2,
      loading: false,
      failed: false,
      onRetry: jest.fn(),
      onOpen: jest.fn(),
      onUnsave: jest.fn(),
      pending: [],
      onApply: jest.fn(),
      ...overrides,
    };
    const view = render(<ApplicationsBoard applications={APPLICATIONS} {...actions} saved={saved} />);
    const rerender = (next: Partial<BoardSaved>) =>
      view.rerender(<ApplicationsBoard applications={APPLICATIONS} {...actions} saved={{ ...saved, ...next }} />);
    return { ...actions, saved, view, rerender };
  };

  const live = () => screen.getByRole("status");

  /** A saved job's card while the server makes it an application. */
  const pendingOf = (job: SavedJob, status: PendingApplication["status"]): PendingApplication => ({
    posting_id: job.posting_id,
    company_name: job.company,
    job_title: job.title,
    application_date: "2026-10-20",
    status,
    stage: status === "OFFER" ? "OFFER" : "APPLIED",
    follow_up_date: null,
    cv: null,
  });

  beforeEach(() => {
    // The viewer kept the column open (it starts open).
    window.localStorage.setItem(SAVED_COLLAPSED_KEY, "0");
  });

  it("shows the saved jobs first, each with its job, where it is, the day it was saved and its match", () => {
    renderSavedBoard();

    expect(screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent)).toEqual([
      "Saved 2",
      "Applied 2",
      "Interviewing 1",
      "Offer 0",
      "Closed 1",
    ]);
    const notion = within(column(/^Saved/)).getByRole("article", { name: "Notion" });
    for (const text of ["Product Designer", "Dublin, IE", "Saved Oct 12", "Strong match"]) {
      expect(notion).toHaveTextContent(text);
    }
    const ramp = within(column(/^Saved/)).getByRole("article", { name: "Ramp" });
    expect(ramp).toHaveTextContent("Remote");
    expect(ramp).not.toHaveTextContent("match");
  });

  it("adds a saved job to the chat as Role at Company, without opening it or starting a drag", async () => {
    useChatContextStore.getState().reset();
    const { saved } = renderSavedBoard();
    const notion = within(column(/^Saved/)).getByRole("article", { name: "Notion" });
    const button = within(notion).getByRole("button", { name: "Add Product Designer at Notion to chat" });

    fireEvent.mouseDown(button, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.mouseMove(document, { clientX: 60, clientY: 60 });
    await nextTask();
    expect(live()).not.toHaveTextContent("Picked up");
    fireEvent.mouseUp(document);
    fireEvent.click(button);

    expect(useChatContextStore.getState().activeContext).toMatchObject({
      type: "job",
      label: "Product Designer at Notion",
      data: { postingId: "p1", jobTitle: "Product Designer", companyName: "Notion" },
    });
    expect(saved.onOpen).not.toHaveBeenCalled();
  });

  it("folds the Saved column to a rail with its count and back, focus on the other toggle, and keeps the choice", () => {
    const { view } = renderSavedBoard();

    fireEvent.click(screen.getByRole("button", { name: "Hide saved jobs" }));
    expect(within(column(/^Saved/)).queryByRole("article")).not.toBeInTheDocument();
    expect(column(/^Saved/)).toHaveTextContent("2");
    expect(screen.getByRole("button", { name: "Show saved jobs" })).toHaveFocus();
    expect(window.localStorage.getItem(SAVED_COLLAPSED_KEY)).toBe("1");

    view.unmount();
    renderSavedBoard();
    fireEvent.click(screen.getByRole("button", { name: "Show saved jobs" }));
    expect(within(column(/^Saved/)).getAllByRole("article")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Hide saved jobs" })).toHaveFocus();
    expect(window.localStorage.getItem(SAVED_COLLAPSED_KEY)).toBe("0");
  });

  it("starts open until the viewer folds it, its count then on the rail", () => {
    window.localStorage.clear();
    renderSavedBoard();

    expect(screen.getByRole("button", { name: "Hide saved jobs" })).toBeInTheDocument();
    expect(within(column(/^Saved/)).getAllByRole("article")).toHaveLength(2);
    expect(screen.getAllByRole("heading", { level: 2 })[0]).toHaveTextContent("Saved 2");

    fireEvent.click(screen.getByRole("button", { name: "Hide saved jobs" }));
    expect(within(column(/^Saved/)).queryByRole("article")).not.toBeInTheDocument();
    expect(column(/^Saved/)).toHaveTextContent("2");
  });

  it("says where saved jobs come from when there are none", () => {
    renderSavedBoard({ jobs: [], total: 0 });

    expect(column(/^Saved/)).toHaveTextContent("No saved jobs");
    expect(column(/^Saved/)).toHaveTextContent("Jobs you save in Jobs For You show here.");
  });

  it("says when the saved jobs could not load, and retries", () => {
    const { saved } = renderSavedBoard({ jobs: [], total: 0, failed: true });

    expect(within(column(/^Saved/)).getByRole("alert")).toHaveTextContent("Could not load your saved jobs.");
    fireEvent.click(within(column(/^Saved/)).getByRole("button", { name: "Retry" }));

    expect(saved.onRetry).toHaveBeenCalledTimes(1);
  });

  it("opens a saved job in Jobs For You from its card, and offers Add to, its posting and Remove from saved in its menu", () => {
    const { saved } = renderSavedBoard();

    fireEvent.click(titleOf("Notion"));
    expect(saved.onOpen).toHaveBeenLastCalledWith(NOTION);

    fireEvent.click(screen.getByRole("button", { name: "More for Notion" }));
    const menu = screen.getByRole("menu", { name: "Notion" });
    expect(within(menu).getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Applied",
      "Interviewing",
      "Offer",
      "Accepted",
      "Rejected",
      "Withdrawn",
      "Open posting",
      "Open in Jobs For You",
      "Remove from saved",
    ]);
    // Each Add to item says it: the subheader is only seen.
    expect(within(menu).getByRole("menuitem", { name: "Add to Interviewing" })).toBeInTheDocument();
    expect(within(menu).getByText("Add to")).toHaveAttribute("aria-hidden", "true");
    const posting = within(menu).getByRole("menuitem", { name: "Open posting" });
    expect(posting).toHaveAttribute("href", "https://jobs.example.com/p1");
    expect(posting).toHaveAttribute("target", "_blank");
    expect(posting).toHaveAttribute("rel", "noopener noreferrer");
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Remove from saved" }));
    expect(saved.onUnsave).toHaveBeenCalledWith(NOTION);

    // A job without a URL has no posting to open.
    fireEvent.click(screen.getByRole("button", { name: "More for Ramp" }));
    const rampMenu = screen.getByRole("menu", { name: "Ramp" });
    expect(within(rampMenu).queryByRole("menuitem", { name: "Open posting" })).not.toBeInTheDocument();
    fireEvent.click(within(rampMenu).getByRole("menuitem", { name: "Open in Jobs For You" }));
    expect(saved.onOpen).toHaveBeenLastCalledWith(RAMP);
  });

  it("offers no Open posting link for a saved job whose URL is not http or https", () => {
    renderSavedBoard({ jobs: [{ ...RAMP, url: "ftp://files.example.com/p2" }], total: 1 });

    fireEvent.click(screen.getByRole("button", { name: "More for Ramp" }));

    expect(within(screen.getByRole("menu", { name: "Ramp" })).queryByRole("menuitem", { name: "Open posting" })).not.toBeInTheDocument();
  });

  /**
   * The board as the page holds it: a saved job's card is pending in its new
   * column at once and leaves Saved; `make` stands for the server's answer.
   */
  const renderPage = () => {
    const onApply = jest.fn();
    const controls: { make: (job: SavedJob, status: Application["status"]) => void } = { make: () => undefined };
    function Page() {
      const [pending, setPending] = React.useState<PendingApplication[]>([]);
      const [made, setMade] = React.useState<Application[]>([]);
      controls.make = (job, status) => {
        setPending([]);
        setMade([
          makeApplication({
            id: `made-${job.posting_id}`,
            company_name: job.company,
            posting_id: job.posting_id,
            status,
            stage: status === "INTERVIEWING" || status === "OFFER" ? status : "APPLIED",
          }),
        ]);
      };
      const jobs = [NOTION, RAMP].filter(
        (job) =>
          !pending.some((card) => card.posting_id === job.posting_id) &&
          !made.some((application) => application.posting_id === job.posting_id)
      );
      const saved: BoardSaved = {
        jobs,
        total: jobs.length,
        loading: false,
        failed: false,
        onRetry: jest.fn(),
        onOpen: jest.fn(),
        onUnsave: jest.fn(),
        pending,
        onApply: (job, status) => {
          onApply(job, status);
          setPending([pendingOf(job, status)]);
        },
      };
      return (
        <ApplicationsBoard
          applications={[...APPLICATIONS, ...made]}
          onMove={jest.fn()}
          onOpen={jest.fn()}
          onDelete={jest.fn()}
          saved={saved}
        />
      );
    }
    render(<Page />);
    return { onApply, make: (job: SavedJob, status: Application["status"]) => act(() => controls.make(job, status)) };
  };

  const addToOffer = (company: string) => {
    fireEvent.click(screen.getByRole("button", { name: `More for ${company}` }));
    fireEvent.click(within(screen.getByRole("menu", { name: company })).getByRole("menuitem", { name: "Add to Offer" }));
  };

  it("makes a saved job an application from its menu's Add to, without dragging, focus following it without scrolling", () => {
    const focus = jest.spyOn(HTMLElement.prototype, "focus");
    /** How `element` was last focused. */
    const focusedWith = (element: HTMLElement) => focus.mock.calls[focus.mock.contexts.lastIndexOf(element)];
    const { onApply, make } = renderPage();

    addToOffer("Notion");

    expect(onApply).toHaveBeenCalledWith(NOTION, "OFFER");
    const pendingCard = within(column(/^Offer/)).getByRole("article", { name: "Notion" });
    expect(pendingCard).toHaveFocus();
    expect(focusedWith(pendingCard)).toEqual([{ preventScroll: true }]);

    make(NOTION, "OFFER");
    const title = within(column(/^Offer/)).getByRole("button", { name: "Notion" });
    expect(title).toHaveFocus();
    expect(focusedWith(title)).toEqual([{ preventScroll: true }]);
    focus.mockRestore();
  });

  it("stops following a saved job once the pointer is pressed anywhere while it is made", () => {
    const { make } = renderPage();
    addToOffer("Notion");
    expect(within(column(/^Offer/)).getByRole("article", { name: "Notion" })).toHaveFocus();

    fireEvent.pointerDown(document.body);
    make(NOTION, "OFFER");

    expect(within(column(/^Offer/)).getByRole("button", { name: "Notion" })).not.toHaveFocus();
  });

  it("marks a failed load on the folded rail, announced, with a retry", () => {
    window.localStorage.setItem(SAVED_COLLAPSED_KEY, "1");
    const { saved } = renderSavedBoard({ jobs: [], total: 0, loading: true, failed: true });

    expect(screen.getByRole("button", { name: "Show saved jobs" })).toBeInTheDocument();
    expect(within(column(/^Saved/)).getByRole("alert")).toHaveTextContent("Could not load your saved jobs.");
    fireEvent.click(within(column(/^Saved/)).getByRole("button", { name: "Could not load your saved jobs. Retry" }));

    expect(saved.onRetry).toHaveBeenCalledTimes(1);
  });

  it("says when the saved jobs could not load without showing them loading too, while they load again", () => {
    renderSavedBoard({ jobs: [], total: 0, loading: true, failed: true });

    expect(within(column(/^Saved/)).getByRole("alert")).toHaveTextContent("Could not load your saved jobs.");
    expect(column(/^Saved/).querySelector(".MuiSkeleton-root")).toBeNull();
  });

  it("says no saved job matches when the search leaves none", () => {
    renderSavedBoard({ jobs: [], total: 2 });

    expect(column(/^Saved/)).toHaveTextContent("No saved job matches");
    expect(column(/^Saved/)).not.toHaveTextContent("Jobs you save in Jobs For You show here.");
  });

  it("makes a saved job an application where it is dropped by keyboard, and says so", async () => {
    const { saved, onMove } = renderSavedBoard();

    titleOf("Notion").focus();
    press("Space", " ");
    await nextTask();
    expect(live()).toHaveTextContent("Picked up Notion, in Saved.");

    press("ArrowRight");
    await nextTask();
    expect(live()).toHaveTextContent("Notion is over Applied.");

    press("ArrowRight");
    press("Enter");
    await nextTask();
    expect(saved.onApply).toHaveBeenCalledWith(NOTION, "INTERVIEWING");
    expect(live()).toHaveTextContent("Moved Notion from Saved to Interviewing.");
    expect(onMove).not.toHaveBeenCalled();
  });

  it("leaves a saved job saved when it is dropped back on Saved, and never carries an application there", async () => {
    const { saved, onMove } = renderSavedBoard();

    titleOf("Notion").focus();
    press("Space", " ");
    await nextTask();
    press("ArrowRight");
    press("ArrowLeft");
    await nextTask();
    expect(live()).toHaveTextContent("Notion is over Saved.");
    press("Space", " ");
    await nextTask();
    expect(saved.onApply).not.toHaveBeenCalled();
    expect(live()).toHaveTextContent("Notion stays in Saved.");

    titleOf("Stripe").focus();
    press("Space", " ");
    await nextTask();
    // Applied is the first column an application can go to.
    expect(press("ArrowLeft")).toBe(false);
    press("Space", " ");
    await nextTask();
    expect(onMove).not.toHaveBeenCalled();
    expect(live()).toHaveTextContent("Stripe stays in Applied.");
  });

  it("shows a saved job on its way first in its new column, dimmed, busy and not draggable", () => {
    const card: PendingApplication = {
      posting_id: "p9",
      company_name: "Monzo",
      job_title: "Backend Engineer",
      application_date: "2026-10-20",
      status: "INTERVIEWING",
      stage: "INTERVIEWING",
      follow_up_date: null,
      cv: { id: "cv-1", cv_name: "Frontend CV" },
    };
    renderSavedBoard({ pending: [card] });

    const interviewing = column(/^Interviewing/);
    expect(within(interviewing).getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent)).toEqual([
      "Monzo",
      "Vercel",
    ]);
    expect(screen.getAllByRole("heading", { level: 2 })[2]).toHaveTextContent("Interviewing 2");
    const monzo = within(interviewing).getByRole("article", { name: "Monzo" });
    expect(monzo).toHaveAttribute("aria-busy", "true");
    expect(within(monzo).queryByRole("button")).not.toBeInTheDocument();
    expect(within(monzo).getByRole("progressbar", { name: "Adding Monzo" })).toBeInTheDocument();
    for (const text of ["Backend Engineer", "Frontend CV", "Applied Oct 20"]) {
      expect(monzo).toHaveTextContent(text);
    }
  });
});
