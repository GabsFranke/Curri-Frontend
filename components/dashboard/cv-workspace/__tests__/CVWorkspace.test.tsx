import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import CVWorkspace from "../CVWorkspace";
import type { LivePreviewProps } from "@/components/dashboard/preview/LivePreview";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { useCvSuggestionStore } from "@/store/cvSuggestionStore";
import { useChatContextStore } from "@/store/chatContextStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useUiStore } from "@/store/uiStore";
import { useChatStore } from "@/store/chatStore";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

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
const mockPush = jest.fn();
const mockCreateApplication = jest.fn().mockResolvedValue({ application: { id: "app-1" }, created: true });
let previewProps: LivePreviewProps;

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/dashboard/my-cvs/cv-1",
}));
jest.mock("@/hooks/useCvData", () => ({
  useCvData: () => ({ data: CV, isLoading: false, error: null, mutate: jest.fn() }),
}));
jest.mock("@/hooks/useCvActions", () => ({
  useCvActions: () => ({
    finalizeCv: jest.fn(),
    downloadCv: jest.fn(),
    toggleFavorite: jest.fn(),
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
jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ provider: "openai" }) }));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));
jest.mock("@/hooks/useTemplates", () => ({ useTemplates: () => ({ templates: [] }) }));
jest.mock("@/hooks/useComposedTemplate", () => ({ useComposedTemplate: () => ({ composedTemplate: null }) }));
jest.mock("@/components/dashboard/editor/controls", () => ({
  DynamicStyleControl: ({ config }: { config: { label?: string } }) => <div data-testid="style-control">{config.label}</div>,
}));
jest.mock("@/lib/api/applications", () => ({
  ...jest.requireActual("@/lib/api/applications"),
  createApplication: (...args: unknown[]) => mockCreateApplication(...args),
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
    useCvSuggestionStore.getState().record(CV_ID, before, after);
    useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: after });
  });
};

const lineToolbar = () => screen.queryByRole("toolbar", { name: "Line" });
const canvasToolbar = () => screen.getByRole("toolbar", { name: "Canvas" });

/** Curri runs (or stops) in the focused chat session. */
const setRunning = (running: boolean) =>
  act(() => {
    useChatStore.setState({
      sessions: { "session-1": { streamState: running ? "streaming" : "idle", messages: [] } } as unknown as ReturnType<
        typeof useChatStore.getState
      >["sessions"],
    });
  });

beforeEach(() => {
  jest.clearAllMocks();
  useDocumentEditingStore.getState().cleanupDocument(CV_ID);
  useCvSuggestionStore.setState({ byCv: {}, writing: {} });
  useChatContextStore.getState().reset();
  useChatSessionStore.setState({ focusedSessionId: "session-1" });
  useUiStore.setState({ isChatDrawerOpen: false });
  useChatStore.setState({ sessions: {} });
});

describe("CVWorkspace", () => {
  it("shows the Job, Design and Outline tabs", () => {
    renderWorkspace();

    expect(screen.getByRole("heading", { name: "Frontend Engineer" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Design" }));
    expect(screen.getByRole("button", { name: "Save as my template" })).toBeInTheDocument();
    expect(screen.getByText("All variables")).toBeInTheDocument();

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

  it("Rewrite with Curri sends the line through the open chat", () => {
    renderWorkspace();
    spyOnPage();

    clickLine("experience.0.highlights.0");
    fireEvent.click(screen.getByRole("button", { name: "Rewrite with Curri" }));
    act(() => previewProps.onEditSave?.("experience.0.highlights.0", "Built dashboards"));

    expect(useChatContextStore.getState().pendingMessage).toBe('Rewrite this line: "Built dashboards"');
    expect(useChatContextStore.getState().activeContext?.type).toBe("line");
  });

  it("Rewrite with Curri starts a chat when none is open", () => {
    const createSession = jest.fn().mockReturnValue({ sessionId: "new" });
    useChatSessionStore.setState({ focusedSessionId: null, createSessionWithInitialAction: createSession });
    renderWorkspace();
    spyOnPage();

    clickLine("summary");
    fireEvent.click(screen.getByRole("button", { name: "Rewrite with Curri" }));
    act(() => previewProps.onEditSave?.("summary", "Old summary"));

    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        user_message: 'Rewrite this line: "Old summary"',
        context: { type: "line", cvId: CV_ID, cvName: "Frontend CV", lineText: "Old summary" },
      })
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
      expect(within(canvasToolbar()).getByRole("status")).toHaveTextContent("Saving...");

      await act(async () => {
        jest.advanceTimersByTime(800);
      });
      expect(mockUpdateCvContent).toHaveBeenCalledWith(CV_ID, expect.objectContaining({
        preview_content: expect.objectContaining({ summary: "New summary" }),
      }));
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
      expect(mockUpdateCvContent).toHaveBeenLastCalledWith(CV_ID, expect.objectContaining({
        preview_content: expect.objectContaining({ summary: "Newer summary" }),
      }));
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
    act(() => useCvSuggestionStore.getState().markWriting(CV_ID));

    expect(screen.getByText("Curri is still writing this CV.")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith({ type: "WRITING", payload: { active: true, keywords: ["React", "TypeScript"] } }, expect.anything());
    // No tracked changes while it writes.
    agentUpdate({ summary: "Tailored summary" });
    expect(useCvSuggestionStore.getState().byCv[CV_ID] ?? []).toEqual([]);

    fromPage({ type: "EDIT_BLOCKED", payload: { elementId: "summary" } });
    expect(mockShowSnackbar).toHaveBeenCalledWith(expect.stringContaining("Curri is still writing this CV"), "info");

    setRunning(false);
    expect(post).toHaveBeenCalledWith({ type: "WRITING", payload: { active: false, keywords: ["React", "TypeScript"] } }, expect.anything());
    expect(screen.queryByText("Curri is still writing this CV.")).not.toBeInTheDocument();
    const ready = screen.getByRole("region", { name: "Ready to send" });
    await act(async () => {
      fireEvent.click(within(ready).getByRole("button", { name: "Apply and track" }));
    });
    expect(mockCreateApplication).toHaveBeenCalledWith(
      expect.objectContaining({ posting_id: "posting-1", cv_id: CV_ID, status: "APPLIED" })
    );
    expect(mockPush).toHaveBeenCalledWith("/dashboard/applications?cv=cv-1");
    expect(within(ready).getByText("Tracked in Applications.")).toBeInTheDocument();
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
      const scrollTo = (y: number) =>
        act(() => {
          Object.defineProperty(view, "scrollY", { value: y, configurable: true });
          view.dispatchEvent(new Event("scroll"));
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

    expect(doc().preview_content?.summary).toBe("Old summary");
    fireEvent.keyDown(document.body, { key: "y", ctrlKey: true });
    expect(doc().preview_content?.summary).toBe("Changed");
  });

});
