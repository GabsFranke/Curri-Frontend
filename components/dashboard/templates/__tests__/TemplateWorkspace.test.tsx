import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { useUser } from "@auth0/nextjs-auth0";
import { createAppTheme } from "@/styles/theme";
import TemplateWorkspace from "../TemplateWorkspace";
import type { LivePreviewProps } from "@/components/dashboard/preview/LivePreview";
import { ApiError } from "@/lib/api/client";
import { useChatContextStore, templateChatItem } from "@/store/chatContextStore";
import { useDocumentEditingStore } from "@/store/documentEditingStore/documentEditingStore";
import { useUiStore } from "@/store/uiStore";
import { rememberTemplateImages } from "@/lib/templateImageMemo";
import type { StyleVariables, Template } from "@/types/style.types";

const USER_ID = "auth0|me";
const STYLES = { typography: {}, colors: {}, layout: { allow_item_breaks: false, show_dividers: false } } as unknown as StyleVariables;
const CURRI = {
  id: "tpl-curri",
  name: "Classic",
  description: "Serif text",
  styleIds: ["style-modern"],
  is_public: true,
  auth0_user_id: "auth0|curri",
  style_variables: STYLES,
} as unknown as Template;
const MINE = { ...CURRI, id: "tpl-mine", name: "Classic (mine)", is_public: false, auth0_user_id: USER_ID } as Template;
const COPY = { ...MINE, id: "tpl-copy" } as Template;

/** The templates as the SWR cache holds them (useTemplateData reads them, the workspace's mutate writes them). */
let mockTemplates: Record<string, Template> = {};
let mockError: Error | null = null;
let previewProps: LivePreviewProps | null = null;
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockDuplicateTemplate = jest.fn();
const mockUpdateTemplate = jest.fn();
const mockShowSnackbar = jest.fn();
const mockActionDuplicate = jest.fn();
const mockActionDelete = jest.fn();

const TEMPLATE_KEY = "/api/v1/templates/";
const mockSwrMutate = jest.fn((key: unknown, data?: unknown) => {
  if (typeof key === "string" && key.startsWith(TEMPLATE_KEY)) {
    const id = key.slice(TEMPLATE_KEY.length);
    const next = typeof data === "function" ? data(mockTemplates[id]) : data;
    if (next) mockTemplates[id] = next as Template;
    else delete mockTemplates[id];
  }
  return Promise.resolve();
});

jest.mock("swr", () => ({
  __esModule: true,
  ...jest.requireActual("swr"),
  mutate: (key: unknown, data?: unknown) => mockSwrMutate(key, data),
}));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  usePathname: () => "/dashboard/cv-templates/tpl",
}));
jest.mock("@/hooks/useTemplateData", () => ({
  ...jest.requireActual("@/hooks/useTemplateData"),
  useTemplateData: (id: string) => ({ template: mockTemplates[id] ?? null, isLoading: false, error: mockError, mutate: jest.fn() }),
}));
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ duplicateTemplate: mockDuplicateTemplate, updateTemplate: mockUpdateTemplate }),
}));
jest.mock("@/hooks/useTemplateActions", () => ({
  useTemplateActions: () => ({ duplicateTemplate: mockActionDuplicate, deleteTemplate: mockActionDelete }),
}));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));
jest.mock("@/hooks/useTemplates", () => ({
  ...jest.requireActual("@/hooks/useTemplates"),
  useTemplates: () => ({ templates: [] }),
  useTemplateStyles: () => ({
    styles: [
      { id: "style-modern", name: "Modern" },
      { id: "style-minimal", name: "Minimal" },
    ],
  }),
}));
jest.mock("@/components/dashboard/preview/LivePreview", () => ({
  __esModule: true,
  default: (props: LivePreviewProps) => {
    previewProps = props;
    return <iframe title="Template Preview" />;
  },
}));

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const ui = (template: Template) => (
  <ThemeProvider theme={createAppTheme()}>
    <TemplateWorkspace templateId={template.id} />
  </ThemeProvider>
);
const renderWorkspace = (template: Template) => render(ui(template));

