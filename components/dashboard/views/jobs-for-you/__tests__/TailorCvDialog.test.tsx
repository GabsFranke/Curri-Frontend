import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import useSWR, { SWRConfig } from "swr";
import { SAVED_JOBS_KEY } from "@/hooks/useSavedJobs";
import type { FeedItem, JobState, TailorCvResponse } from "@/types/jobs.types";
import TailorCvDialog from "../components/TailorCvDialog";
import { putPostingDescription, tailorPosting } from "@/lib/api/jobs";
import { fetcherCvs } from "@/lib/swrFetchers";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));

jest.mock("@/lib/api/jobs", () => ({ tailorPosting: jest.fn(), putPostingDescription: jest.fn() }));
jest.mock("@/lib/swrFetchers", () => ({ fetcherCvs: jest.fn() }));

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

const NO_PREVIEWS = [
  { id: "tpl-1", name: "Modern" },
  { id: "tpl-2", name: "Classic" },
];
/** The templates `useTemplates` returns; without previews the dialog offers a select. */
let mockTemplates: Array<Record<string, unknown>> = NO_PREVIEWS;
const mockRefreshTemplates = jest.fn();
jest.mock("@/hooks/useTemplates", () => ({
  useTemplates: () => ({ templates: mockTemplates, isLoading: false, error: undefined, mutate: mockRefreshTemplates }),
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

const mockTailorPosting = tailorPosting as jest.MockedFunction<typeof tailorPosting>;
const mockPutDescription = putPostingDescription as jest.MockedFunction<typeof putPostingDescription>;
const mockFetcherCvs = fetcherCvs as jest.MockedFunction<typeof fetcherCvs>;

const FOUND_AT = "2026-10-01T00:00:00.000Z";

const makeItem = (id: string, state: Partial<JobState> = {}): FeedItem => ({
  postingId: `posting-${id}`,
  job: {
    id,
    source: "jsearch",
    title: "Senior Frontend Engineer",
    company: "Acme",
    description: "Build <b>things</b>",
    url: `https://jobs.example.com/${id}`,
    location: "Berlin",
    postedDate: FOUND_AT,
  },
  state: {
    firstFoundAt: FOUND_AT,
    lastFoundAt: FOUND_AT,
    seenAt: null,
    savedAt: null,
    hiddenAt: null,
    appliedAt: null,
    tailoredCvId: null,
    ...state,
  },
  isNew: false,
  isStale: false,
  providerLastSeenAt: FOUND_AT,
  match: null,
  scoreOutdated: false,
  outdatedReason: null,
  scorable: true,
});

const makeResult = (
  cvId: string,
  { job }: FeedItem,
  { created = true, reused = false }: { created?: boolean; reused?: boolean } = {}
): TailorCvResponse => ({
  cvId,
  cvName: `${job.title} at ${job.company}`,
  created,
  reused,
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

function renderDialog(item: FeedItem, { forceNew, onClose = jest.fn() }: { forceNew?: boolean; onClose?: jest.Mock } = {}) {
  const onTailored = jest.fn();
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <TailorCvDialog open item={item} forceNew={forceNew} onClose={onClose} onTailored={onTailored} />
    </SWRConfig>
  );
  return { onClose, onTailored };
}

const submit = (name: RegExp | string) => fireEvent.click(screen.getByRole("button", { name }));

/** Chooses an option of an MUI select (a listbox, not a native select). */
const choose = (select: HTMLElement, option: string) => {
  fireEvent.mouseDown(select);
  fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: option }));
};

const ADD_DESCRIPTION = "Add the full job description (optional)";

beforeEach(() => {
  jest.clearAllMocks();
  mockFetcherCvs.mockResolvedValue([]);
  mockTemplates = NO_PREVIEWS;
});

describe("TailorCvDialog", () => {
  it("shows the job as the subtitle, the two modes as a toggle, and no AI switch: tailoring always runs", async () => {
    const item = makeItem("ctx-1");
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV")] as never);
    renderDialog(item);

    const dialog = screen.getByRole("dialog", { name: "Tailor your CV" });
    expect(dialog).toHaveAccessibleDescription("Senior Frontend Engineer at Acme");
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeEnabled();
    const modes = within(dialog).getByRole("group", { name: "Tailor target" });
    expect(within(modes).getByRole("button", { name: "New CV" })).toHaveAttribute("aria-pressed", "true");
    expect(within(modes).getByRole("button", { name: "Existing CV" })).toHaveAttribute("aria-pressed", "false");
    // No previews: the templates are an MUI select, not a native one.
    expect(screen.getByRole("combobox", { name: "Template" })).toHaveTextContent("Modern");
    expect(dialog.querySelector("select")).toBeNull();
    expect(within(dialog).queryByRole("switch")).not.toBeInTheDocument();
    expect(within(dialog).getByText(/tailors the content in the chat panel\. This uses AI credits\./)).toBeInTheDocument();

    fireEvent.click(within(modes).getByRole("button", { name: "Existing CV" }));
    expect(within(modes).getByRole("button", { name: "Existing CV" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.mouseDown(await screen.findByRole("combobox", { name: "CV" }));
    expect(await screen.findByRole("option", { name: "Main CV" })).toBeInTheDocument();
  });

  it("picks the template from its thumbnail, as a radio group that works with the keyboard", async () => {
    mockTemplates = [
      { id: "tpl-1", name: "Modern", thumbnailUrl: "/modern.png" },
      { id: "tpl-2", name: "Classic", thumbnailUrl: "/classic.png" },
      { id: "tpl-3", name: "Compact", thumbnailUrl: "/compact.png" },
    ];
    const item = makeItem("picker-1");
    mockTailorPosting.mockResolvedValue(makeResult("cv-new", item));
    renderDialog(item);

    const group = screen.getByRole("radiogroup", { name: "Template" });
    const radio = (name: string) => within(group).getByRole("radio", { name });
    expect(radio("Modern")).toHaveAttribute("aria-checked", "true");
    expect(radio("Modern")).toHaveAttribute("tabindex", "0");
    expect(radio("Classic")).toHaveAttribute("tabindex", "-1");
    expect(screen.queryByRole("combobox", { name: "Template" })).not.toBeInTheDocument();

    fireEvent.click(radio("Compact"));
    expect(radio("Compact")).toHaveAttribute("aria-checked", "true");
    expect(radio("Modern")).toHaveAttribute("aria-checked", "false");

    // Arrows move the choice (and wrap around), Home goes to the first one.
    fireEvent.keyDown(radio("Compact"), { key: "ArrowRight" });
    expect(radio("Modern")).toHaveAttribute("aria-checked", "true");
    expect(radio("Modern")).toHaveFocus();
    fireEvent.keyDown(radio("Modern"), { key: "ArrowLeft" });
    expect(radio("Compact")).toHaveFocus();
    fireEvent.keyDown(radio("Compact"), { key: "Home" });
    fireEvent.keyDown(radio("Modern"), { key: "ArrowDown" });
    expect(radio("Classic")).toHaveAttribute("aria-checked", "true");

    submit("Create CV");
    await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledWith("posting-picker-1", { templateId: "tpl-2" }));
  });

  it("creates a new CV from the chosen template, starts the AI agent and opens the CV", async () => {
    const item = makeItem("new-1");
    mockTailorPosting.mockResolvedValue(makeResult("cv-new", item));
    const { onClose } = renderDialog(item);

    choose(screen.getByRole("combobox", { name: "Template" }), "Classic");
    fireEvent.change(screen.getByLabelText("CV name (optional)"), { target: { value: "  Acme CV  " } });
    submit("Create CV");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-new"));
    expect(mockTailorPosting).toHaveBeenCalledWith("posting-new-1", { templateId: "tpl-2", cvName: "Acme CV" });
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

  it("sends the user's instructions for the AI in the chat's first message", async () => {
    const item = makeItem("instructions-1");
    mockTailorPosting.mockResolvedValue(makeResult("cv-new", item));
    renderDialog(item);

    const field = screen.getByRole("textbox", { name: "Instructions for the AI (optional)" });
    expect(field).toHaveAttribute("maxlength", "1000");
    fireEvent.change(field, { target: { value: "  dont add projects to this cv  " } });
    submit("Create CV");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-new"));
    expect(mockTailorPosting).toHaveBeenCalledWith("posting-instructions-1", { templateId: "tpl-1" });
    expect(mockCreateSession).toHaveBeenCalledWith(
      expect.objectContaining({
        user_message:
          "Tailor my CV for the Senior Frontend Engineer role at Acme\n\nMy instructions: dont add projects to this cv",
      })
    );
  });

  it("locks the instructions while the CV is being written", async () => {
    const item = makeItem("instructions-busy");
    let finish: (result: TailorCvResponse) => void = () => undefined;
    mockTailorPosting.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    renderDialog(item);

    const field = screen.getByRole("textbox", { name: "Instructions for the AI (optional)" });
    fireEvent.change(field, { target: { value: "keep it short" } });
    submit("Create CV");

    await waitFor(() => expect(field).toBeDisabled());
    finish(makeResult("cv-new", item));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-new"));
  });

  it("sends no instructions line when the field only holds spaces", async () => {
    const item = makeItem("instructions-blank");
    mockTailorPosting.mockResolvedValue(makeResult("cv-new", item));
    renderDialog(item);

    fireEvent.change(screen.getByRole("textbox", { name: "Instructions for the AI (optional)" }), {
      target: { value: "   " },
    });
    submit("Create CV");

    await waitFor(() => expect(mockCreateSession).toHaveBeenCalledTimes(1));
    expect(mockCreateSession).toHaveBeenCalledWith(
      expect.objectContaining({ user_message: "Tailor my CV for the Senior Frontend Engineer role at Acme" })
    );
  });

  it("loads the saved jobs again once the CV is tailored, as they name the job's tailored CV", async () => {
    const item = makeItem("saved-1");
    mockTailorPosting.mockResolvedValue(makeResult("cv-new", item));
    const loadSaved = jest.fn().mockResolvedValue([]);
    const SavedJobs = () => {
      useSWR(SAVED_JOBS_KEY, loadSaved);
      return null;
    };
    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <SavedJobs />
        <TailorCvDialog open item={item} onClose={jest.fn()} />
      </SWRConfig>
    );
    await waitFor(() => expect(loadSaved).toHaveBeenCalledTimes(1));

    submit("Create CV");

    await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(loadSaved).toHaveBeenCalledTimes(2));
  });

  it("writes the job onto an existing CV, preselecting the one already linked to this job, and starts the AI agent", async () => {
    const item = makeItem("existing-1");
    mockFetcherCvs.mockResolvedValue([
      cvRow("cv-1", "Main CV"),
      cvRow("cv-2", "Acme CV", item.job.url),
    ] as never);
    mockTailorPosting.mockResolvedValue(makeResult("cv-2", item, { created: false }));
    renderDialog(item);

    fireEvent.click(screen.getByRole("button", { name: "Existing CV" }));
    const select = await screen.findByRole("combobox", { name: "CV" });
    await waitFor(() => expect(select).toHaveTextContent("Acme CV"));
    expect(document.querySelector("select")).toBeNull();

    submit("Use this CV");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-2"));
    expect(mockTailorPosting).toHaveBeenCalledWith("posting-existing-1", { cvId: "cv-2" });
    expect(mockCreateSession).toHaveBeenCalledWith(
      expect.objectContaining({ target_agent_id: "application_coordinator", context: expect.objectContaining({ cvId: "cv-2" }) })
    );
    expect(mockSetChatDrawerOpen).toHaveBeenCalledWith(true);
  });

  it("asks for another CV when the chosen one no longer exists (404 CV_NOT_FOUND)", async () => {
    const item = makeItem("existing-2");
    mockFetcherCvs.mockResolvedValue([cvRow("cv-1", "Main CV", item.job.url)] as never);
    mockTailorPosting.mockRejectedValueOnce(apiError(404, { code: "CV_NOT_FOUND", message: "CV not found" }));
    const { onClose } = renderDialog(item);

    fireEvent.click(screen.getByRole("button", { name: "Existing CV" }));
    await waitFor(() => expect(screen.getByRole("combobox", { name: "CV" })).toHaveTextContent("Main CV"));
    submit("Use this CV");

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("That CV no longer exists. Choose another CV.", "error")
    );
    expect(mockShowSnackbar).not.toHaveBeenCalledWith("CV not found", expect.anything());
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    // The list is loaded again, so the CV that is gone leaves the choices.
    await waitFor(() => expect(mockFetcherCvs).toHaveBeenCalledTimes(2));
    expect(mockRefreshTemplates).not.toHaveBeenCalled();
  });

  it("loads the templates again when the chosen one no longer exists (404 TEMPLATE_NOT_FOUND)", async () => {
    const item = makeItem("template-gone");
    mockTailorPosting.mockRejectedValueOnce(apiError(404, { code: "TEMPLATE_NOT_FOUND", message: "Template not found" }));
    renderDialog(item);

    submit("Create CV");

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        "That template is no longer available. Choose another template.",
        "error"
      )
    );
    expect(mockRefreshTemplates).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("does not send a hand-picked template again once it is gone", async () => {
    const item = makeItem("template-picked");
    mockTailorPosting
      .mockRejectedValueOnce(apiError(404, { code: "TEMPLATE_NOT_FOUND", message: "Template not found" }))
      .mockResolvedValueOnce(makeResult("cv-new", item));
    renderDialog(item);

    choose(screen.getByRole("combobox", { name: "Template" }), "Classic");
    submit("Create CV");
    await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledTimes(1));
    expect(mockTailorPosting).toHaveBeenLastCalledWith("posting-template-picked", { templateId: "tpl-2" });

    await waitFor(() => expect(screen.getByRole("button", { name: "Create CV" })).toBeEnabled());
    submit("Create CV");
    await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledTimes(2));
    expect(mockTailorPosting).toHaveBeenLastCalledWith("posting-template-picked", { templateId: "tpl-1" });
  });

  it("does not send a hand-picked CV again once it is gone", async () => {
    const item = makeItem("cv-picked");
    mockFetcherCvs
      .mockResolvedValueOnce([cvRow("cv-1", "Main CV", item.job.url), cvRow("cv-2", "Other CV")] as never)
      .mockResolvedValue([cvRow("cv-1", "Main CV", item.job.url)] as never);
    mockTailorPosting
      .mockRejectedValueOnce(apiError(404, { code: "CV_NOT_FOUND", message: "CV not found" }))
      .mockResolvedValueOnce(makeResult("cv-1", item, { created: false }));
    renderDialog(item);

    fireEvent.click(screen.getByRole("button", { name: "Existing CV" }));
    const select = await screen.findByRole("combobox", { name: "CV" });
    await waitFor(() => expect(select).toHaveTextContent("Main CV"));
    choose(select, "Other CV");
    submit("Use this CV");
    await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledTimes(1));
    expect(mockTailorPosting).toHaveBeenLastCalledWith("posting-cv-picked", { cvId: "cv-2" });

    await waitFor(() => expect(screen.getByRole("combobox", { name: "CV" })).toHaveTextContent("Main CV"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Use this CV" })).toBeEnabled());
    submit("Use this CV");
    await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledTimes(2));
    expect(mockTailorPosting).toHaveBeenLastCalledWith("posting-cv-picked", { cvId: "cv-1" });
  });

  it("keeps the dialog open with an error snackbar when tailoring fails, then retries", async () => {
    const item = makeItem("error-1");
    mockTailorPosting.mockRejectedValueOnce(apiError(404, { code: "JOB_NOT_FOUND", message: "Job not found" }));
    mockTailorPosting.mockResolvedValueOnce(makeResult("cv-retry", item));
    const { onClose } = renderDialog(item);

    submit("Create CV");

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("This job is no longer in your list.", "error"));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();

    // The snackbar fires before the render that re-enables the button.
    await waitFor(() => expect(screen.getByRole("button", { name: "Create CV" })).toBeEnabled());
    submit("Create CV");
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-retry"));
  });

  it("does not create a second CV when only the AI start failed and the user retries", async () => {
    const item = makeItem("agent-1");
    mockTailorPosting.mockResolvedValue(makeResult("cv-agent", item));
    mockCreateSession.mockImplementationOnce(() => {
      throw new Error("Chat unavailable");
    });
    renderDialog(item);

    submit("Create CV");

    // The error's own text is never shown.
    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not tailor your CV. Please try again.", "error")
    );
    // Same render as the re-enabled "Open CV" button; the snackbar fires before it.
    expect(await screen.findByText(/is ready, but the AI assistant did not start/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Existing CV" })).toBeDisabled();
    expect(mockPush).not.toHaveBeenCalled();

    submit("Open CV");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-agent"));
    expect(mockTailorPosting).toHaveBeenCalledTimes(1);
    expect(mockCreateSession).toHaveBeenCalledTimes(2);
  });

  it("keeps the instructions for the AI when only the AI start failed and the user retries", async () => {
    const item = makeItem("agent-2");
    mockTailorPosting.mockResolvedValue(makeResult("cv-agent", item));
    mockCreateSession.mockImplementationOnce(() => {
      throw new Error("Chat unavailable");
    });
    renderDialog(item);

    fireEvent.change(screen.getByRole("textbox", { name: "Instructions for the AI (optional)" }), {
      target: { value: "keep it to one page" },
    });
    submit("Create CV");
    expect(await screen.findByText(/is ready, but the AI assistant did not start/)).toBeInTheDocument();
    // The other fields lock once the CV exists; the instructions can still be changed.
    const field = screen.getByRole("textbox", { name: "Instructions for the AI (optional)" });
    expect(field).toHaveValue("keep it to one page");
    expect(field).toBeEnabled();
    expect(screen.getByRole("button", { name: "Existing CV" })).toBeDisabled();

    submit("Open CV");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-agent"));
    expect(mockCreateSession).toHaveBeenCalledTimes(2);
    expect(mockCreateSession).toHaveBeenLastCalledWith(
      expect.objectContaining({ user_message: expect.stringMatching(/\n\nMy instructions: keep it to one page$/) })
    );
  });

  it("preselects the CV tailored for this job over one that only links its URL", async () => {
    const item = makeItem("preferred-1", { tailoredCvId: "cv-tailored" });
    mockFetcherCvs.mockResolvedValue([
      cvRow("cv-linked", "Linked CV", item.job.url),
      cvRow("cv-tailored", "Tailored CV"),
    ] as never);
    renderDialog(item);

    fireEvent.click(screen.getByRole("button", { name: "Existing CV" }));
    const select = await screen.findByRole("combobox", { name: "CV" });
    await waitFor(() => expect(select).toHaveTextContent("Tailored CV"));

    // Another CV can be chosen in the menu.
    choose(select, "Linked CV");
    expect(select).toHaveTextContent("Linked CV");
  });

  it("sends forceNew for Tailor a new CV", async () => {
    const item = makeItem("force-1", { tailoredCvId: "cv-old" });
    mockTailorPosting.mockResolvedValue(makeResult("cv-second", item));
    const { onTailored } = renderDialog(item, { forceNew: true });

    submit("Create CV");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-second"));
    expect(mockTailorPosting).toHaveBeenCalledWith("posting-force-1", { templateId: "tpl-1", forceNew: true });
    expect(onTailored).toHaveBeenCalledWith(expect.objectContaining({ cvId: "cv-second", reused: false }));
    expect(mockCreateSession).toHaveBeenCalledTimes(1);
  });

  it("opens a reused tailored CV without starting AI tailoring again", async () => {
    const item = makeItem("reused-1");
    mockTailorPosting.mockResolvedValue(makeResult("cv-existing", item, { created: false, reused: true }));
    const { onClose, onTailored } = renderDialog(item);

    submit("Create CV");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-existing"));
    expect(mockTailorPosting).toHaveBeenCalledWith("posting-reused-1", { templateId: "tpl-1" });
    expect(mockShowSnackbar).toHaveBeenCalledWith("Opening your tailored CV", "info");
    expect(mockShowSnackbar).not.toHaveBeenCalledWith("CV ready", "success");
    expect(mockCreateSession).not.toHaveBeenCalled();
    expect(mockAddJobToContext).not.toHaveBeenCalled();
    expect(onTailored).toHaveBeenCalledWith(expect.objectContaining({ cvId: "cv-existing", reused: true }));
    expect(onClose).toHaveBeenCalled();
  });

  it("starts the AI on a reused tailored CV when the user wrote instructions for it", async () => {
    const item = makeItem("reused-2");
    mockTailorPosting.mockResolvedValue(makeResult("cv-existing", item, { created: false, reused: true }));
    renderDialog(item);

    fireEvent.change(screen.getByRole("textbox", { name: "Instructions for the AI (optional)" }), {
      target: { value: "dont add projects" },
    });
    submit("Create CV");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-existing"));
    expect(mockShowSnackbar).toHaveBeenCalledWith("Opening your tailored CV", "info");
    expect(mockCreateSession).toHaveBeenCalledWith(
      expect.objectContaining({
        user_message: "Tailor my CV for the Senior Frontend Engineer role at Acme\n\nMy instructions: dont add projects",
        context: expect.objectContaining({ cvId: "cv-existing" }),
      })
    );
    expect(mockSetChatDrawerOpen).toHaveBeenCalledWith(true);
  });

  it("does not start the AI on a reused tailored CV for instructions of only spaces", async () => {
    const item = makeItem("reused-3");
    mockTailorPosting.mockResolvedValue(makeResult("cv-existing", item, { created: false, reused: true }));
    renderDialog(item);

    fireEvent.change(screen.getByRole("textbox", { name: "Instructions for the AI (optional)" }), {
      target: { value: "   " },
    });
    submit("Create CV");

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-existing"));
    expect(mockCreateSession).not.toHaveBeenCalled();
  });

  it("explains a tailor already in progress (409 TAILOR_IN_PROGRESS) and stays open", async () => {
    const item = makeItem("busy-1");
    mockTailorPosting.mockRejectedValueOnce(
      apiError(409, { code: "TAILOR_IN_PROGRESS", message: "Tailor in progress" })
    );
    const { onClose } = renderDialog(item);

    submit("Create CV");

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith(
        "A CV is already being tailored for this job. Please wait a moment and try again.",
        "error"
      )
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByRole("button", { name: "Create CV" })).toBeEnabled());
  });

  describe("short descriptions", () => {
    const FULL_TEXT = "We are looking for a frontend engineer. ".repeat(6);
    const shortItem = (state: Partial<JobState> = {}): FeedItem => {
      const item = makeItem("short", state);
      return { ...item, job: { ...item.job, descriptionComplete: false } };
    };

    it("saves a pasted full description before tailoring", async () => {
      const item = shortItem();
      mockPutDescription.mockResolvedValue({ postingId: item.postingId, state: item.state });
      mockTailorPosting.mockResolvedValue(makeResult("cv-new", item));
      renderDialog(item);

      // The field waits behind a link and opens in place, focused.
      expect(screen.getByText("This job only has a short description.")).toBeInTheDocument();
      expect(screen.queryByRole("textbox", { name: "Full description (optional)" })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: ADD_DESCRIPTION }));
      const field = screen.getByRole("textbox", { name: "Full description (optional)" });
      expect(field).toHaveFocus();
      expect(screen.queryByRole("button", { name: ADD_DESCRIPTION })).not.toBeInTheDocument();

      fireEvent.change(field, { target: { value: FULL_TEXT } });
      submit("Create CV");

      await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledTimes(1));
      expect(mockPutDescription).toHaveBeenCalledWith(item.postingId, FULL_TEXT.trim());
      expect(mockPutDescription.mock.invocationCallOrder[0]).toBeLessThan(mockTailorPosting.mock.invocationCallOrder[0]);
      await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-new"));
    });

    it("does not tailor with a pasted text under 200 characters or when saving it fails", async () => {
      const item = shortItem();
      mockPutDescription.mockRejectedValue(apiError(400, { statusCode: 400, message: "text must be shorter" }));
      renderDialog(item);
      fireEvent.click(screen.getByRole("button", { name: ADD_DESCRIPTION }));
      const field = screen.getByRole("textbox", { name: "Full description (optional)" });

      fireEvent.change(field, { target: { value: "Short text" } });
      submit("Create CV");
      expect(screen.getByText("Paste at least 200 characters (10 so far).")).toBeInTheDocument();
      expect(mockPutDescription).not.toHaveBeenCalled();

      fireEvent.change(field, { target: { value: FULL_TEXT } });
      submit("Create CV");
      expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the description. Please try again.");
      expect(screen.queryByText(/text must be shorter/)).not.toBeInTheDocument();
      expect(mockTailorPosting).not.toHaveBeenCalled();
    });

    it("does not save the description again when tailoring is retried after a failure", async () => {
      const item = shortItem();
      mockPutDescription.mockResolvedValue({ postingId: item.postingId, state: { ...item.state, hasCustomDescription: true } });
      mockTailorPosting
        .mockRejectedValueOnce(apiError(500, { statusCode: 500, message: "Internal error" }))
        .mockResolvedValueOnce(makeResult("cv-new", item));
      renderDialog(item);

      fireEvent.click(screen.getByRole("button", { name: ADD_DESCRIPTION }));
      fireEvent.change(screen.getByRole("textbox", { name: "Full description (optional)" }), {
        target: { value: FULL_TEXT },
      });
      submit("Create CV");
      await waitFor(() =>
        expect(mockShowSnackbar).toHaveBeenCalledWith("Could not tailor your CV. Please try again.", "error")
      );
      expect(mockPutDescription).toHaveBeenCalledTimes(1);
      expect(screen.getByText("Full description saved. It is written onto the CV and used for tailoring.")).toBeInTheDocument();
      expect(screen.queryByRole("textbox", { name: "Full description (optional)" })).not.toBeInTheDocument();

      submit("Create CV");
      await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/cv-new"));
      expect(mockTailorPosting).toHaveBeenCalledTimes(2);
      expect(mockPutDescription).toHaveBeenCalledTimes(1);
    });

    it("tailors a short job without a pasted text when the field stays empty", async () => {
      const item = shortItem();
      mockTailorPosting.mockResolvedValue(makeResult("cv-new", item));
      renderDialog(item);
      submit("Create CV");
      await waitFor(() => expect(mockTailorPosting).toHaveBeenCalledTimes(1));
      expect(mockPutDescription).not.toHaveBeenCalled();
    });

    it.each([
      ["a full description", makeItem("full")],
      ["a pasted description", shortItem({ hasCustomDescription: true })],
    ])("offers no field for a job with %s", (_label, item) => {
      renderDialog(item);
      expect(screen.queryByRole("textbox", { name: "Full description (optional)" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: ADD_DESCRIPTION })).not.toBeInTheDocument();
    });
  });
});
