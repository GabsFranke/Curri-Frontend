import React from "react";
import { act, fireEvent, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { SWRConfig } from "swr";
import * as applicationsApi from "@/lib/api/applications";
import * as jobsApi from "@/lib/api/jobs";
import type { Application, CreateApplicationResult, SavedJob } from "@/lib/api/applications";
import ApplicationsView from "../../views/ApplicationsView";
import { SAVED_COLLAPSED_KEY } from "../board/SavedColumn";

/** The app theme (its tokens) around every render, as in the app. */
const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

/**
 * The page with its real hooks (`useApplications`, `useSavedJobs`) over a
 * mocked API: where focus is after a saved job is moved by keyboard, and
 * after a card's menu moves its application or removes its saved job.
 */

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  usePathname: () => "/dashboard/applications",
  useSearchParams: () => new URLSearchParams(""),
}));
jest.mock("@/lib/api/applications", () => ({
  ...jest.requireActual("@/lib/api/applications"),
  listApplications: jest.fn(),
  listSavedJobs: jest.fn(),
  createApplication: jest.fn(),
  updateApplication: jest.fn(),
}));
jest.mock("@/lib/api/jobs", () => ({ ...jest.requireActual("@/lib/api/jobs"), unsavePosting: jest.fn() }));
jest.mock("@/hooks/useCvList", () => ({
  isCvListKey: () => false,
  useCvList: () => ({ data: [] }),
}));
const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));
jest.mock("../CVHeaderCard", () => ({
  __esModule: true,
  default: () => null,
  useCvMetadata: () => ({ notFound: false }),
}));

const api = applicationsApi as jest.Mocked<typeof applicationsApi>;
const jobs = jobsApi as jest.Mocked<typeof jobsApi>;

const makeApplication = (overrides: Partial<Application>): Application => ({
  id: "a1",
  auth0_user_id: "u",
  cv_metadata_id: null,
  posting_id: null,
  company_name: "Stripe",
  job_title: null,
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

const NOTION: SavedJob = {
  posting_id: "p1",
  title: "Product Designer",
  company: "Notion",
  location: "Dublin, IE",
  is_remote: false,
  url: "https://jobs.example.com/p1",
  saved_at: "2026-10-12T15:00:00.000Z",
  match_tier: null,
  match_overall: null,
  tailored_cv_id: null,
};

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const renderPage = () =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <ApplicationsView />
    </SWRConfig>
  );

/** The keyboard sensor listens for moves from the next task on. */
const nextTask = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));
const press = (code: string, key = code) => fireEvent.keyDown(document.activeElement ?? document.body, { code, key });
const column = (name: RegExp) => screen.getByRole("region", { name });

/** Carries Notion from Saved to Applied by keyboard. */
const dropNotionOnApplied = async () => {
  (await screen.findByRole("button", { name: "Notion" })).focus();
  press("Space", " ");
  await nextTask();
  press("ArrowRight");
  press("Enter");
};

beforeAll(() => {
  // jsdom does not scroll; the keyboard sensor scrolls the picked card into view.
  Element.prototype.scrollIntoView = jest.fn();
});

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
  // The viewer opened the Saved column.
  window.localStorage.setItem(SAVED_COLLAPSED_KEY, "0");
  jest.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
  api.listApplications.mockResolvedValue([makeApplication({})]);
  api.listSavedJobs.mockResolvedValue([NOTION]);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("focus after a saved job moved by keyboard", () => {
  it("is on its pending card, then on its application's card once the server made it", async () => {
    const request = deferred<CreateApplicationResult>();
    api.createApplication.mockReturnValue(request.promise);
    renderPage();

    await dropNotionOnApplied();

    const pending = await within(column(/^Applied/)).findByRole("article", { name: "Notion" });
    expect(pending).toHaveAttribute("aria-busy", "true");
    expect(document.activeElement).toBe(pending);

    await act(async () => {
      request.resolve({
        application: makeApplication({ id: "a9", company_name: "Notion", posting_id: "p1", created_at: "2026-10-20T09:00:00.000Z" }),
        created: true,
      });
      await request.promise;
    });

    await waitFor(() => expect(document.activeElement).toBe(within(column(/^Applied/)).getByRole("button", { name: "Notion" })));
    expect(within(column(/^Saved/)).queryByRole("article", { name: "Notion" })).not.toBeInTheDocument();
  });

  it("goes back to its card in Saved when the server could not make it", async () => {
    const request = deferred<CreateApplicationResult>();
    api.createApplication.mockReturnValue(request.promise);
    renderPage();

    await dropNotionOnApplied();
    await waitFor(() => expect(document.activeElement).toHaveAttribute("aria-busy", "true"));

    await act(async () => {
      request.reject(new Error("500"));
      await request.promise.catch(() => undefined);
    });

    await waitFor(() => expect(document.activeElement).toBe(within(column(/^Saved/)).getByRole("button", { name: "Notion" })));
    expect(mockShowSnackbar).toHaveBeenCalledWith("Could not move Notion to Applied. Please try again.", "error");
  });
});

