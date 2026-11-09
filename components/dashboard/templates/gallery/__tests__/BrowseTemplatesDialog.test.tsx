import React from "react";
import { fireEvent, render, renderHook, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { useUser } from "@auth0/nextjs-auth0";
import { createAppTheme } from "@/styles/theme";
import type { TemplateListItem } from "@/types/style.types";
import BrowseTemplatesDialog from "../BrowseTemplatesDialog";
import { useTemplateChoices } from "../useTemplateChoices";

const item = (id: string, name: string): TemplateListItem => ({
  id,
  name,
  description: `${name} description`,
  styleIds: [],
  styles: [],
  has_photo_spot: false,
  is_public: true,
  auth0_user_id: "auth0|curri",
  preview_image_url: null,
  thumbnailUrl: `https://img.test/${id}.webp`,
  previewPageUrls: [`https://img.test/${id}-1.webp`],
  check: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
});
const FIRST = item("t-1", "Classic");
const OTHER = item("t-9", "Creative");

/** The first page `useTemplates` returns for every list. */
let mockPage: TemplateListItem[];
const mockFetched: { template: unknown } = { template: null };

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }) }));
jest.mock("@/hooks/useTemplates", () => ({
  useTemplates: (_options: unknown, enabled = true) => ({
    templates: enabled ? mockPage : [],
    total: mockPage.length,
    isLoading: false,
    error: undefined,
    mutate: jest.fn(),
  }),
  useTemplateRows: () => ({ rows: [], totalRows: 0, nextOffset: null, isLoading: false, error: undefined, mutate: jest.fn() }),
  useTemplateStylesInUse: () => ({ styles: [], isLoading: false }),
  revalidateTemplateLists: jest.fn(),
}));
jest.mock("@/hooks/useTemplateData", () => ({ useTemplateData: () => mockFetched }));
jest.mock("@/hooks/useTemplateActions", () => ({ useTemplateActions: () => ({ duplicateTemplate: jest.fn(), deleteTemplate: jest.fn() }) }));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));

beforeEach(() => {
  mockPage = [FIRST];
  mockFetched.template = null;
  (useUser as jest.Mock).mockReturnValue({ user: { sub: "auth0|me" }, isLoading: false });
});

describe("BrowseTemplatesDialog", () => {
  it("chooses a template from its preview and closes", () => {
    const onChoose = jest.fn();
    const onClose = jest.fn();
    render(
      <ThemeProvider theme={createAppTheme()}>
        <BrowseTemplatesDialog open onClose={onClose} onChoose={onChoose} />
      </ThemeProvider>
    );

    const dialog = screen.getByRole("dialog", { name: "Choose a template" });
    // Cards here are plain: they preview, and have no menu or link to the workspace.
    expect(within(dialog).queryByRole("button", { name: "More for Classic" })).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getAllByRole("button", { name: "Classic" })[0]);

    const preview = screen.getByRole("dialog", { name: "Classic" });
    expect(within(preview).queryByRole("button", { name: "Use this template" })).not.toBeInTheDocument();
    fireEvent.click(within(preview).getByRole("button", { name: "Choose this template" }));
    expect(onChoose).toHaveBeenCalledWith(FIRST);
    expect(onClose).toHaveBeenCalled();
  });

  it("renders nothing while closed", () => {
    render(
      <ThemeProvider theme={createAppTheme()}>
        <BrowseTemplatesDialog open={false} onClose={jest.fn()} onChoose={jest.fn()} />
      </ThemeProvider>
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("useTemplateChoices", () => {
  it("keeps the order of the first page while the chosen template is on it", () => {
    mockPage = [FIRST, OTHER];
    const { result, rerender } = renderHook(({ id }) => useTemplateChoices(id, 4), { initialProps: { id: "t-1" } });
    expect(result.current.choices.map((choice) => choice.id)).toEqual(["t-1", "t-9"]);

    rerender({ id: "t-9" });
    expect(result.current.choices.map((choice) => choice.id)).toEqual(["t-1", "t-9"]);
  });

  it("shows a chosen template that is not on the first page first, fetched by its id, and keeps it there", () => {
    mockPage = [FIRST];
    mockFetched.template = { ...OTHER };
    const { result, rerender } = renderHook(({ id }) => useTemplateChoices(id, 4), { initialProps: { id: "t-9" } });
    expect(result.current.choices.map((choice) => choice.id)).toEqual(["t-9", "t-1"]);

    rerender({ id: "t-1" });
    expect(result.current.choices.map((choice) => choice.id)).toEqual(["t-9", "t-1"]);
  });
});
