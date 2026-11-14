import React from "react";
import { act, fireEvent, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { format, subDays } from "date-fns";
import type { Application, SavedJob } from "@/lib/api/applications";
import { CvStatus, type CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { useApplications, type PendingApplication } from "@/hooks/useApplications";
import { useSavedJobs } from "@/hooks/useSavedJobs";
import { SAVED_COLLAPSED_KEY } from "../board/SavedColumn";
import ApplicationsView from "../../views/ApplicationsView";

/**
 * The app theme (its tokens) around every render, as in the app, without
 * transitions. MUI keeps the page aria-hidden until the drawer's exit
 * transition ends, so a timed one made the focus and role queries below flaky
 * under load.
 */
const appTheme = createTheme(createAppTheme(), {
  transitions: {
    create: () => "none",
    duration: {
      shortest: 0,
      shorter: 0,
      short: 0,
      standard: 0,
      complex: 0,
      enteringScreen: 0,
      leavingScreen: 0,
    },
  },
});
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);

// Every test renders the whole page (board, list, drawers), which is slow under a full parallel run:
// this file took about 2 minutes there, and single tests passed 5 s.
jest.setTimeout(20_000);

// What needs attention depends on how old an application is, and the fixtures have fixed dates, so
// the file started failing the day they turned 21 days old. Only the date is frozen: the page's
// timers and promises run as in the app.
jest.useFakeTimers({
  now: new Date("2026-11-01T12:00:00.000Z"),
  doNotFake: [
    "hrtime",
    "nextTick",
    "performance",
    "queueMicrotask",
    "requestAnimationFrame",
    "cancelAnimationFrame",
    "requestIdleCallback",
    "cancelIdleCallback",
    "setImmediate",
    "clearImmediate",
    "setInterval",
    "clearInterval",
    "setTimeout",
    "clearTimeout",
  ],
});

const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

jest.mock("next/navigation", () => ({ useRouter: jest.fn(), usePathname: jest.fn(), useSearchParams: jest.fn() }));
jest.mock("@/hooks/useApplications", () => ({ useApplications: jest.fn() }));
jest.mock("@/hooks/useSavedJobs", () => ({ useSavedJobs: jest.fn() }));
jest.mock("@/hooks/useApplication", () => ({
  useApplication: () => ({ application: undefined, error: undefined, isLoading: true, refresh: jest.fn() }),
}));
const mockCvs: CvMetadata[] = [
  { id: "cv-1", auth0_user_id: "u", cv_name: "Frontend CV", status: CvStatus.FINALIZED, created_at: new Date(), updated_at: new Date() },
  { id: "cv-2", auth0_user_id: "u", cv_name: "Backend CV", status: CvStatus.DRAFT, created_at: new Date(), updated_at: new Date() },
];
jest.mock("@/hooks/useCvList", () => ({ useCvList: () => ({ data: mockCvs }) }));
const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));
jest.mock("@/hooks/useCvThumbnail", () => ({ useCvThumbnail: () => ({ thumbnailUrl: undefined }) }));
// The CV's card has its own tests: here it only says which CV it shows.
const mockCvMetadata = jest.fn();
jest.mock("../CVHeaderCard", () => ({
  __esModule: true,
  default: ({ cvId }: { cvId: string }) => <div data-testid="cv-header">{cvId}</div>,
  useCvMetadata: (cvId: string | null) => mockCvMetadata(cvId),
}));

const PATH = "/dashboard/applications";

/** An application id as the server makes them (a UUID): the URL names no other. */
const uuid = (tail: string) => `00000000-0000-4000-8000-${tail.padStart(12, "0")}`;

const makeApplication = (overrides: Partial<Application>): Application => ({
  id: "a",
  auth0_user_id: "u",
  cv_metadata_id: null,
  posting_id: null,
  company_name: "Company",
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

const APPLICATIONS = [
  makeApplication({ id: "a1", company_name: "Stripe", job_title: "Frontend Engineer", cv_metadata_id: "cv-1", cv: { id: "cv-1", cv_name: "Frontend CV" } }),
  makeApplication({ id: "a2", company_name: "Linear", status: "INTERVIEWING", stage: "INTERVIEWING" }),
  makeApplication({ id: "a3", company_name: "Vercel", status: "REJECTED", stage: "INTERVIEWING", cv_metadata_id: "cv-2", cv: { id: "cv-2", cv_name: "Backend CV" } }),
];

const router = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
const hook = {
  applications: APPLICATIONS,
  error: undefined,
  isLoading: false,
  isValidating: false,
  moveApplication: jest.fn().mockResolvedValue(true),
  create: jest.fn(),
  update: jest.fn(),
  remove: jest.fn().mockResolvedValue(undefined),
  bulk: jest.fn(),
  applyFromSaved: jest.fn().mockResolvedValue(true),
  pending: [] as PendingApplication[],
  refresh: jest.fn(),
};

const savedHook = {
  savedJobs: [] as SavedJob[],
  error: undefined as unknown,
  isLoading: false,
  unsave: jest.fn().mockResolvedValue(true),
  refresh: jest.fn(),
};

const renderView = (search = "", overrides: Partial<typeof hook> = {}, saved: Partial<typeof savedHook> = {}) => {
  (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams(search));
  (useApplications as jest.Mock).mockReturnValue({ ...hook, ...overrides });
  (useSavedJobs as jest.Mock).mockReturnValue({ ...savedHook, ...saved });
  return render(<ApplicationsView />);
};

/** The companies on the board, column by column. */
const boardCompanies = () =>
  screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);

/** The companies of the list, row by row (a row's first button is its company). */
const listCompanies = () =>
  within(screen.getByRole("table", { name: "Applications" }))
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("button")[0].textContent);

