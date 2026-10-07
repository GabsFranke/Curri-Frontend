import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SWRConfig } from "swr";
import type { JobListing, TailorCvResponse } from "@/types/jobs.types";
import TailorCvDialog from "../components/TailorCvDialog";
import { tailorCv } from "@/lib/api/jobs";
import { fetcherCvs } from "@/lib/swrFetchers";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));

jest.mock("@/lib/api/jobs", () => ({ tailorCv: jest.fn() }));
jest.mock("@/lib/swrFetchers", () => ({ fetcherCvs: jest.fn() }));

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

jest.mock("@/hooks/useTemplates", () => ({
  useTemplates: () => ({
    templates: [
      { id: "tpl-1", name: "Modern" },
      { id: "tpl-2", name: "Classic" },
    ],
    isLoading: false,
    error: undefined,
  }),
}));

jest.mock("@/hooks/useActiveModel", () => ({
  useActiveModel: () => ({ modelId: "model-q", provider: "anthropic" }),
}));

const mockSetChatDrawerOpen = jest.fn();
const mockCreateSession = jest.fn();
const mockAddJobToContext = jest.fn();
jest.mock("@/store/uiStore", () => ({
  useUiStore: (selector: (state: unknown) => unknown) => selector({ setChatDrawerOpen: mockSetChatDrawerOpen }),
}));
jest.mock("@/store/chatSessionStore", () => ({
  useChatSessionStore: (selector: (state: unknown) => unknown) =>
    selector({ createSessionWithInitialAction: mockCreateSession }),
}));
jest.mock("@/store/chatContextStore", () => ({
  useChatContextStore: (selector: (state: unknown) => unknown) => selector({ addJobToContext: mockAddJobToContext }),
}));
jest.mock("@/store/userSettingsStore", () => ({
  useUserSettingsStore: () => ({ modelGroup: "quality", fastModelId: "model-f", qualityModelId: "model-q" }),
}));

const mockTailorCv = tailorCv as jest.MockedFunction<typeof tailorCv>;
const mockFetcherCvs = fetcherCvs as jest.MockedFunction<typeof fetcherCvs>;

const makeJob = (id: string): JobListing => ({
  id,
  source: "jsearch",
  title: "Senior Frontend Engineer",
  company: "Acme",
  description: "Build <b>things</b>",
  url: `https://jobs.example.com/${id}`,
  location: "Berlin",
  postedDate: "2026-10-01T00:00:00.000Z",
});

const makeResult = (cvId: string, job: JobListing, created = true): TailorCvResponse => ({
  cvId,
  cvName: `${job.title} at ${job.company}`,
  created,
  job: {
    jobTitle: job.title,
    companyName: job.company,
    jobDescription: "Full description",
    jobPostUrl: job.url,
  },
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

function renderDialog(job: JobListing, onClose = jest.fn()) {
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <TailorCvDialog open job={job} onClose={onClose} />
    </SWRConfig>
  );
  return { onClose };
}

const submit = (name: RegExp | string) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  jest.clearAllMocks();
  mockFetcherCvs.mockResolvedValue([]);
});