/** Lets the Design tab's own debounce run after a control changed. */
const settleControl = () =>
  act(() => {
    jest.advanceTimersByTime(50);
  });

/** Flips a true/false variable with its switch in the Design tab. */
const flipVariable = (name: RegExp) => {
  fireEvent.click(screen.getAllByRole("switch", { name })[0]);
  settleControl();
};

/** Flips "Allow item breaks". */
const changeAVariable = () => flipVariable(/allow item breaks/i);

/** Flips "Show dividers". */
const changeAnotherVariable = () => flipVariable(/show dividers/i);

const waitForAutosave = () =>
  act(() => {
    jest.advanceTimersByTime(800);
  });

/** Lets queued promises settle. */
const flush = () => act(async () => undefined);

const layout = (styles: unknown) => (styles as StyleVariables & { layout: Record<string, boolean> }).layout;
const savedStyles = (call: unknown[]) => layout((call[1] as { style_variables: StyleVariables }).style_variables);

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  useUiStore.getState().hideSnackbar();
  mockTemplates = { [CURRI.id]: CURRI, [MINE.id]: MINE };
  mockError = null;
  previewProps = null;
  (useUser as jest.Mock).mockReturnValue({ user: { sub: USER_ID }, isLoading: false });
  mockDuplicateTemplate.mockResolvedValue({ data: COPY });
  mockUpdateTemplate.mockResolvedValue({});
  mockActionDuplicate.mockResolvedValue(COPY);
  mockActionDelete.mockResolvedValue(undefined);
  useChatContextStore.getState().reset();
  window.history.replaceState(null, "", "/dashboard/cv-templates/tpl");
  for (const id of [CURRI.id, MINE.id, COPY.id]) useDocumentEditingStore.getState().cleanupDocument(id);
});

afterEach(() => {
  jest.useRealTimers();
});