/** A row's checkbox, named with its company (and job title, when it has one). */
const checkbox = (company: string) => screen.getByRole("checkbox", { name: new RegExp(`^Select ${company}(,|$)`) });

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
  mockCvMetadata.mockReturnValue({ notFound: false });
  (useRouter as jest.Mock).mockReturnValue(router);
  (usePathname as jest.Mock).mockReturnValue(PATH);
  // jsdom lays nothing out: the chart's container is 800px wide.
  jest.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("ApplicationsView", () => {
  it("shows every application, the summary and the board, without a CV card or a caption", () => {
    renderView();

    expect(screen.getByRole("heading", { level: 1, name: "Applications" })).toBeInTheDocument();
    expect(screen.queryByText("All your applications")).not.toBeInTheDocument();
    expect(boardCompanies()).toEqual(["Stripe", "Linear", "Vercel"]);
    expect(screen.queryByTestId("cv-header")).not.toBeInTheDocument();
  });

  it("puts the slim toolbar right above the board, after the two panels", () => {
    renderView();

    const top = screen.getByRole("region", { name: "Job search summary" }).closest("[data-applications-top]") as HTMLElement;
    const search = screen.getByRole("searchbox", { name: "Search applications" });
    const board = screen.getByRole("region", { name: /^Applied/ });
    expect(top.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(search.compareDocumentPosition(board) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("button", { name: /^CV/ })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Show the applications as" })).toBeInTheDocument();
  });

  it("puts Needs attention next to the summary, with the board below them at full width", () => {
    renderView("", { applications: [{ ...APPLICATIONS[0], follow_up_date: "2000-01-01" }, ...APPLICATIONS.slice(1)] });

    const attention = screen.getByRole("region", { name: "Needs attention" });
    const summary = screen.getByRole("region", { name: "Job search summary" });
    // One row holds both, each in its own slot; the board is not in it and comes after it.
    const row = attention.parentElement?.parentElement as HTMLElement;
    expect(row).toHaveAttribute("data-applications-top");
    expect(summary.parentElement?.parentElement).toBe(row);
    const board = screen.getByRole("region", { name: /^Applied/ });
    expect(row).not.toContainElement(board);
    expect(row.compareDocumentPosition(board) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("keeps Needs attention in the grid when nothing needs it, saying so", () => {
    renderView();

    const attention = screen.getByRole("region", { name: "Needs attention" });
    expect(attention).toHaveTextContent("Nothing needs you right now.");
    const grid = attention.parentElement as HTMLElement;
    expect(Array.from(grid.children)).toEqual([attention, screen.getByRole("region", { name: "Job search summary" })]);
  });

  it("filters the chart and the board to the CV in the URL, and shows that CV's card", () => {
    renderView("cv=cv-1");

    expect(screen.getByTestId("cv-header")).toHaveTextContent("cv-1");
    expect(screen.getByText("Applications sent with Frontend CV")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^CV/ })).toHaveTextContent("CV: Frontend CV");
    expect(boardCompanies()).toEqual(["Stripe"]);
  });

  it("filters to the applications sent without a CV with ?cv=none", () => {
    renderView("cv=none");

    expect(screen.getByText("Applications sent without a CV")).toBeInTheDocument();
    expect(boardCompanies()).toEqual(["Linear"]);
    expect(screen.queryByTestId("cv-header")).not.toBeInTheDocument();
  });

  it("writes the CV filter to the URL, and takes it out for all CVs", () => {
    renderView("cv=none");

    fireEvent.click(screen.getByRole("button", { name: /^CV/ }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Backend CV" }));
    expect(router.replace).toHaveBeenLastCalledWith(`${PATH}?cv=cv-2`, { scroll: false });

    fireEvent.click(screen.getByRole("button", { name: /^CV/ }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "All CVs" }));
    expect(router.replace).toHaveBeenLastCalledWith(PATH, { scroll: false });
  });

  it("searches company, job title and CV name", () => {
    renderView();
    const search = screen.getByRole("searchbox", { name: "Search applications" });

    fireEvent.change(search, { target: { value: "frontend" } });
    expect(boardCompanies()).toEqual(["Stripe"]);

    fireEvent.change(search, { target: { value: "backend cv" } });
    expect(boardCompanies()).toEqual(["Vercel"]);
    expect(screen.getByText('All your applications, matching "backend cv"')).toBeInTheDocument();
  });

  it("filters the board, not the chart, to a chart node, with a pill that clears it", () => {
    renderView();

    fireEvent.click(screen.getByRole("button", { name: /^Interviews:/ }));

    expect(boardCompanies()).toEqual(["Linear", "Vercel"]);
    expect(screen.getByRole("button", { name: /^No reply yet:/ })).toBeInTheDocument();
    expect(screen.getByText("Chart: Interviews")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove the chart filter" }));
    expect(boardCompanies()).toEqual(["Stripe", "Linear", "Vercel"]);
    expect(screen.queryByText("Chart: Interviews")).not.toBeInTheDocument();
  });

  it("opens an application from its card with a new history entry", () => {
    renderView();

    fireEvent.click(screen.getByRole("button", { name: "Linear" }));

    expect(router.push).toHaveBeenCalledWith(`${PATH}?application=a2`, { scroll: false });
  });

  it("shows the application in the URL in the drawer, and closes it by replacing the entry", () => {
    const stripe = { ...APPLICATIONS[0], id: uuid("a1") };
    renderView(`application=${stripe.id}`, { applications: [stripe, ...APPLICATIONS.slice(1)] });

    const drawer = screen.getByRole("dialog", { name: "Frontend Engineer" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Close application details" }));

    expect(router.replace).toHaveBeenCalledWith(PATH, { scroll: false });
  });

  it("asks in a card's menu before deleting an application, then deletes it, with no dialog", async () => {
    const remove = jest.fn().mockResolvedValue(undefined);
    renderView("", { remove });

    fireEvent.click(screen.getByRole("button", { name: "More for Vercel" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    const confirm = within(screen.getByRole("menu")).getByRole("group", { name: "Delete the application to Vercel?" });
    expect(remove).not.toHaveBeenCalled();

    fireEvent.click(within(confirm).getByRole("menuitem", { name: "Delete" }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith("a3"));
    expect(mockShowSnackbar).toHaveBeenCalledWith("Deleted the application to Vercel", "success");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  describe("filtered to a deleted CV", () => {
    it("says so when the CV list does not have it, and shows all applications from there", () => {
      renderView("cv=cv-9");

      expect(screen.queryByTestId("cv-header")).not.toBeInTheDocument();
      expect(screen.getByText("This CV was deleted. Its applications are now under No CV.")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /^CV/ })).toHaveTextContent("CV: Deleted CV");
      expect(screen.getByText("Applications sent with a deleted CV")).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Show all applications" }));
      expect(router.replace).toHaveBeenCalledWith(PATH, { scroll: false });
    });

    it("says so when the server does not find it", () => {
      mockCvMetadata.mockReturnValue({ notFound: true });
      renderView("cv=cv-1");

      expect(mockCvMetadata).toHaveBeenCalledWith("cv-1");
      expect(screen.queryByTestId("cv-header")).not.toBeInTheDocument();
      expect(screen.getByText("This CV was deleted. Its applications are now under No CV.")).toBeInTheDocument();
    });

    it("is not said of a CV the server loaded, though the CV list does not have it yet", () => {
      mockCvMetadata.mockReturnValue({ cv: { id: "cv-9", cv_name: "Just made" }, notFound: false });
      renderView("cv=cv-9");

      expect(screen.getByTestId("cv-header")).toHaveTextContent("cv-9");
      expect(screen.queryByText("This CV was deleted. Its applications are now under No CV.")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: /^CV/ })).toHaveTextContent("CV: Just made");
    });

    it("does not offer it as the CV a new application was sent with", () => {
      renderView("cv=cv-9");

      fireEvent.click(screen.getAllByRole("button", { name: "Add application" })[0]);

      const dialog = screen.getByRole("dialog", { name: "Add application" });
      expect(within(dialog).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("No CV");
    });
  });

  it("starts a new application on the filtered CV", () => {
    renderView("cv=cv-2");

    fireEvent.click(screen.getAllByRole("button", { name: "Add application" })[0]);

    const dialog = screen.getByRole("dialog", { name: "Add application" });
    expect(within(dialog).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("Backend CV");
  });

  it("drops the chart filter when a new filter leaves its node empty", () => {
    renderView();
    fireEvent.click(screen.getByRole("button", { name: /^Interviews:/ }));
    expect(screen.getByText("Chart: Interviews")).toBeInTheDocument();

    // Stripe is still waiting for an answer: no interviews among the search's applications.
    fireEvent.change(screen.getByRole("searchbox", { name: "Search applications" }), { target: { value: "stripe" } });

    expect(screen.queryByText("Chart: Interviews")).not.toBeInTheDocument();
    expect(boardCompanies()).toEqual(["Stripe"]);
  });

  it("puts the focus back on the search after Clear search", () => {
    renderView();
    const search = screen.getByRole("searchbox", { name: "Search applications" });
    fireEvent.change(search, { target: { value: "stripe" } });

    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));

    expect(search).toHaveValue("");
    expect(search).toHaveFocus();
  });

  it("keeps the chart filter when its node still has applications", () => {
    renderView();
    fireEvent.click(screen.getByRole("button", { name: /^Interviews:/ }));

    fireEvent.change(screen.getByRole("searchbox", { name: "Search applications" }), { target: { value: "linear" } });

    expect(screen.getByText("Chart: Interviews")).toBeInTheDocument();
    expect(boardCompanies()).toEqual(["Linear"]);
  });

  it("goes back to close a drawer it opened, and puts focus back on the card", async () => {
    const linear = { ...APPLICATIONS[1], id: uuid("a2") };
    const view = renderView("", { applications: [APPLICATIONS[0], linear, APPLICATIONS[2]] });

    fireEvent.click(screen.getByRole("button", { name: "Linear" }));
    expect(router.push).toHaveBeenCalledWith(`${PATH}?application=${linear.id}`, { scroll: false });

    // The URL now has it.
    (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams(`application=${linear.id}`));
    view.rerender(<ApplicationsView />);
    const drawer = screen.getByRole("dialog", { name: "Linear" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Close application details" }));
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();

    // Back has removed it.
    (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams(""));
    view.rerender(<ApplicationsView />);
    // The page stays hidden from assistive technology until the drawer has slid out.
    expect(await screen.findByRole("button", { name: "Linear" }, { timeout: 5000 })).toHaveFocus();
  });

  it("closes the drawer of an id from the URL that no card has, focus on the page's title", async () => {
    const view = renderView(`application=${uuid("dead")}`);
    expect(screen.getByRole("dialog", { name: "Application details" })).toBeInTheDocument();

    (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams(""));
    expect(() => view.rerender(<ApplicationsView />)).not.toThrow();
    expect(await screen.findByRole("heading", { level: 1, name: "Applications" })).toHaveFocus();
  });

  it.each(["saved-jobs", "bulk", 'x"]'])("opens no drawer for ?application=%s, which names no application", (value) => {
    renderView(`application=${encodeURIComponent(value)}`);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Applications" })).toBeInTheDocument();
  });

  describe("as a list", () => {
    it("is chosen in the toolbar and kept in the URL, the board without it", () => {
      renderView();
      expect(screen.getByRole("button", { name: "Board" })).toHaveAttribute("aria-pressed", "true");

      fireEvent.click(screen.getByRole("button", { name: "List" }));
      expect(router.replace).toHaveBeenLastCalledWith(`${PATH}?view=list`, { scroll: false });

      renderView("view=list&cv=none");
      fireEvent.click(screen.getAllByRole("button", { name: "Board" })[1]);
      expect(router.replace).toHaveBeenLastCalledWith(`${PATH}?cv=none`, { scroll: false });
    });

    it("shows the applications as rows instead of the board", () => {
      renderView("view=list");

      expect(screen.getByRole("button", { name: "List" })).toHaveAttribute("aria-pressed", "true");
      expect(listCompanies()).toEqual(["Stripe", "Linear", "Vercel"]);
      expect(screen.queryByRole("region", { name: /^Applied/ })).not.toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Job search summary" })).toBeInTheDocument();
    });

    it("follows the toolbar's filters and the chart's", () => {
      renderView("view=list");

      fireEvent.click(screen.getByRole("button", { name: /^Interviews:/ }));
      expect(listCompanies()).toEqual(["Linear", "Vercel"]);

      fireEvent.change(screen.getByRole("searchbox", { name: "Search applications" }), { target: { value: "vercel" } });
      expect(listCompanies()).toEqual(["Vercel"]);
    });

    it("sorts by a column's header", () => {
      renderView("view=list");

      fireEvent.click(screen.getByRole("button", { name: "Company" }));

      expect(listCompanies()).toEqual(["Linear", "Stripe", "Vercel"]);
    });

    it("opens an application from its row", () => {
      renderView("view=list");

      fireEvent.click(screen.getByRole("button", { name: "Vercel" }));

      expect(router.push).toHaveBeenCalledWith(`${PATH}?view=list&application=a3`, { scroll: false });
    });

    it("selects every row shown from the header, and Escape clears them", () => {
      renderView("view=list");

      fireEvent.click(screen.getByRole("checkbox", { name: "Select every application shown" }));
      expect([checkbox("Stripe"), checkbox("Linear"), checkbox("Vercel")].every((box) => (box as HTMLInputElement).checked)).toBe(true);

      fireEvent.keyDown(checkbox("Linear"), { key: "Escape" });
      expect(checkbox("Linear")).not.toBeChecked();
      expect(checkbox("Stripe")).not.toBeChecked();
    });

    it("selects a range of rows with Shift, and leaves Escape in the search to the search", () => {
      renderView("view=list");

      fireEvent.click(checkbox("Stripe"));
      fireEvent.click(checkbox("Vercel"), { shiftKey: true });
      expect(checkbox("Linear")).toBeChecked();

      fireEvent.keyDown(screen.getByRole("searchbox", { name: "Search applications" }), { key: "Escape" });
      expect(checkbox("Linear")).toBeChecked();
    });

    describe("with rows selected", () => {
      const bar = () => screen.getByRole("toolbar", { name: "Selected applications" });

      const selectStripeAndLinear = () => {
        fireEvent.click(checkbox("Stripe"));
        fireEvent.click(checkbox("Linear"));
        expect(bar()).toHaveTextContent("2 selected");
      };

      const moveTo = (status: string) => {
        fireEvent.click(within(bar()).getByRole("button", { name: "Move to" }));
        fireEvent.click(screen.getByRole("menuitem", { name: status }));
      };

      it("moves them from the bar's menu, says so, and deselects them", async () => {
        const bulk = jest.fn().mockResolvedValue({ succeeded: ["a1", "a2"], failed: [], applications: [] });
        renderView("view=list", { bulk });
        selectStripeAndLinear();

        moveTo("Rejected");

        expect(bulk).toHaveBeenCalledWith({ action: "move", ids: ["a1", "a2"], status: "REJECTED" });
        await waitFor(() =>
          expect(mockShowSnackbar).toHaveBeenCalledWith("Moved 2 applications to Rejected", "success")
        );
        expect(screen.queryByRole("toolbar", { name: "Selected applications" })).not.toBeInTheDocument();
        expect(checkbox("Stripe")).not.toBeChecked();
        expect(screen.getByRole("heading", { level: 1, name: "Applications" })).toHaveFocus();
      });

      it("shows the request running and waits for it", async () => {
        let answer!: (value: unknown) => void;
        const bulk = jest.fn().mockReturnValue(new Promise((resolve) => (answer = resolve)));
        renderView("view=list", { bulk });
        selectStripeAndLinear();

        moveTo("Offer");

        expect(bar()).toHaveAttribute("aria-busy", "true");
        // The rows it moves wait for it; the others do not.
        expect(screen.getByRole("combobox", { name: "Status of Linear" })).toHaveAttribute("aria-disabled", "true");
        expect(screen.getByRole("combobox", { name: "Status of Vercel" })).not.toHaveAttribute("aria-disabled");
        expect(within(bar()).getByRole("button", { name: "Move to" })).toBeDisabled();
        expect(within(bar()).getByRole("button", { name: "Clear selection" })).toBeDisabled();
        fireEvent.keyDown(checkbox("Stripe"), { key: "Escape" });
        expect(checkbox("Stripe")).toBeChecked();

        answer({ succeeded: ["a1", "a2"], failed: [], applications: [] });
        await waitFor(() => expect(screen.queryByRole("toolbar", { name: "Selected applications" })).not.toBeInTheDocument());
        expect(screen.getByRole("combobox", { name: "Status of Linear" })).not.toHaveAttribute("aria-disabled");
      });

      it("keeps the rows that failed selected, and says how many could not be moved", async () => {
        const bulk = jest
          .fn()
          .mockResolvedValue({ succeeded: ["a1"], failed: [{ id: "a2", reason: "error" }], applications: [] });
        renderView("view=list", { bulk });
        selectStripeAndLinear();

        moveTo("Withdrawn");

        await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("1 moved, 1 could not be moved", "warning"));
        expect(checkbox("Stripe")).not.toBeChecked();
        expect(checkbox("Linear")).toBeChecked();
        expect(bar()).toHaveTextContent("1 selected");
        // Back on Move to, for a retry: not on the page's title.
        await waitFor(() => expect(within(bar()).getByRole("button", { name: "Move to" })).toHaveFocus());
      });

      it("says so when the request fails, and keeps them selected", async () => {
        const bulk = jest.fn().mockRejectedValue(new Error("500"));
        renderView("view=list", { bulk });
        selectStripeAndLinear();

        moveTo("Applied");

        await waitFor(() =>
          expect(mockShowSnackbar).toHaveBeenCalledWith("Could not move the 2 applications. Please try again.", "error")
        );
        expect(bar()).toHaveTextContent("2 selected");
        await waitFor(() => expect(within(bar()).getByRole("button", { name: "Move to" })).toHaveFocus());
      });

      it("asks in the bar before deleting them, naming the count, then deletes them", async () => {
        const bulk = jest.fn().mockResolvedValue({ succeeded: ["a1", "a2"], failed: [], applications: [] });
        renderView("view=list", { bulk });
        selectStripeAndLinear();

        fireEvent.click(within(bar()).getByRole("button", { name: "Delete" }));
        const confirm = within(bar()).getByRole("group", { name: "Delete 2 applications?" });
        expect(confirm).toHaveAccessibleDescription("Their history goes with them. You can't undo this.");
        expect(within(confirm).getByRole("button", { name: "Keep" })).toHaveFocus();
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect(bulk).not.toHaveBeenCalled();

        fireEvent.click(within(confirm).getByRole("button", { name: "Delete" }));

        expect(bulk).toHaveBeenCalledWith({ action: "delete", ids: ["a1", "a2"] });
        await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("Deleted 2 applications", "success"));
        await waitFor(() => expect(screen.queryByRole("toolbar", { name: "Selected applications" })).not.toBeInTheDocument());
        expect(screen.getByRole("heading", { level: 1, name: "Applications" })).toHaveFocus();
      });

      it("keeps them on the confirm's Keep, focus back on Delete", () => {
        const bulk = jest.fn();
        renderView("view=list", { bulk });
        selectStripeAndLinear();

        fireEvent.click(within(bar()).getByRole("button", { name: "Delete" }));
        fireEvent.click(within(bar()).getByRole("button", { name: "Keep" }));

        expect(bulk).not.toHaveBeenCalled();
        expect(within(bar()).queryByRole("group")).not.toBeInTheDocument();
        expect(within(bar()).getByRole("button", { name: "Delete" })).toHaveFocus();
        expect(bar()).toHaveTextContent("2 selected");
      });

      it("puts focus on the checkbox of the row toggled last when the bar's Clear takes the bar away", () => {
        renderView("view=list");
        selectStripeAndLinear();
        const clear = within(bar()).getByRole("button", { name: "Clear selection" });
        clear.focus();

        fireEvent.click(clear);

        expect(screen.queryByRole("toolbar", { name: "Selected applications" })).not.toBeInTheDocument();
        expect(checkbox("Linear")).toHaveFocus();
      });

      it("forgets the row toggled last once every row is chosen: a clear then puts focus on the title", () => {
        renderView("view=list");
        fireEvent.click(checkbox("Linear"));
        fireEvent.click(screen.getByRole("checkbox", { name: "Select every application shown" }));
        const clear = within(bar()).getByRole("button", { name: "Clear selection" });
        clear.focus();

        fireEvent.click(clear);

        expect(checkbox("Linear")).not.toHaveFocus();
        expect(screen.getByRole("heading", { level: 1, name: "Applications" })).toHaveFocus();
      });

      it("puts focus on the page's title when Escape in the bar clears rows chosen all at once", () => {
        renderView("view=list");
        fireEvent.click(screen.getByRole("checkbox", { name: "Select every application shown" }));
        const moveButton = within(bar()).getByRole("button", { name: "Move to" });
        moveButton.focus();

        fireEvent.keyDown(moveButton, { key: "Escape" });

        expect(screen.queryByRole("toolbar", { name: "Selected applications" })).not.toBeInTheDocument();
        expect(screen.getByRole("heading", { level: 1, name: "Applications" })).toHaveFocus();
      });

      it("closes only the bar's delete confirm on Escape in it, the rows staying selected", () => {
        renderView("view=list");
        selectStripeAndLinear();
        fireEvent.click(within(bar()).getByRole("button", { name: "Delete" }));
        const keep = within(bar()).getByRole("button", { name: "Keep" });

        fireEvent.keyDown(keep, { key: "Escape" });

        expect(within(bar()).queryByRole("group")).not.toBeInTheDocument();
        expect(bar()).toHaveTextContent("2 selected");
        expect(checkbox("Stripe")).toBeChecked();
        expect(checkbox("Linear")).toBeChecked();
      });

      it("clears them from the bar", () => {
        renderView("view=list");
        selectStripeAndLinear();

        fireEvent.click(within(bar()).getByRole("button", { name: "Clear selection" }));

        expect(checkbox("Stripe")).not.toBeChecked();
        expect(checkbox("Linear")).not.toBeChecked();
        expect(screen.queryByRole("toolbar", { name: "Selected applications" })).not.toBeInTheDocument();
      });
    });

    it("drops rows the filters hide from the selection", () => {
      renderView("view=list");
      fireEvent.click(checkbox("Stripe"));
      fireEvent.click(checkbox("Linear"));

      fireEvent.change(screen.getByRole("searchbox", { name: "Search applications" }), { target: { value: "linear" } });
      fireEvent.change(screen.getByRole("searchbox", { name: "Search applications" }), { target: { value: "" } });

      expect(checkbox("Linear")).toBeChecked();
      expect(checkbox("Stripe")).not.toBeChecked();
    });
  });

  it("shows what needs attention among the applications in scope, above the summary", () => {
    const applied = format(subDays(new Date(), 30), "yyyy-MM-dd");
    const figma = makeApplication({
      id: "a4",
      company_name: "Figma",
      application_date: `${applied}T00:00:00.000Z`,
      updated_at: `${applied}T09:00:00.000Z`,
    });
    renderView("", { applications: [...APPLICATIONS, figma] });

    const card = screen.getByRole("region", { name: "Needs attention" });
    const item = within(card).getByText("Figma").closest("li") as HTMLElement;
    expect(item).toHaveTextContent("No reply in 30 days");
    const summary = screen.getByRole("region", { name: "Job search summary" });
    expect(card.compareDocumentPosition(summary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    fireEvent.click(within(item).getByRole("button", { name: "Open" }));
    expect(router.push).toHaveBeenCalledWith(`${PATH}?application=a4`, { scroll: false });

    fireEvent.change(screen.getByRole("searchbox", { name: "Search applications" }), { target: { value: "linear" } });
    expect(screen.getByRole("region", { name: "Needs attention" })).toHaveTextContent("Nothing needs you right now.");
    expect(screen.getByText('All your applications, matching "linear"')).toBeInTheDocument();
  });

  describe("with saved jobs", () => {
    const makeSavedJob = (postingId: string, company: string, title: string): SavedJob => ({
      posting_id: postingId,
      title,
      company,
      location: "Remote",
      is_remote: true,
      url: `https://jobs.example.com/${postingId}`,
      saved_at: "2026-10-12T15:00:00.000Z",
      match_tier: null,
      match_overall: null,
      tailored_cv_id: null,
    });
    const NOTION = makeSavedJob("p1", "Notion", "Product Designer");
    const RAMP = makeSavedJob("p2", "Ramp", "Frontend Engineer");
    const SAVED = { savedJobs: [NOTION, RAMP] };

    const savedColumn = () => screen.queryByRole("region", { name: /^Saved/ });
    const savedCompanies = () =>
      within(savedColumn() as HTMLElement)
        .queryAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent);

    beforeAll(() => {
      // jsdom does not scroll; the keyboard sensor scrolls the picked card into view.
      Element.prototype.scrollIntoView = jest.fn();
    });

    beforeEach(() => {
      // The viewer kept the Saved column open (it starts open).
      window.localStorage.setItem(SAVED_COLLAPSED_KEY, "0");
    });

    it("starts the Saved column open, with its count, and folds it on request", () => {
      window.localStorage.clear();
      renderView("", {}, SAVED);

      expect(screen.getByRole("button", { name: "Hide saved jobs" })).toBeInTheDocument();
      expect(savedCompanies()).toEqual(["Notion", "Ramp"]);
      fireEvent.click(screen.getByRole("button", { name: "Hide saved jobs" }));
      expect(savedColumn()).toHaveTextContent("2");
      expect(within(savedColumn() as HTMLElement).queryByRole("article")).not.toBeInTheDocument();
    });

    it("shows them first on the board, but not in the chart, what needs attention or the list", () => {
      const view = renderView("", {}, SAVED);

      expect(savedCompanies()).toEqual(["Notion", "Ramp"]);
      expect(boardCompanies()).toEqual(["Notion", "Ramp", "Stripe", "Linear", "Vercel"]);
      expect(screen.getByRole("button", { name: /^Applications: 3 applications/ })).toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Needs attention" })).not.toHaveTextContent(/Notion|Ramp/);
      view.unmount();

      renderView("view=list", {}, SAVED);
      expect(savedColumn()).not.toBeInTheDocument();
      expect(listCompanies()).toEqual(["Stripe", "Linear", "Vercel"]);
    });

    it("hides the Saved column while the CV filter or the chart's node is set (a saved job has neither)", () => {
      const view = renderView("cv=none", {}, SAVED);
      expect(savedColumn()).not.toBeInTheDocument();
      view.unmount();

      renderView("", {}, SAVED);
      fireEvent.click(screen.getByRole("button", { name: /^Interviews:/ }));
      expect(savedColumn()).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Remove the chart filter" }));
      expect(savedCompanies()).toEqual(["Notion", "Ramp"]);
    });

    it("searches the saved jobs by company and job title", () => {
      renderView("", {}, SAVED);
      const search = screen.getByRole("searchbox", { name: "Search applications" });

      fireEvent.change(search, { target: { value: "designer" } });
      expect(savedCompanies()).toEqual(["Notion"]);

      fireEvent.change(search, { target: { value: "ramp" } });
      expect(savedCompanies()).toEqual(["Ramp"]);
    });

    it("leaves out a saved job the list has an application of, or one on its way to being one", () => {
      const pending: PendingApplication[] = [
        {
          posting_id: "p2",
          company_name: "Ramp",
          job_title: "Frontend Engineer",
          application_date: "2026-10-20",
          status: "APPLIED",
          stage: "APPLIED",
          follow_up_date: null,
          cv: null,
        },
      ];
      const made = makeApplication({ id: "a9", company_name: "Notion", posting_id: "p1" });
      const mercury = makeSavedJob("p3", "Mercury", "Product Engineer");
      renderView("", { applications: [...APPLICATIONS, made], pending }, { savedJobs: [NOTION, RAMP, mercury] });

      expect(savedCompanies()).toEqual(["Mercury"]);
      const applied = screen.getByRole("region", { name: /^Applied/ });
      expect(within(applied).getByRole("article", { name: "Ramp" })).toHaveAttribute("aria-busy", "true");
    });

    it("shows the board for saved jobs before the first application, with nothing to sum up", () => {
      renderView("", { applications: [] }, SAVED);

      expect(savedCompanies()).toEqual(["Notion", "Ramp"]);
      expect(screen.queryByText("No applications yet")).not.toBeInTheDocument();
      expect(screen.queryByRole("region", { name: "Job search summary" })).not.toBeInTheDocument();
    });

    it("keeps the toolbar over the empty list before the first application, so Board brings the saved jobs back", () => {
      renderView("view=list", { applications: [] }, SAVED);

      expect(screen.getByText("No applications yet")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Board" }));
      expect(router.replace).toHaveBeenLastCalledWith(PATH, { scroll: false });
    });

    it("keeps the toolbar over the empty state of a CV filter, so it can be cleared", () => {
      renderView("cv=none", { applications: [] }, SAVED);

      expect(screen.getByText("No applications yet")).toBeInTheDocument();
      expect(screen.getByRole("searchbox", { name: "Search applications" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /^CV/ })).toBeInTheDocument();
    });

    it("keeps the board, and a drag on it, when the first application comes", async () => {
      const applyFromSaved = jest.fn().mockResolvedValue(true);
      const view = renderView("", { applications: [], applyFromSaved }, SAVED);
      const column = savedColumn();
      screen.getByRole("button", { name: "Notion" }).focus();
      fireEvent.keyDown(document.activeElement as HTMLElement, { code: "Space", key: " " });
      await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

      (useApplications as jest.Mock).mockReturnValue({ ...hook, applyFromSaved, applications: [APPLICATIONS[0]] });
      view.rerender(<ApplicationsView />);

      expect(screen.getByRole("region", { name: "Job search summary" })).toBeInTheDocument();
      expect(savedColumn()).toBe(column);
      // Still carried: Closed shows its drop targets.
      expect(within(screen.getByRole("region", { name: /^Closed/ })).getByText("Accepted")).toBeInTheDocument();
      fireEvent.keyDown(document.activeElement as HTMLElement, { code: "ArrowRight", key: "ArrowRight" });
      fireEvent.keyDown(document.activeElement as HTMLElement, { code: "Enter", key: "Enter" });
      expect(applyFromSaved).toHaveBeenCalledWith(NOTION, "APPLIED", null);
    });

    it("shows the board before the first application while the saved jobs load, or with a retry when they failed", () => {
      // Folded by the viewer: the rail says it.
      window.localStorage.setItem(SAVED_COLLAPSED_KEY, "1");
      const view = renderView("", { applications: [] }, { savedJobs: [], isLoading: true });
      expect(savedColumn()).toBeInTheDocument();
      expect(screen.queryByText("No applications yet")).not.toBeInTheDocument();
      view.unmount();

      const refresh = jest.fn();
      renderView("", { applications: [] }, { savedJobs: [], error: new Error("500"), isLoading: true, refresh });
      expect(screen.getByRole("button", { name: "Show saved jobs" })).toBeInTheDocument();
      expect(within(savedColumn() as HTMLElement).getByRole("alert")).toHaveTextContent("Could not load your saved jobs.");
      fireEvent.click(
        within(savedColumn() as HTMLElement).getByRole("button", { name: "Could not load your saved jobs. Retry" })
      );
      expect(refresh).toHaveBeenCalledTimes(1);
      expect(screen.queryByText("No applications yet")).not.toBeInTheDocument();
    });

    it("opens a saved job in Jobs For You, in its Saved view", () => {
      renderView("", {}, SAVED);

      fireEvent.click(screen.getByRole("button", { name: "Notion" }));

      expect(router.push).toHaveBeenCalledWith("/dashboard/jobs-for-you?view=saved&job=p1");
    });

    it("removes a saved job from the saved jobs from its menu", () => {
      const unsave = jest.fn().mockResolvedValue(true);
      renderView("", {}, { ...SAVED, unsave });

      fireEvent.click(screen.getByRole("button", { name: "More for Ramp" }));
      fireEvent.click(screen.getByRole("menuitem", { name: "Remove from saved" }));

      expect(unsave).toHaveBeenCalledWith(RAMP);
    });

    it("makes a saved job dropped on a column an application there, sent with its tailored CV", async () => {
      const applyFromSaved = jest.fn().mockResolvedValue(true);
      const tailored = { ...NOTION, tailored_cv_id: "cv-2" };
      renderView("", { applyFromSaved }, { savedJobs: [tailored] });

      screen.getByRole("button", { name: "Notion" }).focus();
      fireEvent.keyDown(document.activeElement as HTMLElement, { code: "Space", key: " " });
      await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
      fireEvent.keyDown(document.activeElement as HTMLElement, { code: "ArrowRight", key: "ArrowRight" });
      fireEvent.keyDown(document.activeElement as HTMLElement, { code: "Enter", key: "Enter" });

      expect(applyFromSaved).toHaveBeenCalledWith(tailored, "APPLIED", { id: "cv-2", cv_name: "Backend CV" });
    });
  });

  describe("what needs attention", () => {
    const applied = format(subDays(new Date(), 30), "yyyy-MM-dd");
    const figma = makeApplication({
      id: uuid("a4"),
      company_name: "Figma",
      application_date: `${applied}T00:00:00.000Z`,
      created_at: `${applied}T09:00:00.000Z`,
      updated_at: `${applied}T09:00:00.000Z`,
    });
    const card = () => screen.queryByRole("region", { name: "Needs attention" });

    it("keeps focus on its own title when its last item is done, and says nothing needs you now", () => {
      const moveApplication = jest.fn().mockResolvedValue(true);
      const view = renderView("", { applications: [...APPLICATIONS, figma], moveApplication });

      fireEvent.click(within(card() as HTMLElement).getByRole("button", { name: "Mark rejected" }));
      expect(moveApplication).toHaveBeenCalledWith(figma.id, "REJECTED");
      (useApplications as jest.Mock).mockReturnValue({
        ...hook,
        moveApplication,
        applications: [...APPLICATIONS, { ...figma, status: "REJECTED" }],
      });
      view.rerender(<ApplicationsView />);

      expect(card()).toHaveTextContent("Nothing needs you right now.");
      expect(within(card() as HTMLElement).getByRole("heading", { name: "Needs attention" })).toHaveFocus();
    });

    it("puts focus back on an item's Open, without scrolling, when the drawer it opened closes", () => {
      const view = renderView("", { applications: [...APPLICATIONS, figma] });
      const open = within(card() as HTMLElement).getByRole("button", { name: "Open" });
      const focus = jest.spyOn(open, "focus");

      fireEvent.click(open);
      expect(router.push).toHaveBeenCalledWith(`${PATH}?application=${figma.id}`, { scroll: false });
      (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams(`application=${figma.id}`));
      view.rerender(<ApplicationsView />);
      fireEvent.click(
        within(screen.getByRole("dialog", { name: "Figma" })).getByRole("button", { name: "Close application details" })
      );
      (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams(""));
      view.rerender(<ApplicationsView />);

      // Not the application's card on the board.
      expect(open).toHaveFocus();
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    });
  });

  it("invites the first application when there is none", () => {
    renderView("", { applications: [] });

    expect(screen.getByText("No applications yet")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /^Applied/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Add application" })[1]);
    expect(screen.getByRole("dialog", { name: "Add application" })).toBeInTheDocument();
  });

  describe("Add application", () => {
    const addButton = () => screen.getAllByRole("button", { name: "Add application" })[0];

    it("opens the drawer's empty form, not a modal, and adds the application, then shows it there", async () => {
      const created = makeApplication({ id: uuid("a9"), company_name: "Ramp" });
      const create = jest.fn().mockResolvedValue(created);
      renderView("", { create });

      fireEvent.click(addButton());

      const panel = screen.getByRole("dialog", { name: "Add application" });
      // A panel on the right over the dimmed page.
      expect(document.querySelector(".MuiBackdrop-root")).not.toHaveClass("MuiBackdrop-invisible");
      expect(within(panel).getByRole("textbox", { name: "Company" })).toHaveValue("");
      expect(within(panel).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("No CV");

      fireEvent.change(within(panel).getByRole("textbox", { name: "Company" }), { target: { value: "Ramp" } });
      await act(async () => {
        fireEvent.click(within(panel).getByRole("button", { name: "Add application" }));
      });

      expect(create).toHaveBeenCalledWith(expect.objectContaining({ company_name: "Ramp", status: "APPLIED" }));
      expect(mockShowSnackbar).toHaveBeenCalledWith("Added Ramp", "success");
      expect(router.push).toHaveBeenCalledWith(`${PATH}?application=${created.id}`, { scroll: false });
    });

    it("stays open and says so when the application could not be added", async () => {
      const create = jest.fn().mockRejectedValue(new Error("500"));
      renderView("", { create });
      fireEvent.click(addButton());
      const panel = screen.getByRole("dialog", { name: "Add application" });

      fireEvent.change(within(panel).getByRole("textbox", { name: "Company" }), { target: { value: "Ramp" } });
      await act(async () => {
        fireEvent.click(within(panel).getByRole("button", { name: "Add application" }));
      });

      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not add the application. Please try again.", "error");
      expect(screen.getByRole("dialog", { name: "Add application" })).toBeInTheDocument();
    });

    it("closes on Cancel with focus back on Add application", async () => {
      renderView();
      fireEvent.click(addButton());

      fireEvent.click(within(screen.getByRole("dialog", { name: "Add application" })).getByRole("button", { name: "Cancel" }));

      await waitFor(() => expect(screen.queryByRole("dialog", { name: "Add application" })).not.toBeInTheDocument());
      expect(addButton()).toHaveFocus();
    });
  });
});
