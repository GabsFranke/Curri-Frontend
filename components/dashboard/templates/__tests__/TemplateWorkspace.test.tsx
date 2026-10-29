import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import TemplateWorkspace from "../TemplateWorkspace";
import type { LivePreviewProps } from "@/components/dashboard/preview/LivePreview";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import type { Template } from "@/types/style.types";

const CURRI = {
  id: "tpl-curri",
  name: "Classic",
  is_public: true,
  auth0_user_id: "",
  style_variables: { typography: {}, colors: {}, layout: { allow_item_breaks: false } },
} as unknown as Template;
const MINE = { ...CURRI, id: "tpl-mine", name: "Classic (mine)", is_public: false } as Template;
const COPY = { ...CURRI, id: "tpl-copy", name: "Classic (mine)", is_public: false } as Template;

let mockTemplate: Template | null = null;
let mockError: Error | null = null;
let previewProps: LivePreviewProps | null = null;
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockDuplicateTemplate = jest.fn();
const mockUpdateTemplate = jest.fn();
const mockShowSnackbar = jest.fn();
const mockActionDuplicate = jest.fn();
const mockActionDelete = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  usePathname: () => "/dashboard/cv-templates/tpl",
}));
jest.mock("@/hooks/useTemplateData", () => ({
  useTemplateData: () => ({ template: mockTemplate, isLoading: false, error: mockError, mutate: jest.fn() }),
}));
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ duplicateTemplate: mockDuplicateTemplate, updateTemplate: mockUpdateTemplate }),
}));
jest.mock("@/hooks/useTemplateActions", () => ({
  useTemplateActions: () => ({ duplicateTemplate: mockActionDuplicate, deleteTemplate: mockActionDelete }),
}));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));
jest.mock("@/hooks/useTemplates", () => ({ useTemplates: () => ({ templates: [] }) }));
// Each variable control is a button that flips its value.
jest.mock("@/components/dashboard/editor/controls", () => ({
  DynamicStyleControl: ({ config, value, onChange }: { config: { label?: string }; value: unknown; onChange: (value: unknown) => void }) => (
    <button type="button" onClick={() => onChange(!value)}>
      {config.label}
    </button>
  ),
}));
jest.mock("@/components/dashboard/preview/LivePreview", () => ({
  __esModule: true,
  default: (props: LivePreviewProps) => {
    previewProps = props;
    return <iframe title="Template Preview" />;
  },
}));

const renderWorkspace = (template: Template) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <TemplateWorkspace templateId={template.id} />
    </ThemeProvider>
  );

/** Flips "Allow item breaks" and lets the Design tab's debounce run. */
const changeAVariable = () => {
  fireEvent.click(screen.getAllByRole("button", { name: /allow item breaks/i })[0]);
  act(() => {
    jest.advanceTimersByTime(50);
  });
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockError = null;
  previewProps = null;
  mockDuplicateTemplate.mockResolvedValue({ data: COPY });
  mockUpdateTemplate.mockResolvedValue({});
  mockActionDuplicate.mockResolvedValue(COPY);
  mockActionDelete.mockResolvedValue(undefined);
  for (const id of [CURRI.id, MINE.id, COPY.id]) useDocumentEditingStore.getState().cleanupDocument(id);
});

afterEach(() => {
  jest.useRealTimers();
});

describe("TemplateWorkspace", () => {
  it("says a Curri template is copied on the first change, and keeps it from being renamed or deleted", () => {
    mockTemplate = CURRI;
    renderWorkspace(CURRI);

    expect(screen.getByText("Classic is a Curri template. Your first change makes your own copy.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Template name: Classic/ })).toHaveAttribute("aria-disabled", "true");

    fireEvent.click(screen.getByRole("button", { name: "More for Classic" }));
    const menu = screen.getByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: "Duplicate" })).toBeInTheDocument();
    expect(within(menu).queryByRole("menuitem", { name: "Delete" })).not.toBeInTheDocument();
  });

  it("copies a Curri template on the first change, saves the change on the copy and opens it", async () => {
    mockTemplate = CURRI;
    renderWorkspace(CURRI);

    changeAVariable();

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/dashboard/cv-templates/tpl-copy"));
    expect(mockDuplicateTemplate).toHaveBeenCalledTimes(1);
    expect(mockDuplicateTemplate).toHaveBeenCalledWith("tpl-curri", { name: "Classic (mine)" });
    expect(mockUpdateTemplate).toHaveBeenCalledWith("tpl-copy", {
      style_variables: expect.objectContaining({ layout: { allow_item_breaks: true } }),
    });
    expect(mockUpdateTemplate).not.toHaveBeenCalledWith("tpl-curri", expect.anything());
    expect(mockShowSnackbar).toHaveBeenCalledWith('This is now your copy: "Classic (mine)".', "success");
  });

  it("stays on the Curri template when the copy fails", async () => {
    mockTemplate = CURRI;
    mockDuplicateTemplate.mockRejectedValue(new Error("down"));
    renderWorkspace(CURRI);

    changeAVariable();

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not make your copy of the template. Try again.", "error")
    );
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("previews a change to the user's own template at once and saves it shortly after", async () => {
    mockTemplate = MINE;
    renderWorkspace(MINE);
    expect(screen.getByText("Editing Classic (mine). Changes save as you go.")).toBeInTheDocument();

    changeAVariable();

    expect(previewProps?.styles).toEqual(expect.objectContaining({ layout: { allow_item_breaks: true } }));
    expect(mockUpdateTemplate).not.toHaveBeenCalled();
    act(() => {
      jest.advanceTimersByTime(800);
    });
    await waitFor(() =>
      expect(mockUpdateTemplate).toHaveBeenCalledWith("tpl-mine", {
        style_variables: expect.objectContaining({ layout: { allow_item_breaks: true } }),
      })
    );
    expect(mockDuplicateTemplate).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("saves a change still waiting when the workspace closes", async () => {
    mockTemplate = MINE;
    const { unmount } = renderWorkspace(MINE);

    changeAVariable();
    unmount();

    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledWith("tpl-mine", expect.anything()));
  });

  it("renames the user's own template in place", async () => {
    mockTemplate = MINE;
    renderWorkspace(MINE);

    fireEvent.click(screen.getByRole("button", { name: /Template name: Classic \(mine\)/ }));
    const input = screen.getByRole("textbox", { name: "Template name" });
    fireEvent.change(input, { target: { value: "Modern" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledWith("tpl-mine", { name: "Modern" }));
  });

  it("deletes the user's own template after the inline confirm, and duplicates it", () => {
    mockTemplate = MINE;
    renderWorkspace(MINE);

    fireEvent.click(screen.getByRole("button", { name: "More for Classic (mine)" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Duplicate" }));
    expect(mockActionDuplicate).toHaveBeenCalledWith("tpl-mine");

    fireEvent.click(screen.getByRole("button", { name: "More for Classic (mine)" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(screen.getByText("Delete this template?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(mockActionDelete).toHaveBeenCalledWith("tpl-mine", MINE);
  });

  it("offers the way back when the template does not exist", () => {
    mockTemplate = null;
    mockError = new Error("Not found");
    renderWorkspace(MINE);

    expect(screen.getByRole("heading", { name: "Template not found" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to templates" }));
    expect(mockPush).toHaveBeenCalledWith("/dashboard/cv-templates");
  });
});
