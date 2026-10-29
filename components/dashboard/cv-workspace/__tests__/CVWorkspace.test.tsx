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
let previewProps: LivePreviewProps;

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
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
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));
jest.mock("@/hooks/useTemplates", () => ({ useTemplates: () => ({ templates: [] }) }));
jest.mock("@/components/dashboard/editor/controls", () => ({
  DynamicStyleControl: ({ config }: { config: { label?: string } }) => <div data-testid="style-control">{config.label}</div>,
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

const clickLine = (elementId: string) =>
  act(() => previewProps.onElementClick?.({ elementId, bounds: { x: 20, y: 80, width: 200, height: 18 } }));

beforeEach(() => {
  jest.clearAllMocks();
  useDocumentEditingStore.getState().cleanupDocument(CV_ID);
  useCvSuggestionStore.setState({ byCv: {} });
  useChatContextStore.getState().reset();
  useChatSessionStore.setState({ focusedSessionId: "session-1" });
  useUiStore.setState({ isChatDrawerOpen: false });
});

describe("CVWorkspace", () => {
  it("shows the Job, Design and Outline tabs", () => {
    renderWorkspace();

    expect(screen.getByRole("heading", { name: "Frontend Engineer" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Design" }));
    expect(screen.getByRole("button", { name: "Save as my template" })).toBeInTheDocument();
    expect(screen.getByText("All variables")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "Outline" }));
    fireEvent.click(screen.getByRole("switch", { name: "Show Professional Summary" }));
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

  it("shows Curri's edits as suggested changes: Undo saves the old text back, Accept keeps the new", async () => {
    renderWorkspace();
    const before = doc().preview_content as Record<string, unknown>;
    const after = { ...before, summary: "Agent summary" };
    act(() => {
      useCvSuggestionStore.getState().record(CV_ID, before, after);
      useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: after });
    });

    const strip = screen.getByRole("region", { name: "Suggested changes" });
    expect(within(strip).getByText("Agent summary")).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(within(strip).getByRole("button", { name: "Undo" }));
    });
    expect(doc().preview_content?.summary).toBe("Old summary");
    expect(mockUpdateCvContent).toHaveBeenCalledWith(CV_ID, {
      preview_content: expect.objectContaining({ summary: "Old summary" }),
    });
    expect(screen.queryByRole("region", { name: "Suggested changes" })).not.toBeInTheDocument();

    act(() => {
      useCvSuggestionStore.getState().record(CV_ID, before, after);
      useDocumentEditingStore.getState().updateDocument(CV_ID, { preview_content: after });
    });
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(doc().preview_content?.summary).toBe("Agent summary");
    expect(screen.queryByRole("region", { name: "Suggested changes" })).not.toBeInTheDocument();
  });
});
