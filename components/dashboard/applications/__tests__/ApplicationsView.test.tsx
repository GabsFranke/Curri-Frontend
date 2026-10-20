import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Application } from "@/lib/api/applications";
import { CvStatus, type CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { useApplications } from "@/hooks/useApplications";
import ApplicationsView from "../../views/ApplicationsView";

jest.mock("next/navigation", () => ({ useRouter: jest.fn(), usePathname: jest.fn(), useSearchParams: jest.fn() }));
jest.mock("@/hooks/useApplications", () => ({ useApplications: jest.fn() }));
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
jest.mock("../CVHeaderCard", () => ({
  __esModule: true,
  default: ({ cvId }: { cvId: string }) => <div data-testid="cv-header">{cvId}</div>,
}));

const PATH = "/dashboard/applications";

const makeApplication = (overrides: Partial<Application>): Application => ({
  id: "a",
  auth0_user_id: "u",
  cv_metadata_id: null,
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
  refresh: jest.fn(),
};

const renderView = (search = "", overrides: Partial<typeof hook> = {}) => {
  (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams(search));
  (useApplications as jest.Mock).mockReturnValue({ ...hook, ...overrides });
  return render(<ApplicationsView />);
};

/** The companies on the board, column by column. */
const boardCompanies = () =>
  screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);

beforeEach(() => {
  (useRouter as jest.Mock).mockReturnValue(router);
  (usePathname as jest.Mock).mockReturnValue(PATH);
  // jsdom lays nothing out: the chart's container is 800px wide.
  jest.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("ApplicationsView", () => {
  it("shows every application, the summary and the board, without a CV card", () => {
    renderView();

    expect(screen.getByRole("heading", { level: 1, name: "Applications" })).toBeInTheDocument();
    expect(screen.getByText("All your applications")).toBeInTheDocument();
    expect(boardCompanies()).toEqual(["Stripe", "Linear", "Vercel"]);
    expect(screen.queryByTestId("cv-header")).not.toBeInTheDocument();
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
    const search = screen.getByRole("textbox", { name: "Search applications" });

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
    renderView("application=a1");

    const drawer = screen.getByRole("dialog", { name: "Stripe" });
    fireEvent.click(within(drawer).getByRole("button", { name: "Close application details" }));

    expect(router.replace).toHaveBeenCalledWith(PATH, { scroll: false });
  });

  it("asks before deleting an application, then deletes it", async () => {
    const remove = jest.fn().mockResolvedValue(undefined);
    renderView("", { remove });

    fireEvent.click(screen.getByRole("button", { name: "More for Vercel" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    const dialog = screen.getByRole("dialog", { name: "Delete the application to Vercel?" });
    expect(remove).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith("a3"));
    expect(mockShowSnackbar).toHaveBeenCalledWith("Deleted the application to Vercel", "success");
  });

  it("invites the first application when there is none", () => {
    renderView("", { applications: [] });

    expect(screen.getByText("No applications yet")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: /^Applied/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Add application" })[1]);
    expect(screen.getByRole("dialog", { name: "Add application" })).toBeInTheDocument();
  });
});
