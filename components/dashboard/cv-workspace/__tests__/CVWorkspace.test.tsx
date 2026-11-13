import React from "react";
import { mutate as globalMutate } from "swr";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import CVWorkspace from "../CVWorkspace";
import type { LivePreviewProps } from "@/components/dashboard/preview/LivePreview";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { useCvSuggestionStore } from "@/store/cvSuggestionStore";
import { MAX_CONTEXT_ITEMS, templateChatItem, useChatContextStore } from "@/store/chatContextStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useUiStore } from "@/store/uiStore";
import { useChatStore } from "@/store/chatStore";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { ApiError } from "@/lib/api/client";
import { getAtPath, setAtPath } from "@/lib/cvDiff";
import { isRunAlive } from "@/hooks/useCurriRunStatus";
import { usePhotoStore } from "@/store/photoStore";

const CV_ID = "cv-1";
const CV = {
  id: CV_ID,
  auth0_user_id: "user-1",
  cv_name: "Frontend CV",
  status: "DRAFT",
  template_id: "t-1",
  template: { id: "t-1", name: "Classic", style_variables: { typography: {}, colors: {}, layout: {} } },
  job_title: "Frontend Engineer",
  company_name: "Acme",
  job_description: "Build the web app.",
  posting_id: "posting-1",
  preview_content: {
    summary: "Old summary",
    experience: [{ position: "Developer", highlights: ["Built dashboards", "Led the migration"] }],
  },
  section_visibility: {},
  style_overrides: {},
  created_at: new Date(),
  updated_at: new Date(),
} as unknown as CvWithTemplate;

const mockUpdateCvContent = jest.fn().mockResolvedValue({});
const mockShowSnackbar = jest.fn();
// The CV as the server has it: Favorite and Finalize change it.
let mockCvData: CvWithTemplate = CV;
// What SWR sets when a load or a revalidation fails: it keeps the data and sets this.
let mockCvError: Error | null = null;
const mockMutateCvData = jest.fn((..._args: unknown[]) => Promise.resolve(mockCvData));
const mockToggleFavorite = jest.fn().mockResolvedValue(undefined);
const mockFinalizeCv = jest.fn().mockResolvedValue(undefined);
const mockSwrFetcher = jest.fn();
const mockPush = jest.fn();
const mockCreateApplication = jest.fn();
const mockUpdateApplication = jest.fn();
let previewProps: LivePreviewProps;

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/dashboard/my-cvs/cv-1",
}));
jest.mock("@/hooks/useCvData", () => ({
  useCvData: () => ({ data: mockCvData, isLoading: false, error: mockCvError, mutate: mockMutateCvData }),
}));
jest.mock("@/hooks/useCvActions", () => ({
  isPhotoRequired: () => false,
  useCvActions: () => ({
    finalizeCv: (...args: unknown[]) => mockFinalizeCv(...args),
    downloadCv: jest.fn(),
    toggleFavorite: (...args: unknown[]) => mockToggleFavorite(...args),
    duplicateCv: jest.fn(),
    archiveCv: jest.fn(),
    deleteCv: jest.fn(),
  }),
}));
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({
    updateCvContent: mockUpdateCvContent,
    updateCvCustomization: jest.fn(),
    updateCvMetadata: jest.fn(),
    updateTemplate: jest.fn(),
    duplicateTemplate: jest.fn(),
  }),
}));
const mockRewriteCvLine = jest.fn();
jest.mock("@/lib/api/cv", () => ({
  ...jest.requireActual("@/lib/api/cv"),
  rewriteCvLine: (...args: unknown[]) => mockRewriteCvLine(...args),
}));
const mockGetActiveTask = jest.fn();
const mockUploadCvPhoto = jest.fn();
const mockDeleteCvPhoto = jest.fn();
const mockGetCvPhoto = jest.fn();
jest.mock("@/lib/api/users", () => ({
  ...jest.requireActual("@/lib/api/users"),
  getCvPhoto: (...args: unknown[]) => mockGetCvPhoto(...args),
  uploadCvPhoto: (...args: unknown[]) => mockUploadCvPhoto(...args),
  deleteCvPhoto: (...args: unknown[]) => mockDeleteCvPhoto(...args),
}));
jest.mock("@/lib/api/agent", () => ({
  ...jest.requireActual("@/lib/api/agent"),
  getActiveTaskForSession: (sessionId: string) => mockGetActiveTask(sessionId),
}));
jest.mock("@/lib/swrFetchers", () => ({
  ...jest.requireActual("@/lib/swrFetchers"),
  swrFetcher: (...args: unknown[]) => mockSwrFetcher(...args),
}));
jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ provider: "openai" }) }));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));
jest.mock("@/hooks/useTemplates", () => ({ ...jest.requireActual("@/components/dashboard/templates/gallery/pickerHooks.harness").pickerHooksMock() }));
jest.mock("@/hooks/useComposedTemplate", () => ({ useComposedTemplate: () => ({ composedTemplate: null }) }));
jest.mock("@/components/dashboard/editor/controls", () => ({
  DynamicStyleControl: ({ config }: { config: { label?: string } }) => <div data-testid="style-control">{config.label}</div>,
}));
jest.mock("@/lib/api/applications", () => ({
  ...jest.requireActual("@/lib/api/applications"),
  createApplication: (...args: unknown[]) => mockCreateApplication(...args),
  updateApplication: (...args: unknown[]) => mockUpdateApplication(...args),
}));
// The Jobs posting the CV was tailored for: its keywords are marked on the page.
jest.mock("@/components/dashboard/views/jobs-for-you/hooks/usePostingDetail", () => ({
  usePostingDetail: (postingId: string | null) => ({
    item: postingId
      ? {
          postingId,
          job: { title: "Frontend Engineer", company: "Acme", location: "", url: "" },
          match: null,
          requirements: { mustHaveSkills: ["React"], niceToHaveSkills: ["TypeScript"], minYearsExperience: 0, seniority: "mid" },
        }
      : null,
  }),
}));
// The page itself: an iframe, with the props the workspace passes to it.
jest.mock("@/components/dashboard/preview/LivePreview", () => ({
  __esModule: true,
  default: (props: LivePreviewProps) => {
    previewProps = props;
    return <iframe title="CV Preview" />;
  },
}));

const renderWorkspace = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <CVWorkspace cvId={CV_ID} />
    </ThemeProvider>
  );

/** The messages the workspace posts to the page. */
const spyOnPage = () => {
  const frame = screen.getByTitle("CV Preview") as HTMLIFrameElement;
  return jest.spyOn(frame.contentWindow!, "postMessage").mockImplementation(() => undefined);
};

const doc = () => useDocumentEditingStore.getState().getDocumentState(CV_ID)?.current as unknown as CvWithTemplate;

const clickLine = (elementId: string, deletableElementId?: string) =>
  act(() =>
    previewProps.onElementClick?.({ elementId, deletableElementId, bounds: { x: 20, y: 80, width: 200, height: 18 } })
  );

/** A message from the page itself (the bridge passes the rest on through LivePreview's props). */
const fromPage = (data: unknown) => {
  const frame = screen.getByTitle("CV Preview") as HTMLIFrameElement;
  act(() => {
    window.dispatchEvent(new MessageEvent("message", { data, origin: window.origin, source: frame.contentWindow }));
  });
};

/** Curri's agent update: recorded as suggestions, then applied to the CV. */
const agentUpdate = (changes: Record<string, unknown>) => {
  const before = doc().preview_content as Record<string, unknown>;
  const after = { ...before, ...changes };
  act(() => {
    useCvSuggestionStore.getState().record(CV_ID, before, after, "session-1");
    useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: after });
  });
};

const lineToolbar = () => screen.queryByRole("toolbar", { name: "Line" });
const canvasToolbar = () => screen.getByRole("toolbar", { name: "Canvas" });
/** The toolbar's status: the save status, or "Curri is writing" in its place. */
const toolbarStatus = () => within(canvasToolbar()).getByRole("status");
const applyAndTrack = () => within(canvasToolbar()).queryByRole("button", { name: "Apply and track" });
/** Nothing about Curri's writing sits over the pages any more. */
const expectNoCanvasNote = () => {
  expect(screen.queryByText(/Curri is still writing this CV/)).not.toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Ready to send" })).not.toBeInTheDocument();
  expect(screen.getAllByRole("status").every((status) => canvasToolbar().contains(status))).toBe(true);
};

type Sessions = ReturnType<typeof useChatStore.getState>["sessions"];

/**
 * A chat session's run: streaming, "done" (the stream ended by itself), "stopped"
 * (the user stopped it), "error", or "idle" (not started).
 */
const setRun = (run: "streaming" | "done" | "stopped" | "error" | "idle", session = "session-1") =>
  act(() => {
    const streamState = run === "done" || run === "stopped" ? "closed" : run;
    // A run that starts gets its own abort controller (initiateStream); a stop aborts it.
    const previous = useChatStore.getState().sessions[session];
    const starts = run === "streaming" && !isRunAlive(previous?.streamState);
    const abortController = run === "idle" ? null : starts ? new AbortController() : (previous?.abortController ?? new AbortController());
    if (run === "stopped") abortController?.abort();
    useChatStore.setState((state) => ({
      sessions: { ...state.sessions, [session]: { streamState, abortController, messages: [] } } as unknown as Sessions,
    }));
  });