describe("TemplateWorkspace: a Curri template", () => {
  it("says the first change makes a copy, shows the name as plain text and has no Delete", () => {
    renderWorkspace(CURRI);

    expect(screen.getByText("Classic is a Curri template. Your first change makes your own copy.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Template name/ })).not.toBeInTheDocument();
    expect(screen.getByText("Classic")).toHaveAccessibleDescription("You can rename it once it's your copy.");

    fireEvent.click(screen.getByRole("button", { name: "More for Classic" }));
    const menu = screen.getByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: "Duplicate" })).toBeInTheDocument();
    expect(within(menu).queryByRole("menuitem", { name: "Delete" })).not.toBeInTheDocument();
  });

  it("decides by owner: a public template the user owns is edited directly", async () => {
    mockTemplates[CURRI.id] = { ...CURRI, auth0_user_id: USER_ID };
    renderWorkspace(CURRI);

    expect(screen.getByText("Editing Classic. Changes save as you go.")).toBeInTheDocument();
    changeAVariable();
    waitForAutosave();
    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledWith("tpl-curri", expect.anything()));
    expect(mockDuplicateTemplate).not.toHaveBeenCalled();
  });

  it("copies it on the first change, saves the change on the copy and goes on there in place", async () => {
    renderWorkspace(CURRI);
    fireEvent.change(screen.getByRole("searchbox", { name: "Search settings" }), { target: { value: "layout" } });

    changeAVariable();

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith('This is now your copy: "Classic (mine)".', "success"));
    expect(mockDuplicateTemplate).toHaveBeenCalledTimes(1);
    expect(mockDuplicateTemplate).toHaveBeenCalledWith("tpl-curri", { name: "Classic (mine)" });
    expect(mockUpdateTemplate).toHaveBeenCalledTimes(1);
    expect(mockUpdateTemplate).toHaveBeenCalledWith("tpl-copy", {
      style_variables: expect.objectContaining({ layout: { allow_item_breaks: true, show_dividers: false } }),
    });
    // The copy opens with the changed styles, at its own address, in the same workspace.
    expect(layout(mockTemplates[COPY.id].style_variables)).toEqual({ allow_item_breaks: true, show_dividers: false });
    expect(window.location.pathname).toBe("/dashboard/cv-templates/tpl-copy");
    expect(mockReplace).not.toHaveBeenCalled();
    // The page composes the copy, not the template it was made from.
    expect((previewProps?.content as Template).id).toBe("tpl-copy");
    expect(screen.getByText("Editing Classic (mine). Changes save as you go.")).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search settings" })).toHaveValue("layout");

    // A later change goes through the normal autosave, on the copy.
    changeAnotherVariable();
    waitForAutosave();
    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledTimes(2));
    expect(mockUpdateTemplate.mock.calls[1][0]).toBe("tpl-copy");
    expect(savedStyles(mockUpdateTemplate.mock.calls[1])).toEqual({ allow_item_breaks: true, show_dividers: true });
    expect(mockDuplicateTemplate).toHaveBeenCalledTimes(1);
    expect(mockUpdateTemplate).not.toHaveBeenCalledWith("tpl-curri", expect.anything());
  });

  it("makes one copy for changes made while it is on its way, and saves all of them on it", async () => {
    const copy = deferred<{ data: Template }>();
    mockDuplicateTemplate.mockReturnValue(copy.promise);
    renderWorkspace(CURRI);

    changeAVariable();
    changeAnotherVariable();
    expect(mockDuplicateTemplate).toHaveBeenCalledTimes(1);

    await act(async () => copy.resolve({ data: COPY }));
    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalled());
    expect(mockDuplicateTemplate).toHaveBeenCalledTimes(1);
    expect(mockUpdateTemplate).toHaveBeenCalledTimes(1);
    expect(savedStyles(mockUpdateTemplate.mock.calls[0])).toEqual({ allow_item_breaks: true, show_dividers: true });
    expect(layout(mockTemplates[COPY.id].style_variables)).toEqual({ allow_item_breaks: true, show_dividers: true });
  });

  it("keeps Duplicate off while the copy is on its way", async () => {
    const copy = deferred<{ data: Template }>();
    mockDuplicateTemplate.mockReturnValue(copy.promise);
    renderWorkspace(CURRI);

    changeAVariable();
    fireEvent.click(screen.getByRole("button", { name: "More for Classic" }));
    expect(screen.getByRole("menuitem", { name: "Duplicate" })).toHaveAttribute("aria-disabled", "true");
    expect(mockActionDuplicate).not.toHaveBeenCalled();

    await act(async () => copy.resolve({ data: COPY }));
  });

  it("still saves the changes on the copy when the workspace closes while the copy is on its way, quietly", async () => {
    const copy = deferred<{ data: Template }>();
    mockDuplicateTemplate.mockReturnValue(copy.promise);
    const { unmount } = renderWorkspace(CURRI);

    changeAVariable();
    unmount();
    expect(mockUpdateTemplate).not.toHaveBeenCalled();

    await act(async () => copy.resolve({ data: COPY }));
    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledTimes(1));
    expect(mockUpdateTemplate.mock.calls[0][0]).toBe("tpl-copy");
    expect(savedStyles(mockUpdateTemplate.mock.calls[0])).toEqual({ allow_item_breaks: true, show_dividers: false });
    expect(layout(mockTemplates[COPY.id].style_variables)).toEqual({ allow_item_breaks: true, show_dividers: false });
    expect(mockShowSnackbar).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe("/dashboard/cv-templates/tpl");
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("stays on the Curri template when the copy fails, and the next change tries again", async () => {
    mockDuplicateTemplate.mockRejectedValueOnce(new Error("down"));
    renderWorkspace(CURRI);

    changeAVariable();
    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not make your copy of the template. Try again.", "error")
    );
    expect(window.location.pathname).toBe("/dashboard/cv-templates/tpl");
    expect(mockUpdateTemplate).not.toHaveBeenCalled();

    changeAnotherVariable();
    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledTimes(1));
    expect(mockDuplicateTemplate).toHaveBeenCalledTimes(2);
    expect(savedStyles(mockUpdateTemplate.mock.calls[0])).toEqual({ allow_item_breaks: true, show_dividers: true });
  });

  it("opens the copy with the changes pending when their save fails, and Retry saves them", async () => {
    mockUpdateTemplate.mockRejectedValueOnce(new Error("down"));
    renderWorkspace(CURRI);

    changeAVariable();
    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("Made your copy, but your change was not saved. Try again.", "error")
    );
    expect(window.location.pathname).toBe("/dashboard/cv-templates/tpl-copy");
    expect(layout(mockTemplates[COPY.id].style_variables)).toEqual({ allow_item_breaks: true, show_dividers: false });
    expect(screen.getByRole("status")).toHaveTextContent("Not saved");

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledTimes(2));
    expect(mockUpdateTemplate.mock.calls[1][0]).toBe("tpl-copy");
    expect(savedStyles(mockUpdateTemplate.mock.calls[1])).toEqual({ allow_item_breaks: true, show_dividers: false });
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Saved"));
  });

  it("puts the copy in the chat in place of the Curri template", async () => {
    useChatContextStore.getState().addToContext(templateChatItem(CURRI));
    renderWorkspace(CURRI);

    changeAVariable();

    await waitFor(() =>
      expect(useChatContextStore.getState().activeContext).toEqual(expect.objectContaining({ id: "template-tpl-copy" }))
    );
  });

  it("shows its details read only", () => {
    renderWorkspace(CURRI);

    fireEvent.click(screen.getByRole("tab", { name: "Info" }));
    expect(screen.getByText("You can edit its description and styles once it's your copy.")).toBeInTheDocument();
    expect(screen.getByText("Serif text")).toBeInTheDocument();
    expect(screen.getByText("Modern")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Template description/ })).not.toBeInTheDocument();
  });
});