describe("focus after a card's menu takes the card away", () => {
  const saved = (posting_id: string, company: string): SavedJob => ({ ...NOTION, posting_id, company });

  /** Picks `item` in a card's menu, opened from the keyboard (focus on its More button). */
  const pickInMenu = async (company: string, item: string) => {
    const more = await screen.findByRole("button", { name: `More for ${company}` });
    more.focus();
    fireEvent.click(more);
    // An application card's menu is named by its More button, a saved card's by the company.
    fireEvent.click(
      within(screen.getByRole("menu", { name: new RegExp(`^(More for )?${company}$`) })).getByRole("menuitem", { name: item })
    );
    // Focus stays where it went once the menu has closed.
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  };

  it("stays on an application moved with Move to, on its card in the new column", async () => {
    api.updateApplication.mockReturnValue(new Promise<Application>(() => {}));
    renderPage();

    await pickInMenu("Stripe", "Interviewing");

    expect(api.updateApplication).toHaveBeenCalledWith("a1", { status: "INTERVIEWING" });
    expect(within(column(/^Interviewing/)).getByRole("button", { name: "Stripe" })).toHaveFocus();
  });

  it("goes to the card that took its place when Move to takes it off a filtered board, then the one before it, then the heading", async () => {
    const interviewing = (id: string, company_name: string, day: number) =>
      makeApplication({
        id,
        company_name,
        status: "INTERVIEWING",
        stage: "INTERVIEWING",
        application_date: `2026-10-${day}T00:00:00.000Z`,
      });
    api.listApplications.mockResolvedValue([
      interviewing("a1", "Stripe", 18),
      interviewing("a2", "Linear", 17),
      interviewing("a3", "Figma", 16),
    ]);
    api.updateApplication.mockReturnValue(new Promise<Application>(() => {}));
    renderPage();
    // The chart's Interviewing node filters the board to the applications there.
    fireEvent.click(await screen.findByRole("button", { name: /^Interviewing:/ }));

    await pickInMenu("Linear", "Offer");
    expect(within(column(/^Interviewing/)).getByRole("button", { name: "Figma" })).toHaveFocus();

    await pickInMenu("Figma", "Offer");
    expect(within(column(/^Interviewing/)).getByRole("button", { name: "Stripe" })).toHaveFocus();

    await pickInMenu("Stripe", "Offer");
    expect(screen.getByRole("heading", { level: 2, name: /^Interviewing/ })).toHaveFocus();
    expect(api.updateApplication).toHaveBeenCalledTimes(3);
  });

  it("goes back with an application's card when its Move to fails", async () => {
    let fail: (error: unknown) => void = () => undefined;
    api.updateApplication.mockReturnValue(new Promise<Application>((_resolve, reject) => (fail = reject)));
    renderPage();

    await pickInMenu("Stripe", "Interviewing");
    expect(within(column(/^Interviewing/)).getByRole("button", { name: "Stripe" })).toHaveFocus();

    await act(async () => fail(new Error("500")));

    await waitFor(() => expect(within(column(/^Applied/)).getByRole("button", { name: "Stripe" })).toHaveFocus());
    expect(mockShowSnackbar).toHaveBeenCalledWith(expect.stringMatching(/^Could not move Stripe/), "error");
  });

  it("leaves the focus where it went when a Move to fails later", async () => {
    let fail: (error: unknown) => void = () => undefined;
    api.updateApplication.mockReturnValue(new Promise<Application>((_resolve, reject) => (fail = reject)));
    renderPage();

    await pickInMenu("Stripe", "Interviewing");
    const toggle = screen.getByRole("button", { name: "Hide saved jobs" });
    toggle.focus();
    await act(async () => fail(new Error("500")));

    await waitFor(() => expect(within(column(/^Applied/)).getByRole("button", { name: "Stripe" })).toBeInTheDocument());
    expect(toggle).toHaveFocus();
  });

  it("goes to the card's title too when Move to keeps it in Closed", async () => {
    api.listApplications.mockResolvedValue([makeApplication({ status: "REJECTED", stage: "INTERVIEWING" })]);
    api.updateApplication.mockReturnValue(new Promise<Application>(() => {}));
    renderPage();

    await pickInMenu("Stripe", "Accepted");

    expect(within(column(/^Closed/)).getByRole("button", { name: "Stripe" })).toHaveFocus();
  });

  it("goes to the saved card after one removed from saved, or before the last one, then to Saved's toggle", async () => {
    api.listSavedJobs.mockResolvedValue([NOTION, saved("p2", "Figma"), saved("p3", "Ramp")]);
    jobs.unsavePosting.mockImplementation(async (postingId) => ({ postingId, state: {} as never }));
    renderPage();

    await pickInMenu("Figma", "Remove from saved");
    expect(within(column(/^Saved/)).getByRole("button", { name: "Ramp" })).toHaveFocus();

    await pickInMenu("Ramp", "Remove from saved");
    expect(within(column(/^Saved/)).getByRole("button", { name: "Notion" })).toHaveFocus();

    await pickInMenu("Notion", "Remove from saved");
    expect(within(column(/^Saved/)).getByRole("button", { name: "Hide saved jobs" })).toHaveFocus();
    expect(jobs.unsavePosting.mock.calls.map(([postingId]) => postingId)).toEqual(["p2", "p3", "p1"]);
  });
});