describe("TailorCvDialog", () => {
  it("shows the job context and both modes, with AI tailoring on by default", async () => {
    const job = makeJob("ctx-1");
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV")] as never);
    renderDialog(job);

    expect(screen.getByText(/Tailoring for/)).toHaveTextContent("Tailoring for Senior Frontend Engineer at Acme");
    expect(screen.getByRole("tab", { name: "Create new CV" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("combobox", { name: "Template" })).toHaveValue("tpl-1");
    expect(screen.getByRole("checkbox", { name: "Tailor content with AI now" })).toBeChecked();
    expect(screen.getByText(/Uses AI credits/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Use existing CV" }));
    expect(await screen.findByRole("option", { name: "Main CV" })).toBeInTheDocument();
  });

  it("creates a new CV from the chosen template, starts the AI agent and opens the CV", async () => {
    const job = makeJob("new-1");
    mockTailorCv.mockResolvedValue(makeResult("cv-new", job));
    const { onClose } = renderDialog(job);

    fireEvent.change(screen.getByRole("combobox", { name: "Template" }), { target: { value: "tpl-2" } });
    fireEvent.change(screen.getByLabelText("CV name (optional)"), { target: { value: "  Acme CV  " } });
    submit("Create CV");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-new"));
    expect(mockTailorCv).toHaveBeenCalledWith("jsearch", "new-1", { templateId: "tpl-2", cvName: "Acme CV" });
    expect(mockShowSnackbar).toHaveBeenCalledWith("CV ready", "success");
    expect(onClose).toHaveBeenCalled();

    expect(mockAddJobToContext).toHaveBeenCalledWith({
      jobTitle: "Senior Frontend Engineer",
      companyName: "Acme",
      jobDescription: "Full description",
      jobPostUrl: "https://jobs.example.com/new-1",
    });
    expect(mockCreateSession).toHaveBeenCalledWith({
      target_agent_id: "application_coordinator",
      user_message: "Tailor my CV for the Senior Frontend Engineer role at Acme",
      model_group: "quality",
      provider: "anthropic",
      context: {
        cvId: "cv-new",
        jobTitle: "Senior Frontend Engineer",
        companyName: "Acme",
        jobDescription: "Full description",
        jobPostUrl: "https://jobs.example.com/new-1",
      },
    });
    expect(mockSetChatDrawerOpen).toHaveBeenCalledWith(true);
  });

  it("writes the job onto an existing CV, preselecting the one already linked to this job", async () => {
    const job = makeJob("existing-1");
    mockFetcherCvs.mockResolvedValue([
      cvRow("cv-1", "Main CV"),
      cvRow("cv-2", "Acme CV", job.url),
    ] as never);
    mockTailorCv.mockResolvedValue(makeResult("cv-2", job, false));
    renderDialog(job);

    fireEvent.click(screen.getByRole("tab", { name: "Use existing CV" }));
    const select = await screen.findByRole("combobox", { name: "CV" });
    await waitFor(() => expect(select).toHaveValue("cv-2"));

    fireEvent.click(screen.getByRole("checkbox", { name: "Tailor content with AI now" }));
    submit("Use this CV");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-2"));
    expect(mockTailorCv).toHaveBeenCalledWith("jsearch", "existing-1", { cvId: "cv-2" });
    expect(mockCreateSession).not.toHaveBeenCalled();
    expect(mockSetChatDrawerOpen).not.toHaveBeenCalled();
  });

  it("keeps the dialog open with an error snackbar when tailoring fails, then retries", async () => {
    const job = makeJob("error-1");
    mockTailorCv.mockRejectedValueOnce(apiError(404, { code: "JOB_NOT_FOUND", message: "Job not found" }));
    mockTailorCv.mockResolvedValueOnce(makeResult("cv-retry", job));
    const { onClose } = renderDialog(job);

    submit("Create CV");

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("Job not found", "error"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();

    // The snackbar fires before the render that re-enables the button.
    await waitFor(() => expect(screen.getByRole("button", { name: "Create CV" })).toBeEnabled());
    submit("Create CV");
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-retry"));
  });

  it("shows the insufficient balance message with a billing link on 402", async () => {
    const job = makeJob("funds-1");
    mockTailorCv.mockRejectedValue(
      apiError(402, {
        statusCode: 402,
        message: "Insufficient funds",
        error: "InsufficientFunds",
        details: { requiredCents: 150, availableCents: 25, shortfallCents: 125 },
      })
    );
    const { onClose } = renderDialog(job);

    submit("Create CV");

    expect(await screen.findByText("Insufficient balance")).toBeInTheDocument();
    expect(screen.getByText("Required $1.50, available $0.25, short by $1.25.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add balance" })).toHaveAttribute("href", "/dashboard/billing");
    expect(mockShowSnackbar).not.toHaveBeenCalledWith(expect.anything(), "error");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not create a second CV when only the AI start failed and the user retries", async () => {
    const job = makeJob("agent-1");
    mockTailorCv.mockResolvedValue(makeResult("cv-agent", job));
    mockCreateSession.mockImplementationOnce(() => {
      throw new Error("Chat unavailable");
    });
    renderDialog(job);

    submit("Create CV");

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("Chat unavailable", "error"));
    // Same render as the re-enabled "Open CV" button; the snackbar fires before it.
    expect(await screen.findByText(/is ready/)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Use existing CV" })).toBeDisabled();
    expect(mockPush).not.toHaveBeenCalled();

    submit("Open CV");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-agent"));
    expect(mockTailorCv).toHaveBeenCalledTimes(1);
    expect(mockCreateSession).toHaveBeenCalledTimes(2);
  });
});
