import React from "react";
import { act, fireEvent, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import useSWR, { SWRConfig } from "swr";
import type { FeedItem, JobListing, JobState } from "@/types/jobs.types";
import ApplyPanel, { APPLIED_NOTICE_MS, type ApplyPanelProps } from "../components/ApplyPanel";
import { markApplied } from "@/lib/api/jobs";
import { createApplication, updateApplication } from "@/lib/api/applications";
import { fetcherCvs } from "@/lib/swrFetchers";
import { APPLICATIONS_KEY } from "@/hooks/useApplications";
import { SAVED_JOBS_KEY } from "@/hooks/useSavedJobs";

/** The app theme (its tokens) around every render, as in the app. */
const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));

// The panel mounts an MUI select in jsdom; a full parallel run is slower.
jest.setTimeout(15_000);

jest.mock("@/lib/api/jobs", () => ({ tailorPosting: jest.fn(), markApplied: jest.fn() }));
jest.mock("@/lib/api/applications", () => ({
  ...jest.requireActual("@/lib/api/applications"),
  createApplication: jest.fn(),
  updateApplication: jest.fn(),
}));
jest.mock("@/lib/swrFetchers", () => ({ fetcherCvs: jest.fn() }));

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

jest.mock("@/hooks/useTemplates", () => ({
  useTemplates: () => ({ templates: [{ id: "tpl-1", name: "Modern" }], isLoading: false, error: undefined }),
}));
jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ modelId: "m", provider: "openai" }) }));
jest.mock("@/store/uiStore", () => ({
  useUiStore: (selector: (state: unknown) => unknown) => selector({ setChatDrawerOpen: jest.fn() }),
}));
jest.mock("@/store/chatSessionStore", () => ({
  useChatSessionStore: (selector: (state: unknown) => unknown) =>
    selector({ createSessionWithInitialAction: jest.fn() }),
}));
jest.mock("@/store/chatContextStore", () => ({
  useChatContextStore: (selector: (state: unknown) => unknown) => selector({ addJobToContext: jest.fn(() => true) }),
}));
jest.mock("@/store/userSettingsStore", () => ({
  useUserSettingsStore: () => ({ modelGroup: "fast", fastModelId: "m", qualityModelId: "m" }),
}));

const mockMarkApplied = markApplied as jest.MockedFunction<typeof markApplied>;
const mockCreateApplication = createApplication as jest.MockedFunction<typeof createApplication>;
const mockUpdateApplication = updateApplication as jest.MockedFunction<typeof updateApplication>;

/** When the server made the application, and so marked the job applied. */
const CREATED_AT = "2026-10-20T12:00:00.000Z";

/**
 * `POST /applications` as the server answers it: a new application (201)
 * sent with that CV (or none), or with `created` false the one the posting
 * had (200).
 */
const recorded = (cvId: string | null, created = true) => ({
  application: { id: "app-1", cv_metadata_id: cvId, created_at: CREATED_AT } as never,
  created,
});
const mockFetcherCvs = fetcherCvs as jest.MockedFunction<typeof fetcherCvs>;

const FOUND_AT = "2026-10-01T00:00:00.000Z";

const makeState = (overrides: Partial<JobState> = {}): JobState => ({
  firstFoundAt: FOUND_AT,
  lastFoundAt: FOUND_AT,
  seenAt: null,
  savedAt: null,
  hiddenAt: null,
  appliedAt: null,
  tailoredCvId: null,
  ...overrides,
});

const makeItem = (overrides: { job?: Partial<JobListing>; state?: Partial<JobState> } = {}): FeedItem => ({
  postingId: "posting-1",
  job: {
    id: "ext-1",
    source: "jsearch",
    title: "Data Engineer",
    company: "Globex",
    description: "Pipelines",
    url: "https://jobs.example.com/1",
    location: "Remote",
    postedDate: FOUND_AT,
    ...overrides.job,
  },
  state: makeState(overrides.state),
  isNew: false,
  isStale: false,
  providerLastSeenAt: FOUND_AT,
  match: null,
  scoreOutdated: false,
  outdatedReason: null,
  scorable: true,
});

