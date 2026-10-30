import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import NewTemplateView from "../NewTemplateView";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));

jest.setTimeout(15_000);

const mockDuplicate = jest.fn();
const mockUpdate = jest.fn();
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ duplicateTemplate: mockDuplicate, updateTemplate: mockUpdate }),
}));

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

const STYLES = Array.from({ length: 10 }, (_, i) => ({
  id: `style-${i}`,
  name: `Style ${i}`,
  description: `About style ${i}`,
  sort_order: i,
}));
const TEMPLATES = [
  { id: "tpl-1", name: "Modern" },
  { id: "tpl-2", name: "Classic" },
];
const mockRevalidateLists = jest.fn();
const mockRefreshStyles = jest.fn();
let mockStylesState: { styles: unknown[]; isLoading: boolean; error?: Error };
let mockTemplatesState: { templates: unknown[]; isLoading: boolean; error?: Error };
jest.mock("@/hooks/useTemplates", () => ({
  useTemplates: () => ({ ...mockTemplatesState, mutate: jest.fn() }),
  useTemplateStyles: () => ({ ...mockStylesState, mutate: mockRefreshStyles }),
  revalidateTemplateLists: () => mockRevalidateLists(),
}));
jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ modelId: "model-q", provider: "anthropic" }) }));

const mockSetChatDrawerOpen = jest.fn();
const mockCreateSession = jest.fn(() => ({ sessionId: "design-session" }));
jest.mock("@/store/uiStore", () => ({
  useUiStore: (selector: (state: unknown) => unknown) => selector({ setChatDrawerOpen: mockSetChatDrawerOpen }),
}));
jest.mock("@/store/chatSessionStore", () => ({
  useChatSessionStore: (selector: (state: unknown) => unknown) =>
    selector({ createSessionWithInitialAction: mockCreateSession }),
}));
jest.mock("@/store/userSettingsStore", () => ({
  useUserSettingsStore: () => ({ modelGroup: "quality", fastModelId: "model-f", qualityModelId: "model-q" }),
}));

beforeAll(() => {
  URL.createObjectURL = jest.fn(() => "blob:preview");
  URL.revokeObjectURL = jest.fn();
});

const renderPage = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <NewTemplateView />
    </ThemeProvider>
  );

const image = (name: string) => new File(["x"], name, { type: "image/png" });
const createButton = () => screen.getByRole("button", { name: "Create template" });
const pickStyle = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const writeInstructions = (text: string) =>
  fireEvent.change(screen.getByLabelText("Instructions for the AI (optional)"), { target: { value: text } });

beforeEach(() => {
  jest.clearAllMocks();
  mockStylesState = { styles: STYLES, isLoading: false };
  mockTemplatesState = { templates: TEMPLATES, isLoading: false };
  mockDuplicate.mockResolvedValue({ data: { id: "copy-1", name: "Modern (Copy)" } });
  mockUpdate.mockResolvedValue({ data: {} });
});