/** Curri runs (or ends its run normally) in the focused chat session. */
const setRunning = (running: boolean) => setRun(running ? "streaming" : "done");

beforeEach(() => {
  jest.clearAllMocks();
  mockCvData = CV;
  mockCvError = null;
  mockSwrFetcher.mockResolvedValue(CV);
  mockCreateApplication.mockResolvedValue({ application: { id: "app-1", cv_metadata_id: CV_ID }, created: true });
  mockUpdateApplication.mockResolvedValue({});
  useUiStore.getState().hideSnackbar();
  useDocumentEditingStore.getState().cleanupDocument(CV_ID);
  useCvSuggestionStore.setState({ byCv: {}, parked: {}, writing: {}, runs: {}, wrote: {} });
  useChatContextStore.getState().reset();
  useChatSessionStore.setState({ focusedSessionId: "session-1" });
  useUiStore.setState({ isChatDrawerOpen: false });
  useChatStore.setState({ sessions: {} });
});

describe("CVWorkspace", () => {
  it("keeps the editor open when a refetch fails while the CV is in hand", () => {
    mockCvError = new Error("Network Error");
    renderWorkspace();

    expect(screen.getByTitle("CV Preview")).toBeInTheDocument();
    expect(previewProps.error).toBeNull();
    expect(screen.queryByText(/failed to load/i)).toBeNull();
  });

  it("shows the error card, not the editor, when the CV never loaded", () => {
    mockCvData = undefined as unknown as CvWithTemplate;
    mockCvError = new Error("Network Error");
    renderWorkspace();

    expect(screen.queryByTitle("CV Preview")).toBeNull();
    expect(screen.getByText(/failed to load/i)).toBeInTheDocument();
  });

  it("shows the Job, Design and Outline tabs", () => {
    renderWorkspace();

    expect(screen.getByRole("heading", { name: "Frontend Engineer" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Design" }));
    expect(screen.getByRole("button", { name: "Save as my template" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search settings" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Outline" }));
    fireEvent.click(screen.getByRole("button", { name: "Show Summary" }));
    expect(doc().section_visibility).toEqual(expect.objectContaining({ summary: false }));
  });

  it("edits a line on click: Enter saves it, Escape keeps the old text", () => {
    renderWorkspace();
    const post = spyOnPage();

    clickLine("summary");
    expect(post).toHaveBeenCalledWith({ type: "EDIT_MODE_TOGGLE", payload: { elementId: "summary", enabled: true } }, expect.anything());
    expect(screen.getByRole("toolbar", { name: "Line" })).toBeInTheDocument();

    // Enter in the page sends EDIT_SAVE with the text.
    act(() => previewProps.onEditSave?.("summary", "New summary"));
    expect(doc().preview_content?.summary).toBe("New summary");
    expect(screen.queryByRole("toolbar", { name: "Line" })).not.toBeInTheDocument();

    // Escape sends EDIT_CANCEL.
    clickLine("summary");
    act(() => previewProps.onEditCancel?.("summary"));
    expect(doc().preview_content?.summary).toBe("New summary");
    expect(useDocumentEditingStore.getState().getInlineEditState(CV_ID)?.isEditingMode).toBe(false);
  });

  it("deletes a bullet from the line toolbar", () => {
    renderWorkspace();
    spyOnPage();

    clickLine("experience.0.highlights.0");
    fireEvent.click(within(screen.getByRole("toolbar", { name: "Line" })).getByRole("button", { name: "Delete" }));

    expect(doc().preview_content?.experience).toEqual([{ position: "Developer", highlights: ["Led the migration"] }]);
  });

  it("adds a line to the chat after saving what was typed", () => {
    renderWorkspace();
    const post = spyOnPage();

    clickLine("experience.0.highlights.0");
    fireEvent.click(within(screen.getByRole("toolbar", { name: "Line" })).getByRole("button", { name: "Add to chat" }));
    expect(post).toHaveBeenCalledWith(
      { type: "TRIGGER_SAVE", payload: { elementId: "experience.0.highlights.0" } },
      expect.anything()
    );

    act(() => previewProps.onEditSave?.("experience.0.highlights.0", "Built five dashboards"));
    expect(useChatContextStore.getState().activeContext).toEqual(
      expect.objectContaining({
        type: "line",
        data: { type: "line", cvId: CV_ID, cvName: "Frontend CV", lineText: "Built five dashboards" },
      })
    );
    expect(useChatContextStore.getState().pendingMessage).toBeNull();
    expect(useUiStore.getState().isChatDrawerOpen).toBe(true);
  });

  it("Add to chat says the chat is full, not that it worked, when the item cap refuses the line", () => {
    for (let i = 0; i < MAX_CONTEXT_ITEMS; i++) {
      useChatContextStore.getState().addToContext(templateChatItem({ id: `t-${i}`, name: `Template ${i}` }));
    }
    mockShowSnackbar.mockClear();
    renderWorkspace();
    spyOnPage();

    clickLine("experience.0.highlights.0");
    fireEvent.click(within(lineToolbar()!).getByRole("button", { name: "Add to chat" }));
    act(() => previewProps.onEditSave?.("experience.0.highlights.0", "Built dashboards"));

    expect(mockShowSnackbar).toHaveBeenCalledTimes(1);
    expect(mockShowSnackbar).toHaveBeenCalledWith("The chat holds up to 20 items. Remove one to add another.", "warning");
    expect(useChatContextStore.getState().pendingMessage).toBeNull();
    expect(useChatContextStore.getState().items).toHaveLength(MAX_CONTEXT_ITEMS);
  });

  it("Rewrite with Curri rewrites the line in the background, out of the chat: the line waits, then shows a tracked change", async () => {
    let answer: (text: string) => void = () => undefined;
    mockRewriteCvLine.mockReturnValue(new Promise<string>((resolve) => (answer = resolve)));
    renderWorkspace();
    const post = spyOnPage();
    const path = "experience.0.highlights.0";

    clickLine(path);
    fireEvent.click(within(lineToolbar()!).getByRole("button", { name: "Rewrite with Curri" }));
    fireEvent.click(within(screen.getByRole("group", { name: "Rewrite with Curri" })).getByRole("button", { name: "Shorter" }));
    // What was typed is saved first; the rewrite starts once the text arrives.
    expect(post).toHaveBeenCalledWith({ type: "TRIGGER_SAVE", payload: { elementId: path } }, expect.anything());
    await act(async () => previewProps.onEditSave?.(path, "Built dashboards"));

    expect(lineToolbar()).not.toBeInTheDocument();
    expect(post).toHaveBeenCalledWith({ type: "REWRITES", payload: { items: [{ path, status: "pending" }] } }, expect.anything());
    expect(mockRewriteCvLine).toHaveBeenCalledWith(CV_ID, {
      path,
      text: "Built dashboards",
      instruction: "shorter",
      provider: "openai",
    });
    // The chat stays out of it.
    expect(useChatContextStore.getState().items).toHaveLength(0);
    expect(useChatContextStore.getState().pendingMessage).toBeNull();
    expect(useUiStore.getState().isChatDrawerOpen).toBe(false);

    await act(async () => answer("Built sales dashboards"));

    expect(getAtPath(doc().preview_content, "experience.0.highlights")).toEqual(["Built sales dashboards", "Led the migration"]);
    expect(useCvSuggestionStore.getState().byCv[CV_ID]).toEqual([
      { path, before: "Built dashboards", after: "Built sales dashboards" },
    ]);
    expect(post).toHaveBeenCalledWith({ type: "REWRITES", payload: { items: [] } }, expect.anything());
    expect(post).toHaveBeenCalledWith(
      { type: "SUGGESTIONS", payload: { items: [{ path, before: "Built dashboards" }], canUndo: true } },
      expect.anything()
    );

    // Undo on the page restores the original.
    fromPage({ type: "SUGGESTION_ACTION", payload: { path, action: "undo" } });
    expect(getAtPath(doc().preview_content, "experience.0.highlights")).toEqual(["Built dashboards", "Led the migration"]);
  });

  it("runs the user's own instruction from the rewrite menu with Enter", async () => {
    mockRewriteCvLine.mockResolvedValue("A summary that names React");
    renderWorkspace();
    spyOnPage();

    clickLine("summary");
    fireEvent.click(within(lineToolbar()!).getByRole("button", { name: "Rewrite with Curri" }));
    const field = screen.getByRole("textbox", { name: "Tell Curri what to change" });
    fireEvent.change(field, { target: { value: "Name React" } });
    await act(async () => {
      fireEvent.submit(field.closest("form")!);
    });
    await act(async () => previewProps.onEditSave?.("summary", "Old summary", true));

    expect(mockRewriteCvLine).toHaveBeenCalledWith(CV_ID, expect.objectContaining({ path: "summary", instruction: "Name React" }));
    expect(doc().preview_content?.summary).toBe("A summary that names React");
    // Accept keeps the text.
    fromPage({ type: "SUGGESTION_ACTION", payload: { path: "summary", action: "accept" } });
    expect(useCvSuggestionStore.getState().byCv[CV_ID]).toEqual([]);
    expect(doc().preview_content?.summary).toBe("A summary that names React");
  });

  it("shows a failed rewrite on its line with Retry, and Retry runs it again", async () => {
    mockRewriteCvLine.mockRejectedValueOnce(new ApiError("Insufficient funds", 402)).mockResolvedValueOnce("Built sales dashboards");
    renderWorkspace();
    const post = spyOnPage();
    const path = "experience.0.highlights.0";

    clickLine(path);
    fireEvent.click(within(lineToolbar()!).getByRole("button", { name: "Rewrite with Curri" }));
    fireEvent.click(screen.getByRole("button", { name: "Stronger" }));
    await act(async () => previewProps.onEditSave?.(path, "Built dashboards"));

    expect(post).toHaveBeenLastCalledWith(
      {
        type: "REWRITES",
        payload: { items: [{ path, status: "error", message: "Not enough credits to rewrite this line." }] },
      },
      expect.anything()
    );
    expect(getAtPath(doc().preview_content, "experience.0.highlights.0")).toBe("Built dashboards");

    await act(async () => fromPage({ type: "REWRITE_ACTION", payload: { path, action: "retry" } }));

    expect(mockRewriteCvLine).toHaveBeenCalledTimes(2);
    expect(mockRewriteCvLine).toHaveBeenLastCalledWith(CV_ID, expect.objectContaining({ path, instruction: "stronger" }));
    expect(getAtPath(doc().preview_content, "experience.0.highlights.0")).toBe("Built sales dashboards");
    expect(post).toHaveBeenCalledWith({ type: "REWRITES", payload: { items: [] } }, expect.anything());
  });

  it("drops a failed rewrite's message once its line is clicked to edit", async () => {
    mockRewriteCvLine.mockRejectedValueOnce(new Error("Network Error"));
    renderWorkspace();
    const post = spyOnPage();

    clickLine("summary");
    fireEvent.click(within(lineToolbar()!).getByRole("button", { name: "Rewrite with Curri" }));
    fireEvent.click(screen.getByRole("button", { name: "Fix grammar" }));
    await act(async () => previewProps.onEditSave?.("summary", "Old summary"));
    expect(post).toHaveBeenLastCalledWith(
      {
        type: "REWRITES",
        payload: { items: [{ path: "summary", status: "error", message: "Curri couldn't rewrite this line." }] },
      },
      expect.anything()
    );

    clickLine("summary");
    expect(post).toHaveBeenCalledWith({ type: "REWRITES", payload: { items: [] } }, expect.anything());
  });

  it("a CV that doesn't save first says so on the line, and Curri isn't asked", async () => {
    mockUpdateCvContent.mockRejectedValueOnce(new Error("offline"));
    renderWorkspace();
    const post = spyOnPage();
    const path = "experience.0.highlights.0";

    clickLine(path);
    fireEvent.click(within(lineToolbar()!).getByRole("button", { name: "Rewrite with Curri" }));
    fireEvent.click(within(screen.getByRole("group", { name: "Rewrite with Curri" })).getByRole("button", { name: "Shorter" }));
    await act(async () => previewProps.onEditSave?.(path, "Built sales dashboards"));

    expect(mockRewriteCvLine).not.toHaveBeenCalled();
    expect(post).toHaveBeenLastCalledWith(
      {
        type: "REWRITES",
        payload: {
          items: [
            { path, status: "error", message: "The CV didn't save, so Curri can't rewrite this line yet. Retry once it saves." },
          ],
        },
      },
      expect.anything()
    );
  });

  it("a CV changed elsewhere says so on the line, and Curri isn't asked", async () => {
    mockUpdateCvContent.mockRejectedValueOnce(new ApiError("Conflict", 409));
    renderWorkspace();
    const post = spyOnPage();
    const path = "experience.0.highlights.0";

    clickLine(path);
    fireEvent.click(within(lineToolbar()!).getByRole("button", { name: "Rewrite with Curri" }));
    fireEvent.click(within(screen.getByRole("group", { name: "Rewrite with Curri" })).getByRole("button", { name: "Shorter" }));
    await act(async () => previewProps.onEditSave?.(path, "Built sales dashboards"));

    expect(mockRewriteCvLine).not.toHaveBeenCalled();
    expect(post).toHaveBeenLastCalledWith(
      {
        type: "REWRITES",
        payload: { items: [{ path, status: "error", message: "This CV changed elsewhere. Reload it, then retry." }] },
      },
      expect.anything()
    );
  });

  it("drops a waiting rewrite once its line holds another text, and leaves the line alone when Curri answers", async () => {
    let answer: (text: string) => void = () => undefined;
    mockRewriteCvLine.mockReturnValue(new Promise<string>((resolve) => (answer = resolve)));
    renderWorkspace();
    const post = spyOnPage();
    const path = "experience.0.highlights.0";
    const lastRewrites = () =>
      (post.mock.calls as unknown as [{ type: string }][]).map(([message]) => message).filter((message) => message.type === "REWRITES").pop();

    clickLine(path);
    fireEvent.click(within(lineToolbar()!).getByRole("button", { name: "Rewrite with Curri" }));
    fireEvent.click(within(screen.getByRole("group", { name: "Rewrite with Curri" })).getByRole("button", { name: "Shorter" }));
    await act(async () => previewProps.onEditSave?.(path, "Built dashboards"));
    expect(post).toHaveBeenCalledWith({ type: "REWRITES", payload: { items: [{ path, status: "pending" }] } }, expect.anything());

    // Another text lands at the path (an agent update, an undo).
    act(() => {
      const content = doc().preview_content;
      useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: setAtPath(content ?? {}, path, "Shipped the dashboards") });
    });
    expect(lastRewrites()).toEqual({ type: "REWRITES", payload: { items: [] } });

    await act(async () => answer("Built sales dashboards"));
    expect(getAtPath(doc().preview_content, path)).toBe("Shipped the dashboards");
    expect(useCvSuggestionStore.getState().byCv[CV_ID] ?? []).toEqual([]);
    expect(lastRewrites()).toEqual({ type: "REWRITES", payload: { items: [] } });
  });

  it("Rewrite with Curri waits while a Curri run writes this CV", () => {
    setRun("streaming");
    renderWorkspace();
    spyOnPage();
    // The run rewrites lines of this CV.
    agentUpdate({ summary: "Tailored summary" });

    clickLine("experience.0.highlights.0");
    const rewrite = within(lineToolbar()!).getByRole("button", { name: "Rewrite with Curri" });
    expect(rewrite).toBeDisabled();
    expect(rewrite.parentElement).toHaveAccessibleDescription(
      "Curri is writing this CV. Rewrite a line once it's done."
    );
  });

  it("draws Curri's rewrites on the page: Undo there puts the old text back, Accept keeps the new", () => {
    renderWorkspace();
    const post = spyOnPage();
    agentUpdate({ summary: "Agent summary" });

    expect(post).toHaveBeenLastCalledWith(
      { type: "SUGGESTIONS", payload: { items: [{ path: "summary", before: "Old summary" }], canUndo: true } },
      expect.anything()
    );
    expect(within(canvasToolbar()).getByRole("button", { name: "Accept all" })).toBeInTheDocument();

    fromPage({ type: "SUGGESTION_ACTION", payload: { path: "summary", action: "undo" } });
    expect(doc().preview_content?.summary).toBe("Old summary");
    expect(useCvSuggestionStore.getState().byCv[CV_ID]).toEqual([]);
    expect(within(canvasToolbar()).queryByRole("button", { name: "Accept all" })).not.toBeInTheDocument();

    agentUpdate({ summary: "Agent summary" });
    fromPage({ type: "SUGGESTION_ACTION", payload: { path: "summary", action: "accept" } });
    expect(doc().preview_content?.summary).toBe("Agent summary");
    expect(useCvSuggestionStore.getState().byCv[CV_ID]).toEqual([]);
  });

  it("Accept all in the canvas toolbar keeps every change", () => {
    renderWorkspace();
    agentUpdate({
      summary: "Agent summary",
      experience: [{ position: "Developer", highlights: ["Built five dashboards", "Led the migration"] }],
    });
    expect(useCvSuggestionStore.getState().byCv[CV_ID]).toHaveLength(2);

    fireEvent.click(within(canvasToolbar()).getByRole("button", { name: "Accept all" }));

    expect(useCvSuggestionStore.getState().byCv[CV_ID]).toBeUndefined();
    expect(doc().preview_content?.summary).toBe("Agent summary");
  });

  it("drops a suggestion when the user edits its line or undoes Curri's update", () => {
    renderWorkspace();
    spyOnPage();
    agentUpdate({ summary: "Agent summary" });
    expect(useCvSuggestionStore.getState().byCv[CV_ID]).toHaveLength(1);

    clickLine("summary");
    act(() => previewProps.onEditSave?.("summary", "My own summary"));
    expect(useCvSuggestionStore.getState().byCv[CV_ID]).toEqual([]);

    agentUpdate({ summary: "Agent summary again" });
    expect(useCvSuggestionStore.getState().byCv[CV_ID]).toHaveLength(1);
    fireEvent.click(within(canvasToolbar()).getByRole("button", { name: "Undo" }));
    expect(doc().preview_content?.summary).toBe("My own summary");
    expect(useCvSuggestionStore.getState().byCv[CV_ID]).toEqual([]);
  });

  it("refuses Undo when the CV no longer holds Curri's text at that path", () => {
    renderWorkspace();
    act(() => {
      useCvSuggestionStore.setState({ byCv: { [CV_ID]: [{ path: "summary", before: "Older", after: "Not on the CV" }] } });
    });

    fromPage({ type: "SUGGESTION_ACTION", payload: { path: "summary", action: "undo" } });

    expect(doc().preview_content?.summary).toBe("Old summary");
    expect(mockShowSnackbar).toHaveBeenCalledWith(expect.stringContaining("can't be undone"), "warning");
    expect(useCvSuggestionStore.getState().byCv[CV_ID]).toEqual([]);
  });

  it("moves the page's style revision on when Ctrl+Z and Ctrl+Y undo and redo a style change", () => {
    renderWorkspace();
    const blue = { colors: { primary: "#1d4ed8" } };
    act(() => useDocumentEditingStore.getState().updateDocument(CV_ID, { style_overrides: blue }));
    const changed = previewProps.styleRevision ?? 0;

    fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });

    expect(doc().style_overrides).toEqual({});
    expect(previewProps.styleRevision).toBe(changed + 1);
    expect(previewProps.styles).not.toEqual(expect.objectContaining(blue));

    fireEvent.keyDown(document.body, { key: "y", ctrlKey: true });

    expect(doc().style_overrides).toEqual(blue);
    expect(previewProps.styleRevision).toBe(changed + 2);
  });

  it("records no change for an appended bullet or a field that was empty", () => {
    renderWorkspace();
    agentUpdate({
      headline: "Frontend engineer",
      experience: [{ position: "Developer", highlights: ["Built dashboards", "Led the migration", "Cut load time by 40%"] }],
    });

    expect(useCvSuggestionStore.getState().byCv[CV_ID] ?? []).toEqual([]);
  });

  it("saves a moment after a change: Saving..., then Saved; a failed save offers Retry", async () => {
    jest.useFakeTimers();
    try {
      renderWorkspace();
      spyOnPage();
      expect(within(canvasToolbar()).getByRole("status")).toHaveTextContent("Saved");

      clickLine("summary");
      act(() => previewProps.onEditSave?.("summary", "New summary"));
      // Nothing new while the change waits its moment.
      expect(within(canvasToolbar()).getByRole("status")).toHaveTextContent("Saved");

      await act(async () => {
        jest.advanceTimersByTime(800);
      });
      expect(mockUpdateCvContent).toHaveBeenCalledWith(
        CV_ID,
        expect.objectContaining({ preview_content: expect.objectContaining({ summary: "New summary" }) }),
        { keepalive: false }
      );
      expect(within(canvasToolbar()).getByRole("status")).toHaveTextContent("Saved");

      mockUpdateCvContent.mockRejectedValueOnce(new Error("offline"));
      clickLine("summary");
      act(() => previewProps.onEditSave?.("summary", "Newer summary"));
      await act(async () => {
        jest.advanceTimersByTime(800);
      });
      expect(within(canvasToolbar()).getByRole("status")).toHaveTextContent("Not saved");

      await act(async () => {
        fireEvent.click(within(canvasToolbar()).getByRole("button", { name: "Retry" }));
      });
      expect(mockUpdateCvContent).toHaveBeenLastCalledWith(
        CV_ID,
        expect.objectContaining({ preview_content: expect.objectContaining({ summary: "Newer summary" }) }),
        { keepalive: false }
      );
      expect(within(canvasToolbar()).getByRole("status")).toHaveTextContent("Saved");
    } finally {
      jest.useRealTimers();
    }
  });

  it("disables Undo on the page while Curri is working", () => {
    setRunning(true);
    renderWorkspace();
    const post = spyOnPage();
    agentUpdate({ summary: "Agent summary" });

    expect(post).toHaveBeenLastCalledWith(
      { type: "SUGGESTIONS", payload: { items: [{ path: "summary", before: "Old summary" }], canUndo: false } },
      expect.anything()
    );
  });

  it("while Curri writes a new CV: the page fills in, edits wait, and then it is ready to send", async () => {
    setRunning(true);
    renderWorkspace();
    const post = spyOnPage();
    act(() => useCvSuggestionStore.getState().markWriting(CV_ID, "session-1"));

    expect(toolbarStatus()).toHaveTextContent("Curri is writing");
    expect(toolbarStatus()).not.toHaveTextContent("Saved");
    expectNoCanvasNote();
    expect(post).toHaveBeenCalledWith({ type: "WRITING", payload: { active: true, keywords: ["React", "TypeScript"] } }, expect.anything());
    // No tracked changes while it writes.
    agentUpdate({ summary: "Tailored summary" });
    expect(useCvSuggestionStore.getState().byCv[CV_ID] ?? []).toEqual([]);

    fromPage({ type: "EDIT_BLOCKED", payload: { elementId: "summary" } });
    expect(mockShowSnackbar).toHaveBeenCalledWith(expect.stringContaining("Curri is still writing this CV"), "info");

    setRunning(false);
    expect(post).toHaveBeenCalledWith({ type: "WRITING", payload: { active: false, keywords: ["React", "TypeScript"] } }, expect.anything());
    expect(toolbarStatus()).toHaveTextContent("Saved");
    expect(toolbarStatus()).not.toHaveTextContent("Curri is writing");
    expectNoCanvasNote();
    expect(applyAndTrack()).toHaveClass("MuiButton-outlined");
    await act(async () => {
      fireEvent.click(applyAndTrack()!);
    });
    expect(mockCreateApplication).toHaveBeenCalledWith(
      expect.objectContaining({ posting_id: "posting-1", cv_id: CV_ID, status: "APPLIED" })
    );
    expect(mockPush).toHaveBeenCalledWith("/dashboard/applications?cv=cv-1");
    expect(within(canvasToolbar()).getByRole("button", { name: "Tracked in Applications" })).toBeInTheDocument();
    expect(applyAndTrack()).not.toBeInTheDocument();
  });

  describe("Apply and track when the job already has an application", () => {
    const readyToApply = () => {
      setRunning(true);
      renderWorkspace();
      spyOnPage();
      act(() => useCvSuggestionStore.getState().markWriting(CV_ID, "session-1"));
      agentUpdate({ summary: "Tailored summary" });
      setRunning(false);
    };
    const clickApply = () =>
      act(async () => {
        fireEvent.click(applyAndTrack()!);
      });

    it("moves the application it already had to this CV and says it was already there", async () => {
      mockCreateApplication.mockResolvedValue({ application: { id: "app-9", cv_metadata_id: "cv-other" }, created: false });
      readyToApply();

      await clickApply();

      expect(mockUpdateApplication).toHaveBeenCalledWith("app-9", { cv_id: CV_ID });
      expect(mockShowSnackbar).toHaveBeenCalledWith("This job was already in Applications. It now has this CV.", "success");
      expect(mockPush).toHaveBeenCalledWith("/dashboard/applications?cv=cv-1");
    });

    it("leaves an application that already has this CV alone", async () => {
      mockCreateApplication.mockResolvedValue({ application: { id: "app-9", cv_metadata_id: CV_ID }, created: false });
      readyToApply();

      await clickApply();

      expect(mockUpdateApplication).not.toHaveBeenCalled();
    });

    it("says so and stays when the application cannot be moved to this CV", async () => {
      mockCreateApplication.mockResolvedValue({ application: { id: "app-9", cv_metadata_id: null }, created: false });
      mockUpdateApplication.mockRejectedValueOnce(new Error("offline"));
      readyToApply();

      await clickApply();

      expect(mockShowSnackbar).toHaveBeenCalledWith(expect.stringContaining("could not switch it to this CV"), "warning");
      expect(mockPush).not.toHaveBeenCalled();
      expect(applyAndTrack()).toBeInTheDocument();
    });
  });

  it("a run that ends without writing to the CV (Curri asked a question) offers nothing", () => {
    setRunning(true);
    renderWorkspace();
    spyOnPage();
    act(() => useCvSuggestionStore.getState().markWriting(CV_ID, "session-1"));
    expect(toolbarStatus()).toHaveTextContent("Curri is writing");

    setRunning(false);
    expect(toolbarStatus()).toHaveTextContent("Saved");
    expect(applyAndTrack()).not.toBeInTheDocument();
    expectNoCanvasNote();
  });

  it("a run that wrote to the CV and was stopped offers nothing", () => {
    setRun("streaming");
    renderWorkspace();
    spyOnPage();
    act(() => useCvSuggestionStore.getState().markWriting(CV_ID, "session-1"));
    agentUpdate({ summary: "Tailored summary" });

    setRun("stopped");
    expect(toolbarStatus()).not.toHaveTextContent("Curri is writing");
    expect(applyAndTrack()).not.toBeInTheDocument();
  });

  it("a write that lands after the run's end still makes the CV ready to send", () => {
    setRun("streaming");
    renderWorkspace();
    spyOnPage();
    act(() => useCvSuggestionStore.getState().markWriting(CV_ID, "session-1"));

    setRun("done");
    expect(applyAndTrack()).not.toBeInTheDocument();
    // The run's last batch of sections flushes after its end event.
    agentUpdate({ summary: "Tailored summary" });
    expect(applyAndTrack()).toBeInTheDocument();
    expect(useCvSuggestionStore.getState().writing[CV_ID]).toBeUndefined();
  });

  it("what an earlier run of the same chat wrote does not count for the next one", () => {
    setRun("streaming");
    renderWorkspace();
    spyOnPage();
    act(() => useCvSuggestionStore.getState().markWriting(CV_ID, "session-1"));
    agentUpdate({ summary: "Tailored summary" });
    setRun("stopped");

    // The same chat runs again on the CV and only asks a question.
    act(() => useCvSuggestionStore.getState().markWriting(CV_ID, "session-1"));
    setRun("streaming");
    expect(toolbarStatus()).toHaveTextContent("Curri is writing");
    setRun("done");
    expect(applyAndTrack()).not.toBeInTheDocument();
  });

  it("deletes a whole entry from a line inside it, after an inline confirm", () => {
    renderWorkspace();
    spyOnPage();

    clickLine("experience.0.position", "experience.0");
    fireEvent.click(screen.getByRole("button", { name: "Delete entry" }));
    fireEvent.click(within(screen.getByRole("group", { name: "Delete this entry?" })).getByRole("button", { name: "Delete" }));

    expect(doc().preview_content?.experience).toEqual([]);
    expect(lineToolbar()).not.toBeInTheDocument();
  });

  it("offers no Delete entry on a line that is not inside an entry", () => {
    renderWorkspace();
    spyOnPage();

    clickLine("summary", "summary");
    expect(within(lineToolbar()!).queryByRole("button", { name: "Delete entry" })).not.toBeInTheDocument();
  });

  it("Tab from the line reaches the toolbar, which stays after the save and acts on the saved text", () => {
    renderWorkspace();
    const post = spyOnPage();

    clickLine("experience.0.highlights.0");
    fromPage({ type: "EDIT_TAB", payload: { elementId: "experience.0.highlights.0" } });
    expect(within(lineToolbar()!).getByRole("button", { name: "Rewrite with Curri" })).toHaveFocus();

    // Leaving the line saves it.
    act(() => previewProps.onEditSave?.("experience.0.highlights.0", "Built five dashboards"));
    expect(lineToolbar()).toBeInTheDocument();

    post.mockClear();
    fireEvent.click(within(lineToolbar()!).getByRole("button", { name: "Add to chat" }));
    expect(post).not.toHaveBeenCalledWith(expect.objectContaining({ type: "TRIGGER_SAVE" }), expect.anything());
    expect(useChatContextStore.getState().activeContext?.data).toEqual(
      expect.objectContaining({ lineText: "Built five dashboards" })
    );
  });

  it("closes the toolbar on Escape, and on Done after a save", () => {
    renderWorkspace();
    spyOnPage();

    clickLine("summary");
    act(() => previewProps.onEditCancel?.("summary"));
    expect(lineToolbar()).not.toBeInTheDocument();

    clickLine("summary");
    fireEvent.click(within(lineToolbar()!).getByRole("button", { name: "Done" }));
    act(() => previewProps.onEditSave?.("summary", "Old summary"));
    expect(lineToolbar()).not.toBeInTheDocument();
  });

  it("drops a toolbar action whose text never arrives, and a click on another line drops it too", () => {
    jest.useFakeTimers();
    try {
      renderWorkspace();
      spyOnPage();

      clickLine("summary");
      fireEvent.click(within(lineToolbar()!).getByRole("button", { name: "Add to chat" }));
      act(() => {
        jest.advanceTimersByTime(1000);
      });
      expect(useDocumentEditingStore.getState().getInlineEditState(CV_ID)?.isEditingMode).toBe(false);
      // The line is no longer edited on the page: Done closes the toolbar at once.
      fireEvent.click(within(lineToolbar()!).getByRole("button", { name: "Done" }));
      expect(lineToolbar()).not.toBeInTheDocument();
      expect(useChatContextStore.getState().activeContext).toBeNull();

      clickLine("experience.0.highlights.0");
      fireEvent.click(within(lineToolbar()!).getByRole("button", { name: "Add to chat" }));
      clickLine("summary");
      act(() => previewProps.onEditSave?.("experience.0.highlights.0", "Built dashboards"));
      expect(useChatContextStore.getState().activeContext).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it("keeps an added bullet's edit for the next content update", () => {
    renderWorkspace();
    const post = spyOnPage();

    clickLine("experience.0.highlights.0");
    act(() => previewProps.onEditCancel?.("experience.0.highlights.0"));
    clickLine("experience.0.highlights.0");
    fireEvent.click(within(lineToolbar()!).getByRole("button", { name: "Add bullet" }));
    act(() => previewProps.onEditSave?.("experience.0.highlights.0", "Built dashboards"));

    expect(doc().preview_content?.experience).toEqual([
      { position: "Developer", highlights: ["Built dashboards", "", "Led the migration"] },
    ]);
    expect(post).toHaveBeenCalledWith(
      { type: "EDIT_MODE_TOGGLE", payload: { elementId: "experience.0.highlights.1", enabled: true, pending: true } },
      expect.anything()
    );
  });

  it("leaves another line alone when a cancelled new bullet's path no longer holds it", () => {
    renderWorkspace();
    spyOnPage();

    clickLine("experience.0.highlights.0");
    fireEvent.click(within(lineToolbar()!).getByRole("button", { name: "Add bullet" }));
    act(() => previewProps.onEditSave?.("experience.0.highlights.0", "Built dashboards"));
    // Curri replaces the list while the new bullet is edited.
    agentUpdate({ experience: [{ position: "Developer", highlights: ["Shipped the app", "Led the migration"] }] });

    act(() => previewProps.onEditCancel?.("experience.0.highlights.1"));
    expect(doc().preview_content?.experience).toEqual([
      { position: "Developer", highlights: ["Shipped the app", "Led the migration"] },
    ]);
  });

  it("draws Curri's changes again on a new page (READY)", () => {
    renderWorkspace();
    agentUpdate({ summary: "Agent summary" });
    const post = spyOnPage();

    fromPage({ type: "READY", payload: { timestamp: 1 } });
    expect(post).toHaveBeenCalledWith(
      { type: "SUGGESTIONS", payload: { items: [{ path: "summary", before: "Old summary" }], canUndo: true } },
      expect.anything()
    );
  });

  it("moves the toolbar with the page's scroll and hides it while the line is out of view", () => {
    const height = jest.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(800);
    try {
      renderWorkspace();
      spyOnPage();
      const view = (screen.getByTitle("CV Preview") as HTMLIFrameElement).contentWindow!;
      // As in a browser: the frame has its own origin, so reading its scroll position throws.
      for (const name of ["scrollX", "scrollY"]) {
        Object.defineProperty(view, name, {
          configurable: true,
          get() {
            throw new DOMException("Blocked a frame from accessing a cross-origin frame.", "SecurityError");
          },
        });
      }
      let scrolled = 0;
      const scrollTo = (y: number) =>
        act(() => {
          const dy = y - scrolled;
          scrolled = y;
          window.dispatchEvent(
            new MessageEvent("message", { data: { type: "PAGE_SCROLL", payload: { dx: 0, dy } }, source: view })
          );
        });

      clickLine("summary");
      scrollTo(30);
      expect(lineToolbar()).toBeInTheDocument();
      scrollTo(200);
      expect(lineToolbar()).not.toBeInTheDocument();
      scrollTo(0);
      expect(lineToolbar()).toBeInTheDocument();
    } finally {
      height.mockRestore();
    }
  });

  it("Reset all changes, in the More menu, undoes every change since the CV opened; Redo brings them back", () => {
    renderWorkspace();
    act(() => {
      useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: { summary: "Changed" } });
      useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: { summary: "Changed again" } });
    });

    fireEvent.click(within(canvasToolbar()).getByRole("button", { name: /more/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Reset all changes" }));
    const confirm = screen.getByRole("group", { name: "Reset all changes" });
    expect(confirm).toHaveTextContent("Reset all changes since you opened this CV?");
    fireEvent.click(within(confirm).getByRole("button", { name: "Reset" }));

    expect(doc().preview_content?.summary).toBe("Old summary");
    // One step: Undo takes the reset back.
    fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });
    expect(doc().preview_content?.summary).toBe("Changed again");
  });

  it("keeps the CV as it is when Reset is answered with Keep", () => {
    renderWorkspace();
    act(() => useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: { summary: "Changed" } }));
    fireEvent.click(within(canvasToolbar()).getByRole("button", { name: /more/i }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Reset all changes" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep" }));
    expect(screen.queryByRole("group", { name: "Reset all changes" })).not.toBeInTheDocument();
    expect(doc().preview_content?.summary).toBe("Changed");
  });

  it("an unchanged commit (a date line clicked and left) changes nothing and saves nothing", async () => {
    jest.useFakeTimers();
    try {
      renderWorkspace();
      spyOnPage();
      clickLine("summary");
      act(() => previewProps.onEditSave?.("summary", "Old summary, as the page shows it", true));
      await act(async () => {
        jest.advanceTimersByTime(800);
      });
      expect(doc().preview_content?.summary).toBe("Old summary");
      expect(useDocumentEditingStore.getState().getDocumentState(CV_ID)?.isDirty).toBe(false);
      expect(mockUpdateCvContent).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it("an unrelated run does not hold the save; a run writing this CV does, until it finishes", async () => {
    jest.useFakeTimers();
    try {
      setRun("streaming", "other-chat");
      renderWorkspace();
      spyOnPage();
      clickLine("summary");
      act(() => previewProps.onEditSave?.("summary", "Typed while another chat runs"));
      await act(async () => {
        jest.advanceTimersByTime(800);
      });
      expect(mockUpdateCvContent).toHaveBeenCalledTimes(1);

      act(() => useCvSuggestionStore.getState().markWriting(CV_ID, "session-1"));
      setRun("streaming");
      act(() =>
        useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: { summary: "Unsaved" } })
      );
      await act(async () => {
        jest.advanceTimersByTime(800);
      });
      expect(mockUpdateCvContent).toHaveBeenCalledTimes(1);
      expect(toolbarStatus()).toHaveTextContent("Curri is writing");

      setRun("done");
      await act(async () => {
        jest.advanceTimersByTime(800);
      });
      expect(mockUpdateCvContent).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it("keeps writing when the user switches to another chat, and offers nothing after a stopped run", () => {
    setRun("streaming");
    renderWorkspace();
    spyOnPage();
    act(() => useCvSuggestionStore.getState().markWriting(CV_ID, "session-1"));
    agentUpdate({ summary: "Tailored summary" });
    expect(toolbarStatus()).toHaveTextContent("Curri is writing");

    act(() => useChatSessionStore.setState({ focusedSessionId: "other-chat" }));
    setRun("idle", "other-chat");
    expect(toolbarStatus()).toHaveTextContent("Curri is writing");
    expect(useCvSuggestionStore.getState().writing[CV_ID]).toBe("session-1");

    setRun("stopped");
    expect(toolbarStatus()).not.toHaveTextContent("Curri is writing");
    expect(applyAndTrack()).not.toBeInTheDocument();
    expect(useCvSuggestionStore.getState().writing[CV_ID]).toBeUndefined();
  });

  it("keeps the tailor's writing mark until its run starts", () => {
    setRun("idle");
    act(() => useCvSuggestionStore.getState().markWriting(CV_ID, "session-1"));
    renderWorkspace();
    expect(useCvSuggestionStore.getState().writing[CV_ID]).toBe("session-1");
    setRun("streaming");
    expect(toolbarStatus()).toHaveTextContent("Curri is writing");
  });

  it("after a reload, a reconnecting run whose task was started for this CV is writing it", async () => {
    mockGetActiveTask.mockResolvedValue({ taskId: "t-1", sessionId: "session-1", cvId: CV_ID, canReconnect: true });
    renderWorkspace();
    spyOnPage();
    await act(async () => {
      useChatStore.setState({ sessions: { "session-1": { streamState: "reconnecting", messages: [] } } as unknown as Sessions });
    });
    expect(mockGetActiveTask).toHaveBeenCalledWith("session-1");
    expect(useCvSuggestionStore.getState().writing[CV_ID]).toBe("session-1");
    expect(toolbarStatus()).toHaveTextContent("Curri is writing");
  });

  it("offers no Apply and track after a failed run", () => {
    setRun("streaming");
    renderWorkspace();
    spyOnPage();
    act(() => useCvSuggestionStore.getState().markWriting(CV_ID, "session-1"));
    agentUpdate({ summary: "Tailored summary" });
    setRun("error");
    expect(toolbarStatus()).not.toHaveTextContent("Curri is writing");
    expect(applyAndTrack()).not.toBeInTheDocument();
  });

  it("sends unsaved changes as a keepalive request when the page is hidden or unloads", async () => {
    renderWorkspace();
    act(() => useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: { summary: "Leaving" } }));
    await act(async () => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(mockUpdateCvContent).toHaveBeenCalledWith(
      CV_ID,
      expect.objectContaining({ preview_content: { summary: "Leaving" } }),
      { keepalive: true }
    );
  });

  it("does not save on leaving while Curri writes the CV", () => {
    setRun("streaming");
    const { unmount } = renderWorkspace();
    act(() => {
      useCvSuggestionStore.getState().markWriting(CV_ID, "session-1");
      useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: { summary: "Mid-run" } });
    });
    unmount();
    expect(mockUpdateCvContent).not.toHaveBeenCalled();
  });

  it("says Changed elsewhere when the server refuses a save, and Reload brings the server's CV", async () => {
    jest.useFakeTimers();
    try {
      // As the API client rejects: an ApiError with the status code.
      mockUpdateCvContent.mockRejectedValueOnce(Object.assign(new Error("This CV changed elsewhere."), { statusCode: 409 }));
      renderWorkspace();
      spyOnPage();
      clickLine("summary");
      act(() => previewProps.onEditSave?.("summary", "Mine"));
      await act(async () => {
        jest.advanceTimersByTime(800);
      });
      expect(within(canvasToolbar()).getByRole("status")).toHaveTextContent("Changed elsewhere");

      await act(async () => {
        fireEvent.click(within(canvasToolbar()).getByRole("button", { name: "Reload" }));
      });
      expect(mockSwrFetcher).toHaveBeenCalledWith(`/api/v1/cvs/${CV_ID}/view`);
      expect(mockMutateCvData).toHaveBeenCalledWith(CV, { revalidate: false });
      expect(doc().preview_content?.summary).toBe("Old summary");
      expect(within(canvasToolbar()).getByRole("status")).toHaveTextContent("Saved");
    } finally {
      jest.useRealTimers();
    }
  });

  it("keeps the user's changes and the conflict when Reload cannot fetch the CV", async () => {
    jest.useFakeTimers();
    try {
      mockUpdateCvContent.mockRejectedValueOnce(Object.assign(new Error("This CV changed elsewhere."), { statusCode: 409 }));
      mockSwrFetcher.mockRejectedValueOnce(new Error("offline"));
      renderWorkspace();
      spyOnPage();
      clickLine("summary");
      act(() => previewProps.onEditSave?.("summary", "Mine"));
      await act(async () => {
        jest.advanceTimersByTime(800);
      });

      await act(async () => {
        fireEvent.click(within(canvasToolbar()).getByRole("button", { name: "Reload" }));
      });
      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not reload the CV. Your changes are still here.", "error");
      expect(mockMutateCvData).not.toHaveBeenCalled();
      expect(doc().preview_content?.summary).toBe("Mine");
      expect(within(canvasToolbar()).getByRole("status")).toHaveTextContent("Changed elsewhere");
    } finally {
      jest.useRealTimers();
    }
  });

  it("Favorite takes the server's new version and favorite state, so a second click removes it and the next save is not stale", async () => {
    const savedAt = "2099-10-30T09:00:00.000Z";
    mockMutateCvData.mockImplementationOnce(() => {
      mockCvData = { ...CV, is_favorite: true, updated_at: savedAt } as unknown as CvWithTemplate;
      return Promise.resolve(mockCvData);
    });
    renderWorkspace();
    spyOnPage();
    const state = () => useDocumentEditingStore.getState().getDocumentState(CV_ID)!;

    await act(async () => {
      fireEvent.click(within(canvasToolbar()).getByRole("button", { name: "Favorite" }));
    });
    expect(mockToggleFavorite).toHaveBeenLastCalledWith(CV_ID, false);
    expect(state().serverUpdatedAt).toBe(savedAt);
    expect(state().isDirty).toBe(false);
    expect(doc().is_favorite).toBe(true);

    await act(async () => {
      fireEvent.click(within(canvasToolbar()).getByRole("button", { name: "Favorite" }));
    });
    expect(mockToggleFavorite).toHaveBeenLastCalledWith(CV_ID, true);

    // The next save expects the version Favorite left.
    act(() => useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: { summary: "After favorite" } }));
    await act(async () => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(mockUpdateCvContent).toHaveBeenCalledWith(
      CV_ID,
      expect.objectContaining({ expected_updated_at: savedAt }),
      expect.anything()
    );
  });

  it("Finalize takes the server's new version and status without touching the user's edits", async () => {
    const savedAt = "2099-10-30T09:30:00.000Z";
    mockMutateCvData.mockImplementationOnce(() => {
      mockCvData = { ...CV, status: "FINALIZED", updated_at: savedAt } as unknown as CvWithTemplate;
      return Promise.resolve(mockCvData);
    });
    renderWorkspace();
    spyOnPage();
    act(() => useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: { summary: "Typed" } }));

    await act(async () => {
      fireEvent.click(within(canvasToolbar()).getByRole("button", { name: "Finalize and PDF" }));
    });
    const state = useDocumentEditingStore.getState().getDocumentState(CV_ID)!;
    // The workspace asks for a missing photo in its own confirm, so finalizeCv keeps quiet about it.
    expect(mockFinalizeCv).toHaveBeenCalledWith(CV_ID, { photoPrompt: true });
    expect(state.serverUpdatedAt).toBe(savedAt);
    expect(doc().status).toBe("FINALIZED");
    expect(doc().preview_content?.summary).toBe("Typed");
    // What was typed went to the server before the export, so the version it left is the one saved.
    expect(mockUpdateCvContent).toHaveBeenCalledTimes(1);
    expect(state.isDirty).toBe(false);
  });

  describe("saving around Finalize and Favorite", () => {
    it("Finalize saves the pending changes first and holds the autosave while the PDF is made", async () => {
      jest.useFakeTimers();
      try {
        let done: () => void = () => undefined;
        mockFinalizeCv.mockImplementationOnce(() => new Promise<void>((resolve) => (done = resolve)));
        renderWorkspace();
        spyOnPage();
        act(() => useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: { summary: "Typed" } }));

        await act(async () => {
          fireEvent.click(within(canvasToolbar()).getByRole("button", { name: "Finalize and PDF" }));
        });
        // The save went before the export, without waiting for the autosave delay.
        expect(mockUpdateCvContent).toHaveBeenCalledTimes(1);
        expect(mockUpdateCvContent.mock.invocationCallOrder[0]).toBeLessThan(mockFinalizeCv.mock.invocationCallOrder[0]);

        // A change typed during the export waits for it to end.
        act(() => useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: { summary: "Later" } }));
        await act(async () => {
          jest.advanceTimersByTime(2000);
        });
        expect(mockUpdateCvContent).toHaveBeenCalledTimes(1);

        await act(async () => done());
        expect(mockUpdateCvContent).toHaveBeenCalledTimes(2);
      } finally {
        jest.useRealTimers();
      }
    });

    it("Finalize waits for a line still being edited, so its save carries the line", async () => {
      renderWorkspace();
      spyOnPage();
      act(() => useDocumentEditingStore.getState().startEdit(CV_ID, "summary", "Before"));

      await act(async () => {
        fireEvent.click(within(canvasToolbar()).getByRole("button", { name: "Finalize and PDF" }));
      });
      expect(mockUpdateCvContent).not.toHaveBeenCalled();
      expect(mockFinalizeCv).not.toHaveBeenCalled();

      // The page reports the line's text a moment after the click
      await act(async () => {
        useDocumentEditingStore.getState().saveEdit(CV_ID, "summary", "Typed before Finalize");
      });

      expect(mockUpdateCvContent).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(mockUpdateCvContent.mock.calls[0])).toContain("Typed before Finalize");
      expect(mockUpdateCvContent.mock.invocationCallOrder[0]).toBeLessThan(mockFinalizeCv.mock.invocationCallOrder[0]);
    });

    it("Finalize does not start when the save before it fails", async () => {
      mockUpdateCvContent.mockRejectedValueOnce(new Error("offline"));
      renderWorkspace();
      spyOnPage();
      act(() => useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: { summary: "Typed" } }));

      await act(async () => {
        fireEvent.click(within(canvasToolbar()).getByRole("button", { name: "Finalize and PDF" }));
      });

      expect(mockFinalizeCv).not.toHaveBeenCalled();
      expect(within(canvasToolbar()).getByRole("status")).toHaveTextContent("Not saved");
    });

    it("Favorite saves the pending changes before it changes the CV", async () => {
      renderWorkspace();
      spyOnPage();
      act(() => useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: { summary: "Typed" } }));

      await act(async () => {
        fireEvent.click(within(canvasToolbar()).getByRole("button", { name: "Favorite" }));
      });

      expect(mockUpdateCvContent).toHaveBeenCalledTimes(1);
      expect(mockUpdateCvContent.mock.invocationCallOrder[0]).toBeLessThan(mockToggleFavorite.mock.invocationCallOrder[0]);
    });
  });

  it("says so when the last changes are not saved as the workspace closes, but stays quiet when the page unloads", async () => {
    const { unmount } = renderWorkspace();
    act(() => useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: { summary: "Unloading" } }));
    mockUpdateCvContent.mockRejectedValueOnce(new Error("offline"));
    await act(async () => {
      window.dispatchEvent(new Event("pagehide"));
    });
    expect(useUiStore.getState().snackbar.isOpen).toBe(false);

    mockUpdateCvContent.mockRejectedValueOnce(new Error("offline"));
    await act(async () => {
      unmount();
    });
    expect(useUiStore.getState().snackbar).toEqual(
      expect.objectContaining({
        isOpen: true,
        severity: "error",
        message: 'Your last changes to "Frontend CV" were not saved.',
      })
    );
  });

  it("tells the user when Curri changed the line they were editing", () => {
    renderWorkspace();
    spyOnPage();
    fromPage({ type: "EDIT_CANCEL", payload: { elementId: "summary" } });
    expect(mockShowSnackbar).not.toHaveBeenCalled();

    fromPage({ type: "EDIT_CANCEL", payload: { elementId: "summary", reason: "content-changed" } });
    expect(mockShowSnackbar).toHaveBeenCalledWith("Curri changed this line while you were editing it.", "info");
  });

  it("keeps a suggestion on its line when a bullet above it is deleted", () => {
    renderWorkspace();
    const post = spyOnPage();
    agentUpdate({
      experience: [{ position: "Developer", highlights: ["Built dashboards", "Led the migration to React"] }],
    });
    expect(useCvSuggestionStore.getState().byCv[CV_ID]?.map((item) => item.path)).toEqual(["experience.0.highlights.1"]);

    clickLine("experience.0.highlights.0");
    fireEvent.click(within(screen.getByRole("toolbar", { name: "Line" })).getByRole("button", { name: "Delete" }));

    expect(useCvSuggestionStore.getState().byCv[CV_ID]?.map((item) => item.path)).toEqual(["experience.0.highlights.0"]);
    expect(useCvSuggestionStore.getState().parked[CV_ID]).toBeUndefined();
    expect(post).toHaveBeenLastCalledWith(
      {
        type: "SUGGESTIONS",
        payload: { items: [{ path: "experience.0.highlights.0", before: "Led the migration" }], canUndo: true },
      },
      expect.anything()
    );
  });

  it("moves a suggestion down with its line when a bullet is added above it", () => {
    renderWorkspace();
    spyOnPage();
    agentUpdate({
      experience: [{ position: "Developer", highlights: ["Built dashboards", "Led the migration to React"] }],
    });

    clickLine("experience.0.highlights.0");
    fireEvent.click(within(screen.getByRole("toolbar", { name: "Line" })).getByRole("button", { name: "Add bullet" }));
    act(() => previewProps.onEditSave?.("experience.0.highlights.0", "Built dashboards"));

    expect(useCvSuggestionStore.getState().byCv[CV_ID]?.map((item) => item.path)).toEqual(["experience.0.highlights.2"]);
  });

  it("ignores a page message with an unknown action", () => {
    renderWorkspace();
    spyOnPage();
    agentUpdate({ summary: "Agent summary" });
    fromPage({ type: "SUGGESTION_ACTION", payload: { path: "summary", action: "reject" } });
    expect(useCvSuggestionStore.getState().byCv[CV_ID]).toHaveLength(1);
  });

  it("puts Curri's mark back when Ctrl+Y redoes the update a Ctrl+Z took back", () => {
    renderWorkspace();
    spyOnPage();
    agentUpdate({ summary: "Agent summary" });
    fireEvent.keyDown(document.body, { key: "z", ctrlKey: true });
    expect(useCvSuggestionStore.getState().byCv[CV_ID]).toEqual([]);
    fireEvent.keyDown(document.body, { key: "y", ctrlKey: true });
    expect(useCvSuggestionStore.getState().byCv[CV_ID]).toEqual([
      { path: "summary", before: "Old summary", after: "Agent summary" },
    ]);
  });

});