const cvRow = (id: string, name: string, jobPostUrl?: string) => ({
  id,
  auth0_user_id: "user-1",
  cv_name: name,
  job_post_url: jobPostUrl,
  created_at: new Date("2026-01-01"),
  updated_at: new Date("2026-01-01"),
});

const apiError = (statusCode: number, message: unknown) => ({
  name: "ApiError",
  message: "[object Object]",
  statusCode,
  errorData: { statusCode, message },
});

const APPLIED_STATE = makeState({ appliedAt: "2026-10-08T10:00:00.000Z" });

const TODAY = expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/);
const TRACKED = "The application is tracked in Applications. Retry to mark this job as applied.";

function renderPanel(props: Partial<ApplyPanelProps> = {}) {
  const allProps: ApplyPanelProps = { item: makeItem(), onClose: jest.fn(), onApplied: jest.fn(), ...props };
  const onOuterKeyDown = jest.fn();
  const view = render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      {/* Stands in for the drawer, which closes on an Escape that reaches it. */}
      <div onKeyDown={onOuterKeyDown}>
        <ApplyPanel {...allProps} />
      </div>
    </SWRConfig>
  );
  return { ...allProps, onOuterKeyDown, ...view };
}

const panel = () => screen.getByRole("group", { name: "Did you apply?" });
const sentWith = () => within(panel()).findByRole("combobox", { name: "Sent with" });
const yes = () => within(panel()).getByRole("button", { name: "Yes, I applied" });

/** Chooses an option of an MUI select (a listbox, not a native select). */
const choose = (select: HTMLElement, option: string) => {
  fireEvent.mouseDown(select);
  fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: option }));
};

beforeEach(() => {
  jest.clearAllMocks();
  mockFetcherCvs.mockResolvedValue([]);
});