describe("NewTemplateView", () => {
  it("heads the page New template and offers the styles", () => {
    renderPage();

    expect(screen.getByRole("heading", { level: 1, name: "New template" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Suggested" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Style 0" })).toBeInTheDocument();
  });

  it("keeps Create disabled, with a hint, until a style, an image or instructions are set", async () => {
    renderPage();

    expect(createButton()).toBeDisabled();
    expect(screen.getByText(/Choose a style, add an example image or write instructions/)).toBeInTheDocument();

    pickStyle("Style 1");
    expect(createButton()).toBeEnabled();
    pickStyle("Style 1");
    expect(createButton()).toBeDisabled();

    writeInstructions("   ");
    expect(createButton()).toBeDisabled();
    writeInstructions("A dark sidebar");
    expect(createButton()).toBeEnabled();
    writeInstructions("");

    fireEvent.change(screen.getByLabelText("Example images"), { target: { files: [image("look.png")] } });
    expect(createButton()).toBeEnabled();
  });

  it("copies the first template, names it, opens the chat run and then the workspace", async () => {
    renderPage();
    const look = image("look.png");
    const other = image("other.png");
    pickStyle("Style 2");
    pickStyle("Style 4");
    fireEvent.change(screen.getByLabelText("Example images"), { target: { files: [look, other] } });
    writeInstructions("Two columns");
    fireEvent.change(screen.getByLabelText("Template name (optional)"), { target: { value: "  My design " } });

    fireEvent.click(createButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/cv-templates/copy-1"));
    expect(mockDuplicate).toHaveBeenCalledWith("tpl-1");
    expect(mockUpdate).toHaveBeenCalledWith("copy-1", { name: "My design", styleIds: ["style-2", "style-4"] });
    expect(mockCreateSession).toHaveBeenCalledWith(
      {
        target_agent_id: "design_coordinator",
        user_message:
          "Design this template. Styles: Style 2, Style 4. Use the 2 attached images as visual references for the layout, colours and typography. Instructions: Two columns",
        model_group: "quality",
        provider: "anthropic",
        context: { templateId: "copy-1" },
      },
      undefined,
      [look, other]
    );
    expect(mockSetChatDrawerOpen).toHaveBeenCalledWith(true);
    expect(mockRevalidateLists).toHaveBeenCalled();
    expect(mockShowSnackbar).not.toHaveBeenCalled();

    // Duplicate, then update, then the session, then the workspace.
    const order = (mock: jest.Mock) => mock.mock.invocationCallOrder[0];
    expect(order(mockDuplicate)).toBeLessThan(order(mockUpdate));
    expect(order(mockUpdate)).toBeLessThan(order(mockCreateSession));
    expect(order(mockCreateSession)).toBeLessThan(order(mockPush));
  });

  it("names the copy New template when the name is empty, and sends no files without images", async () => {
    renderPage();
    writeInstructions("Make it bold");

    fireEvent.click(createButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalled());
    expect(mockUpdate).toHaveBeenCalledWith("copy-1", { name: "New template" });
    expect(mockCreateSession).toHaveBeenCalledWith(
      expect.objectContaining({ user_message: "Design this template. Instructions: Make it bold" }),
      undefined,
      undefined
    );
  });

  it("copies the template the user picked", async () => {
    renderPage();
    fireEvent.mouseDown(screen.getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: "Classic" }));
    pickStyle("Style 0");

    fireEvent.click(createButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalled());
    expect(mockDuplicate).toHaveBeenCalledWith("tpl-2");
  });

  it("locks the inputs while it runs, keeps focus on the button and ignores a second press", async () => {
    let finish: (value: unknown) => void = () => undefined;
    mockDuplicate.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    renderPage();
    pickStyle("Style 0");
    createButton().focus();

    fireEvent.click(createButton());
    fireEvent.click(createButton());

    expect(mockDuplicate).toHaveBeenCalledTimes(1);
    expect(createButton()).toHaveAttribute("aria-disabled", "true");
    expect(createButton()).toHaveFocus();
    expect(screen.getByLabelText("Template name (optional)")).toBeDisabled();
    expect(screen.getByLabelText("Instructions for the AI (optional)")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Style 1" })).toHaveAttribute("aria-disabled", "true");

    finish({ data: { id: "copy-1" } });
    await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
    // The workspace is opening: the inputs stay off.
    expect(screen.getByLabelText("Template name (optional)")).toBeDisabled();
  });

  it("shows the error and stays on the page when the copy fails", async () => {
    mockDuplicate.mockRejectedValue(new Error("boom"));
    renderPage();
    pickStyle("Style 0");

    fireEvent.click(createButton());

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not create the template. Please try again.");
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockCreateSession).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Template name (optional)")).toBeEnabled();

    // A retry works.
    mockDuplicate.mockResolvedValue({ data: { id: "copy-2" } });
    fireEvent.click(createButton());
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/cv-templates/copy-2"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("still opens the workspace and says so when the name or styles were not saved", async () => {
    mockUpdate.mockRejectedValue(new Error("nope"));
    renderPage();
    pickStyle("Style 3");

    fireEvent.click(createButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/cv-templates/copy-1"));
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      "Your template was created, but its name or styles were not saved.",
      "warning"
    );
    expect(mockCreateSession).toHaveBeenCalledWith(
      expect.objectContaining({ target_agent_id: "design_coordinator", context: { templateId: "copy-1" } }),
      undefined,
      undefined
    );
    expect(mockRevalidateLists).toHaveBeenCalled();
  });

  it("offers the styles again when they fail to load", () => {
    mockStylesState = { styles: [], isLoading: false, error: new Error("down") };
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(mockRefreshStyles).toHaveBeenCalled();
  });

  it("cannot create without a template to copy", () => {
    mockTemplatesState = { templates: [], isLoading: false };
    renderPage();
    pickStyle("Style 0");

    expect(screen.getByText("No templates available yet.")).toBeInTheDocument();
    expect(createButton()).toBeDisabled();
  });
});