describe("CVWorkspace photo", () => {
  const photoClick = (hasPhoto: boolean) =>
    act(() => previewProps.onPhotoClick?.({ hasPhoto, bounds: { x: 30, y: 120, width: 72, height: 90 } }));
  const photoToolbar = () => screen.queryByRole("toolbar", { name: "Photo" });
  // Also finds the pill while it is hidden (its accessible role is gone, the element stays).
  const mountedPhotoToolbar = () => screen.queryByLabelText("Photo", { selector: '[role="toolbar"]' });

  beforeEach(() => {
    usePhotoStore.setState({ photoRevision: 0, photoChanging: false });
    mockDeleteCvPhoto.mockResolvedValue(undefined);
    mockGetCvPhoto.mockResolvedValue({ photo: "data:image/jpeg;base64,AA", original: "data:image/jpeg;base64,AA", focus: null, own: true });
  });

  it("opens the photo toolbar over the photo: Add photo for the placeholder, Replace photo and Remove for a CV's own photo", async () => {
    renderWorkspace();

    photoClick(false);
    expect(within(photoToolbar()!).getByRole("button", { name: "Add photo" })).toBeInTheDocument();
    expect(within(photoToolbar()!).queryByRole("button", { name: "Remove" })).not.toBeInTheDocument();

    photoClick(true);
    expect(within(photoToolbar()!).getByRole("button", { name: "Replace photo" })).toBeInTheDocument();
    expect(await within(photoToolbar()!).findByRole("button", { name: "Remove" })).toBeInTheDocument();
    expect(mockGetCvPhoto).toHaveBeenCalledWith(CV_ID);
  });

  it("closes the pill on Adjust and opens the Design tab's Photo group, even from a closed panel", async () => {
    localStorage.setItem("curri_workspace_inspector_open", "0");
    mockGetCvPhoto.mockResolvedValue({ photo: "data:image/jpeg;base64,AA", original: "data:image/jpeg;base64,AA", focus: null, own: true });
    mockCvData = { ...mockCvData, template: { ...mockCvData.template, has_photo_spot: true } } as unknown as CvWithTemplate;
    try {
      renderWorkspace();
      expect(screen.queryByRole("tablist", { name: "CV inspector" })).not.toBeInTheDocument();

      photoClick(true);
      fireEvent.click(within(photoToolbar()!).getByRole("button", { name: "Adjust" }));

      expect(photoToolbar()).not.toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Design" })).toHaveAttribute("aria-selected", "true");
      const group = screen.getByText("Photo", { selector: "summary > span" }).closest("details")!;
      expect(group).toHaveAttribute("open");
      expect(await screen.findByRole("group", { name: /Your photo/ })).toBeInTheDocument();
    } finally {
      localStorage.removeItem("curri_workspace_inspector_open");
    }
  });

  it("moves the focus to the framer when Adjust closes the pill that held it", async () => {
    mockGetCvPhoto.mockResolvedValue({ photo: "data:image/jpeg;base64,AA", original: "data:image/jpeg;base64,AA", focus: null, own: true });
    mockCvData = { ...mockCvData, template: { ...mockCvData.template, has_photo_spot: true } } as unknown as CvWithTemplate;
    renderWorkspace();
    photoClick(true);

    fireEvent.click(within(photoToolbar()!).getByRole("button", { name: "Adjust" }));

    const framer = await screen.findByRole("group", { name: /Your photo/ });
    await waitFor(() => expect(framer).toHaveFocus());
  });

  it("leaves the focus where the user moved it while the framer loads", async () => {
    // Nothing cached or still deduped from an earlier test (SWR's 2 s): the photo loads after Adjust, not before.
    await globalMutate(() => true, undefined, { revalidate: false });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 2100));
    });
    mockCvData = { ...mockCvData, template: { ...mockCvData.template, has_photo_spot: true } } as unknown as CvWithTemplate;
    renderWorkspace();
    photoClick(true);
    fireEvent.click(within(photoToolbar()!).getByRole("button", { name: "Adjust" }));
    const elsewhere = screen.getByRole("tab", { name: "Outline" });
    elsewhere.focus();

    const framer = await screen.findByRole("group", { name: /Your photo/ });

    expect(framer).not.toHaveFocus();
    expect(elsewhere).toHaveFocus();
  });

  it("gives the focus back to the page when the pill closes with Escape", () => {
    const { container } = renderWorkspace();
    photoClick(true);
    expect(within(photoToolbar()!).getByRole("button", { name: "Replace photo" })).toHaveFocus();

    act(() => {
      fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    });

    expect(photoToolbar()).not.toBeInTheDocument();
    expect(container.querySelector("iframe")).toHaveFocus();
  });

  it("keeps the photo controls off from the start of an export until it ends", async () => {
    let done: () => void = () => undefined;
    mockFinalizeCv.mockImplementationOnce(() => new Promise<void>((resolve) => (done = resolve)));
    renderWorkspace();
    await act(async () => {
      fireEvent.click(within(canvasToolbar()).getByRole("button", { name: "Finalize and PDF" }));
    });
    expect(usePhotoStore.getState().photoExporting).toBe(true);

    await act(async () => done());

    expect(usePhotoStore.getState().photoExporting).toBe(false);
  });

  it("turns the exporting flag off when the export is refused", async () => {
    mockFinalizeCv.mockRejectedValueOnce(new Error("refused"));
    renderWorkspace();

    await act(async () => {
      fireEvent.click(within(canvasToolbar()).getByRole("button", { name: "Finalize and PDF" }));
    });

    expect(usePhotoStore.getState().photoExporting).toBe(false);
  });

  it("is never open together with the line toolbar", () => {
    renderWorkspace();
    spyOnPage();

    clickLine("summary");
    photoClick(false);
    expect(lineToolbar()).not.toBeInTheDocument();
    expect(photoToolbar()).toBeInTheDocument();

    clickLine("summary");
    expect(photoToolbar()).not.toBeInTheDocument();
    expect(lineToolbar()).toBeInTheDocument();
  });

  it("closes when the page reports a click elsewhere", () => {
    renderWorkspace();
    photoClick(true);

    fromPage({ type: "PAGE_CLICK", payload: {} });

    expect(photoToolbar()).not.toBeInTheDocument();
  });

  it("follows the page's scroll and hides while the photo is out of view", () => {
    const height = jest.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(800);
    try {
      renderWorkspace();
      const view = (screen.getByTitle("CV Preview") as HTMLIFrameElement).contentWindow!;
      let scrolled = 0;
      const scrollTo = (y: number) =>
        act(() => {
          const dy = y - scrolled;
          scrolled = y;
          window.dispatchEvent(new MessageEvent("message", { data: { type: "PAGE_SCROLL", payload: { dx: 0, dy } }, source: view }));
        });

      photoClick(true);
      scrollTo(30);
      expect(photoToolbar()).toBeVisible();
      scrollTo(400);
      // Hidden, not unmounted: it keeps its listeners and its progress.
      expect(photoToolbar()).not.toBeInTheDocument();
      expect(mountedPhotoToolbar()).not.toBeVisible();
      scrollTo(0);
      expect(photoToolbar()).toBeVisible();
    } finally {
      height.mockRestore();
    }
  });

  it("closes on a click elsewhere while the pill is hidden offscreen", () => {
    const height = jest.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(800);
    try {
      renderWorkspace();
      const view = (screen.getByTitle("CV Preview") as HTMLIFrameElement).contentWindow!;
      photoClick(true);
      act(() => {
        window.dispatchEvent(new MessageEvent("message", { data: { type: "PAGE_SCROLL", payload: { dx: 0, dy: 400 } }, source: view }));
      });
      expect(mountedPhotoToolbar()).not.toBeVisible();

      fireEvent.pointerDown(document.body);

      expect(mountedPhotoToolbar()).not.toBeInTheDocument();
    } finally {
      height.mockRestore();
    }
  });

  it("stays open through a click on the page or on a line while a photo change is on its way", () => {
    renderWorkspace();
    spyOnPage();
    photoClick(true);

    act(() => usePhotoStore.getState().setPhotoChanging(true));
    fromPage({ type: "PAGE_CLICK", payload: {} });
    expect(photoToolbar()).toBeInTheDocument();
    clickLine("summary");
    expect(photoToolbar()).toBeInTheDocument();

    act(() => usePhotoStore.getState().setPhotoChanging(false));
    fromPage({ type: "PAGE_CLICK", payload: {} });
    expect(photoToolbar()).not.toBeInTheDocument();
  });

  it("moves the focus back to the pill's first button on a repeat click on the photo", () => {
    renderWorkspace();
    photoClick(true);
    const first = within(photoToolbar()!).getByRole("button", { name: "Replace photo" });
    expect(first).toHaveFocus();
    first.blur();

    photoClick(true);

    expect(first).toHaveFocus();
  });

  it("ignores a click on the photo while the CV is finalizing", async () => {
    let done: () => void = () => undefined;
    mockFinalizeCv.mockImplementationOnce(() => new Promise<void>((resolve) => (done = resolve)));
    renderWorkspace();
    spyOnPage();
    await act(async () => {
      fireEvent.click(within(canvasToolbar()).getByRole("button", { name: "Finalize and PDF" }));
    });

    photoClick(true);
    expect(photoToolbar()).not.toBeInTheDocument();

    await act(async () => done());
    photoClick(true);
    expect(photoToolbar()).toBeInTheDocument();
  });

  it("removes the photo, renders the page again and reads the CV again, so Finalize and PDF is back after a draft", async () => {
    renderWorkspace();
    photoClick(true);
    mockMutateCvData.mockClear();

    fireEvent.click(await within(photoToolbar()!).findByRole("button", { name: "Remove" }));
    expect(mockDeleteCvPhoto).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(within(within(photoToolbar()!).getByRole("group", { name: "Remove this photo from this CV?" })).getByRole("button", { name: "Remove" }));
    });

    expect(mockDeleteCvPhoto).toHaveBeenCalledWith(CV_ID);
    expect(usePhotoStore.getState().photoRevision).toBe(1);
    expect(mockMutateCvData).toHaveBeenCalled();
    expect(photoToolbar()).not.toBeInTheDocument();
  });

  it("uploads the chosen file and closes", async () => {
    mockUploadCvPhoto.mockResolvedValue({ photo_storage_key: "k" });
    const { container } = renderWorkspace();
    photoClick(false);
    const file = new File(["x"], "me.png", { type: "image/png" });

    await act(async () => {
      fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
    });

    expect(mockUploadCvPhoto).toHaveBeenCalledWith(CV_ID, file);
    expect(usePhotoStore.getState().photoRevision).toBe(1);
    expect(photoToolbar()).not.toBeInTheDocument();
  });

  it("shows the server's message in the snackbar when the photo is refused", async () => {
    mockUploadCvPhoto.mockRejectedValue(
      new ApiError("The photo must be a JPEG, PNG or WebP image", 400, { message: "The photo must be a JPEG, PNG or WebP image" })
    );
    const { container } = renderWorkspace();
    photoClick(false);

    await act(async () => {
      fireEvent.change(container.querySelector('input[type="file"]')!, {
        target: { files: [new File(["x"], "me.gif", { type: "image/gif" })] },
      });
    });

    expect(mockShowSnackbar).toHaveBeenCalledWith("The photo must be a JPEG, PNG or WebP image", "error");
    expect(usePhotoStore.getState().photoRevision).toBe(0);
  });
});