describe("ApplyPanel", () => {
  it("asks Did you apply? with the job title, and takes focus without being a dialog when Apply opened it", async () => {
    const onAutoFocused = jest.fn();
    renderPanel({ autoFocus: true, onAutoFocused });
    expect(panel()).toHaveFocus();
    expect(onAutoFocused).toHaveBeenCalledTimes(1);
    expect(within(panel()).getByText("Data Engineer")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(within(panel()).getByRole("button", { name: "Not yet" })).toBeInTheDocument();
    expect(within(panel()).getByRole("button", { name: "Close" })).toBeInTheDocument();
    await waitFor(() => expect(mockFetcherCvs).toHaveBeenCalled());
  });

  it("records the job's application with the chosen CV, which marks the job applied, then says so and closes", async () => {
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV"), cvRow("cv-2", "Globex CV", "https://jobs.example.com/1")] as never);
    mockCreateApplication.mockResolvedValue(recorded("cv-1"));
    const { item, onApplied, onClose } = renderPanel();

    const select = await sentWith();
    // The CV linked to this job's URL is preselected.
    await waitFor(() => expect(select).toHaveTextContent("Globex CV"));
    choose(select, "Main CV");
    fireEvent.click(yes());

    expect(await screen.findByText("Marked as applied")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Marked as applied");
    // The posting gives the company, job title and URL.
    expect(mockCreateApplication).toHaveBeenCalledWith({
      posting_id: "posting-1",
      application_date: TODAY,
      status: "APPLIED",
      cv_id: "cv-1",
    });
    // The new application marked the job applied on the server: no second request.
    expect(mockMarkApplied).not.toHaveBeenCalled();
    expect(onApplied).toHaveBeenCalledWith(item, { ...item.state, appliedAt: CREATED_AT });
    expect(mockShowSnackbar).not.toHaveBeenCalled();
    // The confirmation shows for a moment before the panel closes.
    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1), { timeout: APPLIED_NOTICE_MS + 1500 });
  });

  it("marks the job applied once the server answers with the application the posting had", async () => {
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV", "https://jobs.example.com/1")] as never);
    mockCreateApplication.mockResolvedValue(recorded("cv-1", false));
    mockMarkApplied.mockResolvedValue({ postingId: "posting-1", state: APPLIED_STATE });
    const { item, onApplied } = renderPanel();

    await waitFor(async () => expect(await sentWith()).toHaveTextContent("Main CV"));
    fireEvent.click(yes());

    expect(await screen.findByText("Marked as applied")).toBeInTheDocument();
    expect(mockMarkApplied).toHaveBeenCalledWith("posting-1");
    expect(mockCreateApplication.mock.invocationCallOrder[0]).toBeLessThan(mockMarkApplied.mock.invocationCallOrder[0]);
    expect(onApplied).toHaveBeenCalledWith(item, APPLIED_STATE);
  });

  it("preselects the CV tailored for this job over one that only links its URL", async () => {
    mockFetcherCvs.mockResolvedValue([
      cvRow("cv-linked", "Linked CV", "https://jobs.example.com/1"),
      cvRow("cv-tailored", "Tailored CV"),
    ] as never);
    renderPanel({ item: makeItem({ state: { tailoredCvId: "cv-tailored" } }) });

    const select = await sentWith();
    await waitFor(() => expect(select).toHaveTextContent("Tailored CV"));
  });

  it("defaults to No CV without a preferred CV, and then records the application without one", async () => {
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV")] as never);
    mockCreateApplication.mockResolvedValue(recorded(null));
    const { onApplied } = renderPanel();

    const select = await sentWith();
    await waitFor(() => expect(select).toHaveTextContent("No CV"));
    fireEvent.mouseDown(select);
    expect(within(screen.getByRole("listbox")).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "No CV",
      "Main CV",
    ]);
    fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });

    fireEvent.click(yes());
    expect(await screen.findByText("Marked as applied")).toBeInTheDocument();
    expect(mockCreateApplication).toHaveBeenCalledWith({ posting_id: "posting-1", application_date: TODAY, status: "APPLIED" });
    expect(mockMarkApplied).not.toHaveBeenCalled();
    expect(onApplied).toHaveBeenCalledTimes(1);
  });

  it("keeps the posting's application when marking applied fails, and a retry only marks the job", async () => {
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV", "https://jobs.example.com/1")] as never);
    mockCreateApplication.mockResolvedValue(recorded("cv-1", false));
    mockMarkApplied
      .mockRejectedValueOnce(apiError(500, "Server error"))
      .mockResolvedValueOnce({ postingId: "posting-1", state: APPLIED_STATE });
    const { onApplied, onClose } = renderPanel();

    await waitFor(async () => expect(await sentWith()).toHaveTextContent("Main CV"));
    fireEvent.click(yes());

    // Inline, never in a snackbar or a dialog, and never the server's text.
    expect(await within(panel()).findByRole("alert")).toHaveTextContent("Could not mark this job as applied. Please try again.");
    expect(within(panel()).getByText(TRACKED)).toBeInTheDocument();
    expect(within(panel()).getByRole("combobox", { name: "Sent with" })).toHaveAttribute("aria-disabled", "true");
    expect(mockShowSnackbar).not.toHaveBeenCalled();
    expect(onApplied).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();

    await waitFor(() => expect(yes()).toBeEnabled());
    fireEvent.click(yes());

    expect(await screen.findByText("Marked as applied")).toBeInTheDocument();
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
    expect(mockMarkApplied).toHaveBeenCalledTimes(2);
    expect(onApplied).toHaveBeenCalledTimes(1);
  });

  it("shows a failed recording inline, marks nothing, and Not yet closes without recording", async () => {
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV", "https://jobs.example.com/1")] as never);
    mockCreateApplication.mockRejectedValue(apiError(500, "Server error"));
    const { onClose } = renderPanel();

    await waitFor(async () => expect(await sentWith()).toHaveTextContent("Main CV"));
    fireEvent.click(yes());

    expect(await within(panel()).findByRole("alert")).toHaveTextContent("Could not track this application. Please try again.");
    expect(within(panel()).queryByText(TRACKED)).not.toBeInTheDocument();
    expect(mockMarkApplied).not.toHaveBeenCalled();

    await waitFor(() => expect(within(panel()).getByRole("button", { name: "Not yet" })).toBeEnabled());
    fireEvent.click(within(panel()).getByRole("button", { name: "Not yet" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
  });

  it("records the application without a CV when the user has none, and a retry after a failed mark only marks the job", async () => {
    // The posting had its application already: the panel marks the job itself.
    mockCreateApplication.mockResolvedValue(recorded(null, false));
    mockMarkApplied
      .mockRejectedValueOnce(apiError(500, "Server error"))
      .mockResolvedValueOnce({ postingId: "posting-1", state: APPLIED_STATE });
    const onTracked = jest.fn();
    const { onApplied } = renderPanel({ onTracked });

    await within(panel()).findByRole("button", { name: "Tailor a CV for this job" });
    fireEvent.click(yes());
    expect(await within(panel()).findByRole("alert")).toHaveTextContent("Could not mark this job as applied. Please try again.");
    expect(mockCreateApplication).toHaveBeenCalledWith({ posting_id: "posting-1", application_date: TODAY, status: "APPLIED" });
    // Recorded without a CV.
    expect(onTracked).toHaveBeenCalledWith("");
    expect(within(panel()).getByText(TRACKED)).toBeInTheDocument();
    expect(onApplied).not.toHaveBeenCalled();

    await waitFor(() => expect(yes()).toBeEnabled());
    fireEvent.click(yes());
    expect(await screen.findByText("Marked as applied")).toBeInTheDocument();
    expect(mockMarkApplied).toHaveBeenCalledTimes(2);
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
    expect(onApplied).toHaveBeenCalledTimes(1);
  });

  it("only marks the job for an application already recorded without a CV", async () => {
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV", "https://jobs.example.com/1")] as never);
    mockMarkApplied.mockResolvedValue({ postingId: "posting-1", state: APPLIED_STATE });
    renderPanel({ trackedCvId: "" });

    expect(within(panel()).getByText(TRACKED)).toBeInTheDocument();
    const select = await sentWith();
    await waitFor(() => expect(select).toHaveTextContent("No CV"));
    expect(select).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(yes());

    expect(await screen.findByText("Marked as applied")).toBeInTheDocument();
    expect(mockCreateApplication).not.toHaveBeenCalled();
    expect(mockMarkApplied).toHaveBeenCalledTimes(1);
  });

  it("ignores Escape, Close and Not yet while it records, and keeps Escape from the drawer", async () => {
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV", "https://jobs.example.com/1")] as never);
    let finish: () => void = () => undefined;
    mockCreateApplication.mockReturnValue(new Promise((resolve) => (finish = () => resolve(recorded("cv-1")))));
    const { onClose, onOuterKeyDown } = renderPanel();

    await waitFor(async () => expect(await sentWith()).toHaveTextContent("Main CV"));
    fireEvent.click(yes());
    await waitFor(() => expect(yes()).toBeDisabled());
    fireEvent.keyDown(panel(), { key: "Escape" });
    expect(within(panel()).getByRole("button", { name: "Close" })).toBeDisabled();
    expect(within(panel()).getByRole("button", { name: "Not yet" })).toBeDisabled();
    expect(within(panel()).getByRole("combobox", { name: "Sent with" })).toHaveAttribute("aria-disabled", "true");
    expect(onClose).not.toHaveBeenCalled();
    expect(onOuterKeyDown).not.toHaveBeenCalled();

    await act(async () => finish());
    expect(await screen.findByText("Marked as applied")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("reloads the CV list after recording an application, keeping the list on screen meanwhile", async () => {
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV", "https://jobs.example.com/1")] as never);
    // The question stays on screen: the posting's application was there, and marking its job fails.
    mockCreateApplication.mockResolvedValue(recorded("cv-1", false));
    mockMarkApplied.mockRejectedValue(apiError(500, "Server error"));
    renderPanel();

    await waitFor(async () => expect(await sentWith()).toHaveTextContent("Main CV"));
    const loads = mockFetcherCvs.mock.calls.length;
    fireEvent.click(yes());
    await waitFor(() => expect(mockFetcherCvs.mock.calls.length).toBeGreaterThan(loads));
    expect(within(panel()).queryByText("Loading your CVs...")).not.toBeInTheDocument();
    expect(within(panel()).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("Main CV");
  });

  it("reloads the applications and the saved jobs after recording an application", async () => {
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV", "https://jobs.example.com/1")] as never);
    mockCreateApplication.mockResolvedValue(recorded("cv-1"));
    const loadApplications = jest.fn().mockResolvedValue([]);
    const loadSaved = jest.fn().mockResolvedValue([]);
    const ApplicationsList = () => {
      useSWR(APPLICATIONS_KEY, loadApplications);
      useSWR(SAVED_JOBS_KEY, loadSaved);
      return null;
    };
    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <ApplicationsList />
        <ApplyPanel item={makeItem()} onClose={jest.fn()} />
      </SWRConfig>
    );

    await waitFor(async () => expect(await sentWith()).toHaveTextContent("Main CV"));
    await waitFor(() => expect(loadApplications).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(loadSaved).toHaveBeenCalledTimes(1));
    fireEvent.click(yes());
    await waitFor(() => expect(loadApplications).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(loadSaved).toHaveBeenCalledTimes(2));
  });

  it("moves the posting's application the server already had to the CV chosen here, and keeps that CV", async () => {
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV", "https://jobs.example.com/1"), cvRow("cv-2", "Other CV")] as never);
    // The posting's application was there already, sent with another CV.
    mockCreateApplication.mockResolvedValue(recorded("cv-2", false));
    mockUpdateApplication.mockResolvedValue(recorded("cv-1").application);
    mockMarkApplied.mockRejectedValue(apiError(500, "Server error"));
    const onTracked = jest.fn();
    renderPanel({ onTracked });

    await waitFor(async () => expect(await sentWith()).toHaveTextContent("Main CV"));
    fireEvent.click(yes());

    expect(await within(panel()).findByRole("alert")).toHaveTextContent("Could not mark this job as applied. Please try again.");
    expect(mockUpdateApplication).toHaveBeenCalledWith("app-1", { cv_id: "cv-1" });
    expect(onTracked).toHaveBeenCalledWith("cv-1");
    expect(within(panel()).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("Main CV");
  });

  it("keeps the CV of the posting's application the server already had when No CV is chosen", async () => {
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV"), cvRow("cv-2", "Other CV")] as never);
    mockCreateApplication.mockResolvedValue(recorded("cv-2", false));
    mockMarkApplied.mockRejectedValue(apiError(500, "Server error"));
    const onTracked = jest.fn();
    renderPanel({ onTracked });

    await waitFor(async () => expect(await sentWith()).toHaveTextContent("No CV"));
    fireEvent.click(yes());

    expect(await within(panel()).findByRole("alert")).toBeInTheDocument();
    expect(mockUpdateApplication).not.toHaveBeenCalled();
    // What the server has: the application's own CV.
    expect(onTracked).toHaveBeenCalledWith("cv-2");
    expect(within(panel()).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("Other CV");
  });

  it("keeps the application as the server has it when switching its CV fails, still marks the job, and says so", async () => {
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV", "https://jobs.example.com/1"), cvRow("cv-2", "Other CV")] as never);
    mockCreateApplication.mockResolvedValue(recorded("cv-2", false));
    mockUpdateApplication.mockRejectedValue(apiError(500, "Server error"));
    mockMarkApplied.mockResolvedValue({ postingId: "posting-1", state: APPLIED_STATE });
    const onTracked = jest.fn();
    const { onApplied } = renderPanel({ onTracked });

    await waitFor(async () => expect(await sentWith()).toHaveTextContent("Main CV"));
    fireEvent.click(yes());

    expect(await screen.findByText("Marked as applied")).toBeInTheDocument();
    expect(mockUpdateApplication).toHaveBeenCalledWith("app-1", { cv_id: "cv-1" });
    // What the server has: the application's own CV.
    expect(onTracked).toHaveBeenCalledWith("cv-2");
    expect(mockMarkApplied).toHaveBeenCalledTimes(1);
    expect(onApplied).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      "Tracked with Other CV; could not switch it to Main CV. Change it in Applications.",
      "warning"
    );
  });

  it("says no CV when the application it could not switch had none", async () => {
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV", "https://jobs.example.com/1")] as never);
    mockCreateApplication.mockResolvedValue(recorded(null, false));
    mockUpdateApplication.mockRejectedValue(apiError(500, "Server error"));
    mockMarkApplied.mockResolvedValue({ postingId: "posting-1", state: APPLIED_STATE });
    renderPanel();

    await waitFor(async () => expect(await sentWith()).toHaveTextContent("Main CV"));
    fireEvent.click(yes());

    expect(await screen.findByText("Marked as applied")).toBeInTheDocument();
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      "Tracked with no CV; could not switch it to Main CV. Change it in Applications.",
      "warning"
    );
  });

  it("leaves the feeds to the caller when the job is marked applied", async () => {
    mockCreateApplication.mockResolvedValue(recorded(null));
    const loadFeed = jest.fn().mockResolvedValue({ items: [], total: 0 });
    const Feed = () => {
      useSWR(["jobs-feed", "{}"], loadFeed);
      return null;
    };
    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <Feed />
        <ApplyPanel item={makeItem()} onClose={jest.fn()} />
      </SWRConfig>
    );

    await within(panel()).findByRole("button", { name: "Tailor a CV for this job" });
    await waitFor(() => expect(loadFeed).toHaveBeenCalledTimes(1));
    fireEvent.click(yes());

    expect(await screen.findByText("Marked as applied")).toBeInTheDocument();
    await act(async () => undefined);
    expect(loadFeed).toHaveBeenCalledTimes(1);
  });

  it("loads the Jobs For You feeds and the job's details again when marking fails after the application was recorded", async () => {
    mockCreateApplication.mockResolvedValue(recorded(null, false));
    mockMarkApplied.mockRejectedValue(apiError(500, "Server error"));
    const loadFeed = jest.fn().mockResolvedValue({ items: [], total: 0 });
    const loadDetail = jest.fn().mockResolvedValue(makeItem());
    const loadOtherDetail = jest.fn().mockResolvedValue(makeItem());
    const Feed = () => {
      useSWR(["jobs-feed", "{}"], loadFeed);
      useSWR(["jobs-posting", "posting-1"], loadDetail);
      useSWR(["jobs-posting", "posting-2"], loadOtherDetail);
      return null;
    };
    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <Feed />
        <ApplyPanel item={makeItem()} onClose={jest.fn()} />
      </SWRConfig>
    );

    await within(panel()).findByRole("button", { name: "Tailor a CV for this job" });
    await waitFor(() => expect(loadFeed).toHaveBeenCalledTimes(1));
    fireEvent.click(yes());

    expect(await within(panel()).findByRole("alert")).toHaveTextContent("Could not mark this job as applied. Please try again.");
    await waitFor(() => expect(loadFeed).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(loadDetail).toHaveBeenCalledTimes(2));
    expect(loadOtherDetail).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape without letting it reach the drawer around it, and on its close button", () => {
    const { onClose, onOuterKeyDown } = renderPanel();

    fireEvent.keyDown(panel(), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOuterKeyDown).not.toHaveBeenCalled();

    fireEvent.click(within(panel()).getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("offers Tailor a CV for this job instead of the CV select when the user has no CV", async () => {
    mockMarkApplied.mockResolvedValue({ postingId: "posting-1", state: APPLIED_STATE });
    renderPanel();

    const tailor = await within(panel()).findByRole("button", { name: "Tailor a CV for this job" });
    expect(within(panel()).queryByRole("combobox")).not.toBeInTheDocument();
    fireEvent.click(tailor);
    expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/new?postingId=posting-1");
    expect(mockCreateApplication).not.toHaveBeenCalled();
    expect(mockMarkApplied).not.toHaveBeenCalled();
  });

  it("says when the CVs are loading or could not load, and can still record the application without one", async () => {
    let failCvs: (error: unknown) => void = () => undefined;
    mockFetcherCvs.mockReturnValue(new Promise((_resolve, reject) => (failCvs = reject)));
    mockCreateApplication.mockResolvedValue(recorded(null));
    renderPanel();

    expect(within(panel()).getByText("Loading your CVs...")).toBeInTheDocument();
    expect(yes()).toBeDisabled();

    failCvs(apiError(500, "boom"));
    expect(await within(panel()).findByText("Could not load your CVs. You can still mark the job as applied.")).toBeInTheDocument();
    fireEvent.click(yes());
    expect(await screen.findByText("Marked as applied")).toBeInTheDocument();
    expect(mockCreateApplication).toHaveBeenCalledWith({ posting_id: "posting-1", application_date: TODAY, status: "APPLIED" });
  });

  it("confirms instead of asking for a job already marked applied, then closes", async () => {
    const { onClose } = renderPanel({ applied: true });
    expect(panel()).toHaveTextContent("Marked as applied");
    expect(within(panel()).queryByRole("button", { name: "Yes, I applied" })).not.toBeInTheDocument();
    expect(within(panel()).queryByRole("combobox")).not.toBeInTheDocument();
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1), { timeout: APPLIED_NOTICE_MS + 1500 });
    expect(mockMarkApplied).not.toHaveBeenCalled();
  });

  it("leaves focus alone when it shows again without autoFocus", () => {
    const outside = document.createElement("button");
    document.body.appendChild(outside);
    outside.focus();
    renderPanel();
    expect(outside).toHaveFocus();
    outside.remove();
  });

  it("reports the CV it recorded the application on, and with a recorded one only marks the job", async () => {
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV", "https://jobs.example.com/1")] as never);
    mockCreateApplication.mockResolvedValue(recorded("cv-1", false));
    mockMarkApplied.mockRejectedValue(apiError(500, "Server error"));
    const onTracked = jest.fn();
    const first = renderPanel({ onTracked });

    await waitFor(async () => expect(await sentWith()).toHaveTextContent("Main CV"));
    fireEvent.click(yes());
    expect(await within(panel()).findByRole("alert")).toBeInTheDocument();
    expect(onTracked).toHaveBeenCalledWith("cv-1");
    first.unmount();

    // Shown again with the CV the caller kept: no second application.
    mockMarkApplied.mockResolvedValue({ postingId: "posting-1", state: APPLIED_STATE });
    renderPanel({ trackedCvId: "cv-1" });
    expect(within(panel()).getByText(TRACKED)).toBeInTheDocument();
    await waitFor(async () => expect(await sentWith()).toHaveTextContent("Main CV"));
    expect(within(panel()).getByRole("combobox", { name: "Sent with" })).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(yes());
    expect(await screen.findByText("Marked as applied")).toBeInTheDocument();
    expect(mockCreateApplication).toHaveBeenCalledTimes(1);
    expect(mockMarkApplied).toHaveBeenCalledTimes(2);
  });
});
