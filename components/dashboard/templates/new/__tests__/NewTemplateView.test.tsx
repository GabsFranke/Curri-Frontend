import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import NewTemplateView, { nextDefaultTemplateName } from "../NewTemplateView";
import { pickerState, resetPickerState } from "@/components/dashboard/templates/gallery/pickerHooks.harness";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));

jest.setTimeout(15_000);

const mockCreate = jest.fn();
const mockDuplicate = jest.fn();
const mockUpdate = jest.fn();
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ createTemplate: mockCreate, duplicateTemplate: mockDuplicate, updateTemplate: mockUpdate }),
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
const BLANK_VARIABLES = { typography: {}, colors: {}, layout: {} };
const mockRevalidateLists = jest.fn();
const mockRefreshStyles = jest.fn();
let mockStylesState: { styles: unknown[]; isLoading: boolean; error?: Error };
let mockTemplatesState: { templates: unknown[]; isLoading: boolean; error?: Error };
/** The templates the page lists: its own (for the default name) and the picker's first page. */
const setTemplates = (state: { templates: unknown[]; isLoading: boolean; error?: Error }) => {
  mockTemplatesState = state;
  pickerState.pages = state.templates as typeof pickerState.pages;
  pickerState.pagesLoading = state.isLoading;
  pickerState.pagesError = state.error;
};
jest.mock("@/hooks/useTemplates", () => ({
  ...jest.requireActual("@/components/dashboard/templates/gallery/pickerHooks.harness").pickerHooksMock(),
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
  useUserSettingsStore: () => ({ modelGroup: "quality", fastModelId: "model-f", qualityModelId: "model-q", bestModelId: "model-b" }),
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
/** Picks an option of the select (the templates in these tests have no previews). */
const pickTemplate = (name: string) => {
  fireEvent.mouseDown(screen.getByRole("combobox"));
  fireEvent.click(screen.getByRole("option", { name }));
};
const writeInstructions = (text: string) =>
  fireEvent.change(screen.getByLabelText("Instructions for the AI (optional)"), { target: { value: text } });
const order = (mock: jest.Mock) => mock.mock.invocationCallOrder[0];

beforeEach(() => {
  jest.clearAllMocks();
  mockStylesState = { styles: STYLES, isLoading: false };
  resetPickerState();
  setTemplates({ templates: TEMPLATES, isLoading: false });
  mockCreate.mockResolvedValue({ data: { id: "blank-1", name: "New template" } });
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

  it("offers Start from as optional", () => {
    renderPage();

    expect(screen.getByRole("heading", { name: "Start from (optional)" })).toBeInTheDocument();
    expect(screen.getByText("Curri copies the template you pick, or starts blank.")).toBeInTheDocument();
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

  it("starts blank by default: creates a blank template with the name and styles, opens the chat run and then the workspace", async () => {
    renderPage();
    expect(screen.getByRole("combobox")).toHaveTextContent("Blank");
    const look = image("look.png");
    const other = image("other.png");
    pickStyle("Style 2");
    pickStyle("Style 4");
    fireEvent.change(screen.getByLabelText("Example images"), { target: { files: [look, other] } });
    writeInstructions("Two columns");
    fireEvent.change(screen.getByLabelText("Template name (optional)"), { target: { value: "  My design " } });

    fireEvent.click(createButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/cv-templates/blank-1"));
    expect(mockCreate).toHaveBeenCalledWith({
      name: "My design",
      style_variables: BLANK_VARIABLES,
      styleIds: ["style-2", "style-4"],
    });
    expect(mockDuplicate).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockCreateSession).toHaveBeenCalledWith(
      {
        user_message:
          "Design this template. Styles: Style 2, Style 4. Use the 2 attached images as visual references for the layout, colours and typography. Instructions: Two columns",
        model_group: "quality",
        provider: "anthropic",
        context: { templateId: "blank-1" },
      },
      undefined,
      [look, other]
    );
    expect(mockSetChatDrawerOpen).toHaveBeenCalledWith(true);
    expect(mockRevalidateLists).toHaveBeenCalled();
    expect(mockShowSnackbar).not.toHaveBeenCalled();

    // Create, then the session, then the workspace.
    expect(order(mockCreate)).toBeLessThan(order(mockCreateSession));
    expect(order(mockCreateSession)).toBeLessThan(order(mockPush));
  });

  it("names a blank template New template when the name is empty, and sends no styleIds or files without any", async () => {
    renderPage();
    writeInstructions("Make it bold");

    fireEvent.click(createButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalled());
    expect(mockCreate).toHaveBeenCalledWith({ name: "New template", style_variables: BLANK_VARIABLES });
    expect(mockCreateSession).toHaveBeenCalledWith(
      expect.objectContaining({ user_message: "Design this template. Instructions: Make it bold" }),
      undefined,
      undefined
    );
  });

  it("numbers the default name past the names the user already has", async () => {
    setTemplates({
      templates: [...TEMPLATES, { id: "tpl-3", name: "New template" }, { id: "tpl-4", name: "New template 2" }],
      isLoading: false,
    });
    renderPage();
    writeInstructions("Make it bold");

    fireEvent.click(createButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalled());
    expect(mockCreate).toHaveBeenCalledWith({ name: "New template 3", style_variables: BLANK_VARIABLES });
  });

  it("sends a typed name as typed, even when the user already has it", async () => {
    setTemplates({ templates: [...TEMPLATES, { id: "tpl-3", name: "New template" }], isLoading: false });
    renderPage();
    writeInstructions("Make it bold");
    fireEvent.change(screen.getByLabelText("Template name (optional)"), { target: { value: "New template" } });

    fireEvent.click(createButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalled());
    expect(mockCreate).toHaveBeenCalledWith({ name: "New template", style_variables: BLANK_VARIABLES });
  });

  it("numbers the default name of a copy too", async () => {
    setTemplates({ templates: [...TEMPLATES, { id: "tpl-3", name: "New template" }], isLoading: false });
    renderPage();
    pickTemplate("Classic");
    writeInstructions("Make it bold");

    fireEvent.click(createButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalled());
    expect(mockUpdate).toHaveBeenCalledWith("copy-1", { name: "New template 2" });
  });

  it("copies the template the user picked, names it and sets its styles", async () => {
    renderPage();
    pickTemplate("Classic");
    pickStyle("Style 0");
    fireEvent.change(screen.getByLabelText("Template name (optional)"), { target: { value: "My design" } });

    fireEvent.click(createButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/cv-templates/copy-1"));
    expect(mockDuplicate).toHaveBeenCalledWith("tpl-2");
    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockUpdate).toHaveBeenCalledWith("copy-1", { name: "My design", styleIds: ["style-0"] });
    expect(mockCreateSession).toHaveBeenCalledWith(
      expect.objectContaining({ context: { templateId: "copy-1" } }),
      undefined,
      undefined
    );
    expect(mockShowSnackbar).not.toHaveBeenCalled();

    // Duplicate, then update, then the session.
    expect(order(mockDuplicate)).toBeLessThan(order(mockUpdate));
    expect(order(mockUpdate)).toBeLessThan(order(mockCreateSession));
    expect(order(mockCreateSession)).toBeLessThan(order(mockPush));
  });

  it("goes back to a blank template when the user picks Blank again", async () => {
    renderPage();
    pickTemplate("Classic");
    pickTemplate("Blank");
    pickStyle("Style 0");

    fireEvent.click(createButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/cv-templates/blank-1"));
    expect(mockDuplicate).not.toHaveBeenCalled();
  });

  it("shows a Blank card first when the templates have previews, and it is a normal radio", async () => {
    setTemplates({
      templates: [
        { id: "tpl-1", name: "Modern", thumbnailUrl: "https://example.test/modern.png" },
        { id: "tpl-2", name: "Classic", thumbnailUrl: "https://example.test/classic.png" },
      ],
      isLoading: false,
    });
    renderPage();
    const radios = screen.getAllByRole("radio");
    expect(radios.map((radio) => radio.getAttribute("aria-label"))).toEqual(["Blank", "Modern", "Classic"]);
    expect(radios[0]).toHaveAttribute("aria-checked", "true");
    expect(radios[0]).toHaveAttribute("tabindex", "0");
    expect(radios[1]).toHaveAttribute("tabindex", "-1");

    fireEvent.keyDown(radios[0], { key: "ArrowRight" });
    expect(screen.getByRole("radio", { name: "Modern" })).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Modern" }), { key: "End" });
    expect(screen.getByRole("radio", { name: "Classic" })).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Classic" }), { key: "ArrowRight" });
    expect(screen.getByRole("radio", { name: "Blank" })).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Blank" }), { key: "ArrowLeft" });
    expect(screen.getByRole("radio", { name: "Classic" })).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Classic" }), { key: "Home" });
    expect(screen.getByRole("radio", { name: "Blank" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("radio", { name: "Modern" }));
    expect(screen.getByRole("radio", { name: "Modern" })).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(screen.getByRole("radio", { name: "Modern" }), { key: "Home" });
    fireEvent.keyDown(screen.getByRole("radio", { name: "Blank" }), { key: " " });
    expect(screen.getByRole("radio", { name: "Blank" })).toHaveAttribute("aria-checked", "true");

    pickStyle("Style 0");
    fireEvent.click(createButton());
    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
    expect(mockDuplicate).not.toHaveBeenCalled();
  });

  it("starts on Blank, then lists the most used templates and the rest, and Blank stays the default", () => {
    pickerState.mostUsed = [{ id: "tpl-2", name: "Classic", thumbnailUrl: "https://example.test/classic.png", cv_count: 2 }];
    setTemplates({
      templates: [
        { id: "tpl-1", name: "Modern", thumbnailUrl: "https://example.test/modern.png" },
        { id: "tpl-2", name: "Classic", thumbnailUrl: "https://example.test/classic.png" },
      ],
      isLoading: false,
    });
    renderPage();

    expect(screen.getAllByRole("radio").map((radio) => radio.getAttribute("aria-label"))).toEqual(["Blank", "Classic", "Modern"]);
    expect(screen.getByText("2 CVs")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Blank" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: "Browse all templates" })).toHaveClass("MuiButton-text");
    // Arrow keys cross from Blank into the first section and out of it into the second.
    fireEvent.keyDown(screen.getByRole("radio", { name: "Blank" }), { key: "ArrowRight" });
    fireEvent.keyDown(screen.getByRole("radio", { name: "Classic" }), { key: "ArrowRight" });
    expect(screen.getByRole("radio", { name: "Modern" })).toHaveAttribute("aria-checked", "true");
  });

  it("locks the inputs while it runs, keeps focus on the button and ignores a second press", async () => {
    let finish: (value: unknown) => void = () => undefined;
    mockCreate.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    renderPage();
    pickStyle("Style 0");
    createButton().focus();

    fireEvent.click(createButton());
    fireEvent.click(createButton());

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(createButton()).toHaveAttribute("aria-disabled", "true");
    expect(createButton()).toHaveFocus();
    expect(screen.getByLabelText("Template name (optional)")).toBeDisabled();
    expect(screen.getByLabelText("Instructions for the AI (optional)")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Style 1" })).toHaveAttribute("aria-disabled", "true");

    finish({ data: { id: "blank-1" } });
    await waitFor(() => expect(mockPush).toHaveBeenCalledTimes(1));
    // The workspace is opening: the inputs stay off.
    expect(screen.getByLabelText("Template name (optional)")).toBeDisabled();
  });

  it("shows the error and stays on the page when a blank create fails", async () => {
    mockCreate.mockRejectedValue(new Error("boom"));
    renderPage();
    pickStyle("Style 0");

    fireEvent.click(createButton());

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not create the template. Please try again.");
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockCreateSession).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Template name (optional)")).toBeEnabled();

    // A retry works.
    mockCreate.mockResolvedValue({ data: { id: "blank-2" } });
    fireEvent.click(createButton());
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/cv-templates/blank-2"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the error and stays on the page when a copy fails", async () => {
    mockDuplicate.mockRejectedValue(new Error("boom"));
    renderPage();
    pickTemplate("Modern");
    pickStyle("Style 0");

    fireEvent.click(createButton());

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not create the template. Please try again.");
    expect(mockUpdate).not.toHaveBeenCalled();
    expect(mockCreateSession).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("still opens the workspace and says so when the name or styles of a copy were not saved", async () => {
    mockUpdate.mockRejectedValue(new Error("nope"));
    renderPage();
    pickTemplate("Modern");
    pickStyle("Style 3");

    fireEvent.click(createButton());

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/dashboard/cv-templates/copy-1"));
    expect(mockShowSnackbar).toHaveBeenCalledWith(
      "Your template was created, but its name or styles were not saved.",
      "warning"
    );
    expect(mockCreateSession).toHaveBeenCalledWith(
      expect.objectContaining({ context: { templateId: "copy-1" } }),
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

  it("keeps Create usable when the templates fail to load", async () => {
    setTemplates({ templates: [], isLoading: false, error: new Error("down") });
    renderPage();
    pickStyle("Style 0");

    expect(
      screen.getByText("Could not load templates. You can start blank, or reload the page to pick one.")
    ).toBeInTheDocument();
    expect(createButton()).toBeEnabled();

    fireEvent.click(createButton());
    await waitFor(() => expect(mockCreate).toHaveBeenCalled());
  });

  it("creates a blank template when there are no templates at all", async () => {
    setTemplates({ templates: [], isLoading: false });
    renderPage();
    pickStyle("Style 0");

    expect(screen.queryByText("No templates available yet.")).not.toBeInTheDocument();
    expect(createButton()).toBeEnabled();

    fireEvent.click(createButton());
    await waitFor(() => expect(mockCreate).toHaveBeenCalledWith(expect.objectContaining({ name: "New template" })));
  });
});

describe("nextDefaultTemplateName", () => {
  it("is the default name while it is free, then the first free number", () => {
    expect(nextDefaultTemplateName([])).toBe("New template");
    expect(nextDefaultTemplateName(["Modern"])).toBe("New template");
    expect(nextDefaultTemplateName(["New template"])).toBe("New template 2");
    expect(nextDefaultTemplateName(["New template", "New template 3"])).toBe("New template 2");
    expect(nextDefaultTemplateName(["New template", "New template 2", "New template 3"])).toBe("New template 4");
  });
});
