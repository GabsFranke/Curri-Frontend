import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import * as applicationsApi from "@/lib/api/applications";
import type { Application, CreateApplicationResult, SavedJob } from "@/lib/api/applications";
import ApplicationsView from "../../views/ApplicationsView";
import { SAVED_COLLAPSED_KEY } from "../board/SavedColumn";

/**
 * The page with its real hooks (`useApplications`, `useSavedJobs`) over a
 * mocked API: where focus is after a saved job is moved by keyboard.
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
}));
jest.mock("@/hooks/useCvList", () => ({
  CV_LIST_LIMIT: 100,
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