describe("TemplateWorkspace: the user's own template", () => {
  it("previews a change at once and saves it shortly after, saying so", async () => {
    renderWorkspace(MINE);
    expect(screen.getByText("Editing Classic (mine). Changes save as you go.")).toBeInTheDocument();

    changeAVariable();

    expect(previewProps?.styles).toEqual(expect.objectContaining({ layout: { allow_item_breaks: true, show_dividers: false } }));
    expect(screen.getByRole("status")).toHaveTextContent("Saving...");
    expect(mockUpdateTemplate).not.toHaveBeenCalled();
    waitForAutosave();
    await waitFor(() =>
      expect(mockUpdateTemplate).toHaveBeenCalledWith("tpl-mine", {
        style_variables: expect.objectContaining({ layout: { allow_item_breaks: true, show_dividers: false } }),
      })
    );
    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("Saved"));
    expect(layout(mockTemplates[MINE.id].style_variables)).toEqual({ allow_item_breaks: true, show_dividers: false });
    expect(mockDuplicateTemplate).not.toHaveBeenCalled();
  });

  it("merges changes made within the delay into one save", async () => {
    renderWorkspace(MINE);

    changeAVariable();
    act(() => {
      jest.advanceTimersByTime(400);
    });
    changeAnotherVariable();
    waitForAutosave();

    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledTimes(1));
    expect(savedStyles(mockUpdateTemplate.mock.calls[0])).toEqual({ allow_item_breaks: true, show_dividers: true });
  });

  it("sends one save at a time, then the newest changes, and only the newest reach the cache", async () => {
    const first = deferred<object>();
    mockUpdateTemplate.mockReturnValueOnce(first.promise);
    renderWorkspace(MINE);

    changeAVariable();
    waitForAutosave();
    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledTimes(1));

    // Two more changes while the first save is out.
    changeAnotherVariable();
    waitForAutosave();
    changeAVariable();
    waitForAutosave();
    await flush();
    expect(mockUpdateTemplate).toHaveBeenCalledTimes(1);

    await act(async () => first.resolve({}));
    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledTimes(2));
    expect(savedStyles(mockUpdateTemplate.mock.calls[1])).toEqual({ allow_item_breaks: false, show_dividers: true });
    // The first answer came while newer changes waited: the cache only took the newest.
    expect(layout(mockTemplates[MINE.id].style_variables)).toEqual({ allow_item_breaks: false, show_dividers: true });
    await flush();
    expect(mockUpdateTemplate).toHaveBeenCalledTimes(2);
  });

  it("keeps a change whose save failed and sends it again with the next change", async () => {
    mockUpdateTemplate.mockRejectedValueOnce(new Error("down"));
    renderWorkspace(MINE);

    changeAVariable();
    waitForAutosave();
    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("Could not save your change to the template. Try again.", "error"));
    expect(screen.getByRole("status")).toHaveTextContent("Not saved");

    changeAnotherVariable();
    waitForAutosave();
    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledTimes(2));
    expect(savedStyles(mockUpdateTemplate.mock.calls[1])).toEqual({ allow_item_breaks: true, show_dividers: true });
  });

  it("saves a change still waiting when the workspace closes", async () => {
    const { unmount } = renderWorkspace(MINE);

    changeAVariable();
    unmount();

    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledTimes(1));
    expect(mockUpdateTemplate.mock.calls[0][0]).toBe("tpl-mine");
    expect(savedStyles(mockUpdateTemplate.mock.calls[0])).toEqual({ allow_item_breaks: true, show_dividers: false });
  });

  it("says so when a change still waiting is not saved as the workspace closes", async () => {
    mockUpdateTemplate.mockRejectedValueOnce(new Error("offline"));
    const { unmount } = renderWorkspace(MINE);

    changeAVariable();
    unmount();

    await waitFor(() => expect(useUiStore.getState().snackbar.isOpen).toBe(true));
    expect(useUiStore.getState().snackbar).toEqual(
      expect.objectContaining({ severity: "error", message: 'Your last changes to "Classic (mine)" were not saved.' })
    );
  });

  it("sends a change still waiting as a keepalive request when the page goes away", async () => {
    renderWorkspace(MINE);

    changeAVariable();
    act(() => {
      window.dispatchEvent(new Event("pagehide"));
    });

    await waitFor(() =>
      expect(mockUpdateTemplate).toHaveBeenCalledWith(
        "tpl-mine",
        { style_variables: expect.objectContaining({ layout: { allow_item_breaks: true, show_dividers: false } }) },
        { keepalive: true }
      )
    );
    waitForAutosave();
    await flush();
    expect(mockUpdateTemplate).toHaveBeenCalledTimes(1);
  });

  it("shows the template again when it changed elsewhere, unless a change of ours is waiting", async () => {
    const { rerender } = renderWorkspace(MINE);
    const elsewhere = { ...STYLES, layout: { allow_item_breaks: false, show_dividers: true } } as unknown as StyleVariables;

    mockTemplates[MINE.id] = { ...MINE, style_variables: elsewhere };
    rerender(ui(MINE));
    expect(layout(previewProps?.styles)).toEqual({ allow_item_breaks: false, show_dividers: true });

    changeAVariable();
    mockTemplates[MINE.id] = { ...MINE, style_variables: STYLES };
    rerender(ui(MINE));
    expect(layout(previewProps?.styles)).toEqual({ allow_item_breaks: true, show_dividers: true });
  });

  describe("when Curri changes the template", () => {
    const baselineRevision = () => useDocumentEditingStore.getState().getDocumentState(MINE.id)?.baselineRevision;
    const withLayout = (value: Record<string, boolean>) => ({ ...STYLES, layout: value }) as unknown as StyleVariables;
    /** What useUiActionHandler does on TEMPLATE_UPDATED once the fresh template arrives. */
    const curriUpdates = (styles: StyleVariables) =>
      act(() => {
        useDocumentEditingStore.getState().refreshDocument(MINE.id, { ...MINE, style_variables: styles } as never, { rebase: true });
      });

    it("moves the Design tab's baseline for Curri's update, not when the workspace catches up with the server", () => {
      const { rerender } = renderWorkspace(MINE);
      expect(baselineRevision()).toBe(0);

      mockTemplates[MINE.id] = { ...MINE, style_variables: withLayout({ allow_item_breaks: false, show_dividers: true }) };
      rerender(ui(MINE));
      expect(layout(previewProps?.styles)).toEqual({ allow_item_breaks: false, show_dividers: true });
      expect(useDocumentEditingStore.getState().getDocumentState(MINE.id)?.refreshRevision).toBe(1);
      expect(baselineRevision()).toBe(0);

      curriUpdates(withLayout({ allow_item_breaks: true, show_dividers: true }));
      expect(baselineRevision()).toBe(1);
    });

    it("shows Curri's version and saves nothing when the user has no change on its way", () => {
      renderWorkspace(MINE);

      curriUpdates(withLayout({ allow_item_breaks: true, show_dividers: false }));
      waitForAutosave();

      expect(layout(previewProps?.styles)).toEqual({ allow_item_breaks: true, show_dividers: false });
      expect(mockUpdateTemplate).not.toHaveBeenCalled();
    });

    it("keeps both Curri's change and the user's pending change to another variable, and saves both", async () => {
      renderWorkspace(MINE);
      changeAVariable();

      curriUpdates(withLayout({ allow_item_breaks: false, show_dividers: true }));
      expect(layout(previewProps?.styles)).toEqual({ allow_item_breaks: true, show_dividers: true });

      waitForAutosave();
      await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledTimes(1));
      expect(savedStyles(mockUpdateTemplate.mock.calls[0])).toEqual({ allow_item_breaks: true, show_dividers: true });
    });

    it("does not put a change that was already saved back over Curri's", async () => {
      renderWorkspace(MINE);
      changeAVariable();
      waitForAutosave();
      await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledTimes(1));
      await flush();

      curriUpdates(withLayout({ allow_item_breaks: false, show_dividers: true }));
      waitForAutosave();

      expect(layout(previewProps?.styles)).toEqual({ allow_item_breaks: false, show_dividers: true });
      expect(mockUpdateTemplate).toHaveBeenCalledTimes(1);
    });
  });

  it("undoes, redoes and resets changes, and saves where they land", async () => {
    renderWorkspace(MINE);
    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();

    changeAVariable();
    waitForAutosave();
    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(layout(previewProps?.styles)).toEqual({ allow_item_breaks: false, show_dividers: false });
    waitForAutosave();
    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledTimes(2));
    expect(savedStyles(mockUpdateTemplate.mock.calls[1])).toEqual({ allow_item_breaks: false, show_dividers: false });

    fireEvent.keyDown(document, { key: "y", ctrlKey: true });
    expect(layout(previewProps?.styles)).toEqual({ allow_item_breaks: true, show_dividers: false });
    waitForAutosave();
    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledTimes(3));
    expect(savedStyles(mockUpdateTemplate.mock.calls[2])).toEqual({ allow_item_breaks: true, show_dividers: false });

    fireEvent.click(screen.getByRole("button", { name: "Reset all changes" }));
    const confirm = screen.getByRole("group", { name: "Reset all changes" });
    expect(within(confirm).getByText("Reset all changes?")).toBeInTheDocument();
    fireEvent.click(within(confirm).getByRole("button", { name: "Reset" }));
    expect(layout(previewProps?.styles)).toEqual({ allow_item_breaks: false, show_dividers: false });
    waitForAutosave();
    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledTimes(4));
    expect(savedStyles(mockUpdateTemplate.mock.calls[3])).toEqual({ allow_item_breaks: false, show_dividers: false });
  });

  it("renames it in place", async () => {
    renderWorkspace(MINE);

    fireEvent.click(screen.getByRole("button", { name: /Template name: Classic \(mine\)/ }));
    const input = screen.getByRole("textbox", { name: "Template name" });
    fireEvent.change(input, { target: { value: "Modern" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledWith("tpl-mine", { name: "Modern" }));
    expect(mockTemplates[MINE.id].name).toBe("Modern");
  });

  it("says why an empty name is not saved", async () => {
    renderWorkspace(MINE);

    fireEvent.click(screen.getByRole("button", { name: /Template name: Classic \(mine\)/ }));
    const input = screen.getByRole("textbox", { name: "Template name" });
    fireEvent.change(input, { target: { value: "  " } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("The name can't be empty.", "error"));
    expect(mockUpdateTemplate).not.toHaveBeenCalled();
    expect(await screen.findByRole("button", { name: /Template name: Classic \(mine\)/ })).toHaveFocus();
  });

  it("shows the server's reason when a rename fails, puts the name back and keeps the focus on it", async () => {
    mockUpdateTemplate.mockRejectedValueOnce(
      new ApiError("Template name must be unique", 400, { message: "Template name must be unique" })
    );
    renderWorkspace(MINE);

    fireEvent.click(screen.getByRole("button", { name: /Template name: Classic \(mine\)/ }));
    const input = screen.getByRole("textbox", { name: "Template name" });
    fireEvent.change(input, { target: { value: "Modern" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("Template name must be unique", "error"));
    const name = await screen.findByRole("button", { name: /Template name: Classic \(mine\)/ });
    expect(name).toHaveFocus();
  });

  it("edits the description and the styles in place on the Info tab", async () => {
    renderWorkspace(MINE);
    fireEvent.click(screen.getByRole("tab", { name: "Info" }));

    fireEvent.click(screen.getByRole("button", { name: /Template description: Serif text/ }));
    const input = screen.getByRole("textbox", { name: "Template description" });
    fireEvent.change(input, { target: { value: "Clean serif text " } });
    fireEvent.keyDown(input, { key: "Enter" });
    await waitFor(() => expect(mockUpdateTemplate).toHaveBeenCalledWith("tpl-mine", { description: "Clean serif text" }));

    fireEvent.mouseDown(screen.getByRole("combobox", { name: "Styles" }));
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: "Minimal" }));
    await waitFor(() =>
      expect(mockUpdateTemplate).toHaveBeenCalledWith("tpl-mine", { styleIds: ["style-modern", "style-minimal"] })
    );
    expect(mockTemplates[MINE.id].styleIds).toEqual(["style-modern", "style-minimal"]);
  });

  it("puts the description back when its save fails", async () => {
    mockUpdateTemplate.mockRejectedValueOnce(new Error("down"));
    renderWorkspace(MINE);
    fireEvent.click(screen.getByRole("tab", { name: "Info" }));

    fireEvent.click(screen.getByRole("button", { name: /Template description: Serif text/ }));
    const input = screen.getByRole("textbox", { name: "Template description" });
    fireEvent.change(input, { target: { value: "Clean" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(mockShowSnackbar).toHaveBeenCalledWith("Could not save your change to the template. Try again.", "error"));
    expect(mockTemplates[MINE.id].description).toBe("Serif text");
  });

  it("saves a change still waiting before it duplicates", async () => {
    renderWorkspace(MINE);

    changeAVariable();
    fireEvent.click(screen.getByRole("button", { name: "More for Classic (mine)" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Duplicate" }));

    await waitFor(() => expect(mockActionDuplicate).toHaveBeenCalledWith("tpl-mine"));
    expect(mockUpdateTemplate).toHaveBeenCalledTimes(1);
    expect(mockUpdateTemplate.mock.invocationCallOrder[0]).toBeLessThan(mockActionDuplicate.mock.invocationCallOrder[0]);
  });

  it("deletes it after the inline confirm, dropping a change still waiting", async () => {
    renderWorkspace(MINE);

    changeAVariable();
    fireEvent.click(screen.getByRole("button", { name: "More for Classic (mine)" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
    expect(screen.getByText("Delete this template?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("menuitem", { name: "Delete" }));

    await waitFor(() => expect(mockActionDelete).toHaveBeenCalledWith("tpl-mine"));
    waitForAutosave();
    await flush();
    expect(mockUpdateTemplate).not.toHaveBeenCalled();
  });

  it("offers the way back when the template does not exist", () => {
    mockTemplates = {};
    mockError = new Error("Not found");
    renderWorkspace(MINE);

    expect(screen.getByRole("heading", { name: "Template not found" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to templates" }));
    expect(mockPush).toHaveBeenCalledWith("/dashboard/cv-templates");
  });

  it("mounts the workspace at once while the template loads: the tabs, a quiet toolbar, the page behind its sheet, no grey block", () => {
    mockTemplates = {};
    rememberTemplateImages([{ id: MINE.id, thumbnailUrl: "https://img/card.webp", previewPageUrls: ["https://img/page-1.webp"] }]);
    const { container } = renderWorkspace(MINE);

    expect(screen.getByRole("tab", { name: "Design" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Info" })).toBeInTheDocument();
    expect(container.querySelector(".MuiSkeleton-root")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Template not found" })).toBeNull();
    // The controls that need the template wait; history and zoom are there
    expect(screen.queryByRole("button", { name: /^More for/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
    expect(screen.queryByRole("switch")).toBeNull();
    // The page mounts now, with the best image the browser has for the sheet
    expect(previewProps).toMatchObject({ content: null, isLoading: true, placeholderSrc: "https://img/page-1.webp" });
  });

  it("falls back to the card image when the page image is not known", () => {
    mockTemplates = {};
    rememberTemplateImages([{ id: MINE.id, thumbnailUrl: "https://img/card.webp", previewPageUrls: [] }]);
    renderWorkspace(MINE);

    expect(previewProps?.placeholderSrc).toBe("https://img/card.webp");
  });

  it("waits for the user before deciding whose template it is", () => {
    (useUser as jest.Mock).mockReturnValue({ user: undefined, isLoading: true });
    renderWorkspace(MINE);

    expect(screen.queryByText(/Your first change makes your own copy/)).not.toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: /allow item breaks/i })).not.toBeInTheDocument();
  });
  describe("the template check", () => {
    const CHECKED = {
      ...MINE,
      check: { missing_fields: ["certifications.*.credential_url"], not_editable_fields: [], photo: "covered", render_failed: false },
    } as Template;

    it("tells what the server found as the first thing in the Design tab, not on the page", () => {
      mockTemplates = { [CHECKED.id]: CHECKED };
      renderWorkspace(CHECKED);

      const note = screen.getByRole("note", { name: "Template check" });
      expect(note).toHaveTextContent("1 CV field does not show on this template");
      expect(note).toHaveTextContent("Certifications: credential URL");
      expect(note).toHaveTextContent("Something sits on top of the photo spot, so it cannot be clicked to change the photo.");
      // First in the tab, above the line saying what the changes apply to.
      expect(note.parentElement!.firstElementChild).toBe(note);
      expect(note.nextElementSibling).toHaveTextContent(/save/i);
      // Nothing is drawn over the pages: the note is not in the canvas.
      expect(screen.getByTitle("Template Preview").parentElement!.contains(note)).toBe(false);
    });

    it("says nothing for a template without findings", () => {
      renderWorkspace(MINE);

      expect(screen.queryByRole("note", { name: "Template check" })).not.toBeInTheDocument();
    });
  });
});
