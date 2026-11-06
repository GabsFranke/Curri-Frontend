import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { TemplateListItem } from "@/types/style.types";
import TemplatePreview, { type PreviewList } from "../TemplatePreview";

const item = (n: number, extra: Partial<TemplateListItem> = {}): TemplateListItem => ({
  id: `tpl-${n}`,
  name: `Template ${n}`,
  description: `About ${n}`,
  styleIds: [],
  styles: [{ id: "classic", name: "Classic" }],
  groups: [],
  has_photo_spot: false,
  is_public: true,
  auth0_user_id: null,
  preview_image_url: null,
  thumbnailUrl: `https://img.test/${n}-card.webp`,
  previewPageUrls: [`https://img.test/${n}-1.webp`, `https://img.test/${n}-2.webp`],
  check: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
  ...extra,
});

/** The pages `useTemplates` has loaded, by page number; template n is the n-th (from 0) of 30. */
let mockLoadedPages: number[];
let mockOverrides: Record<number, Partial<TemplateListItem>>;
const mockRequests: { group?: string; q?: string; page?: number; limit?: number; sort?: string; photo?: boolean; styleIds?: string[]; enabled: boolean }[] = [];

jest.mock("@/hooks/useTemplates", () => ({
  useTemplates: (options: { group?: string; q?: string; page?: number; limit?: number; sort?: string; photo?: boolean; styleIds?: string[] }, enabled = true) => {
    mockRequests.push({ ...options, enabled });
    const page = options.page ?? 1;
    const size = options.limit ?? 100;
    const loaded = enabled && mockLoadedPages.includes(page);
    return {
      templates: loaded ? Array.from({ length: size }, (_, i) => item((page - 1) * size + i, mockOverrides[(page - 1) * size + i])) : [],
      total: 30,
      isLoading: false,
    };
  },
}));

const LIST: PreviewList = { group: "ats", total: 30 };

function renderPreview(props: { index: number; list?: PreviewList | null; opened?: TemplateListItem | null }) {
  const onIndexChange = jest.fn();
  const onClose = jest.fn();
  const view = (index: number, opened: TemplateListItem | null, list: PreviewList | null) => (
    <ThemeProvider theme={createAppTheme()}>
      <TemplatePreview
        list={list}
        index={index}
        opened={opened}
        onIndexChange={onIndexChange}
        onClose={onClose}
        actions={(template) => <button type="button">Use {template.name}</button>}
      />
    </ThemeProvider>
  );
  const rendered = render(view(props.index, props.opened ?? null, props.list === undefined ? LIST : props.list));
  return {
    onIndexChange,
    onClose,
    rerender: (index: number, opened: TemplateListItem | null = null) => rendered.rerender(view(index, opened, LIST)),
  };
}

beforeEach(() => {
  mockLoadedPages = [1, 2];
  mockOverrides = {};
  mockRequests.length = 0;
});

describe("TemplatePreview", () => {
  it("shows the list's total, the template's first two pages and its actions", () => {
    renderPreview({ index: 3 });

    const dialog = screen.getByRole("dialog", { name: "Template 3" });
    expect(within(dialog).getByText("4 of 30")).toBeInTheDocument();
    expect(within(dialog).getAllByRole("img").map((image) => image.getAttribute("src"))).toEqual([
      "https://img.test/3-1.webp",
      "https://img.test/3-2.webp",
    ]);
    expect(within(dialog).getByRole("button", { name: "Use Template 3" })).toBeInTheDocument();
  });

  it("shows the card image as one sheet before the page images exist", () => {
    mockOverrides = { 3: { previewPageUrls: [] } };
    renderPreview({ index: 3 });

    expect(screen.getAllByRole("img").map((image) => image.getAttribute("src"))).toEqual(["https://img.test/3-card.webp"]);
  });

  it("steps with the buttons and the arrow keys, and stops at both ends of the list", () => {
    const { onIndexChange, rerender } = renderPreview({ index: 0 });

    expect(screen.getByRole("button", { name: "Previous template" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next template" }));
    expect(onIndexChange).toHaveBeenLastCalledWith(1);

    rerender(1);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "ArrowLeft" });
    expect(onIndexChange).toHaveBeenLastCalledWith(0);

    onIndexChange.mockClear();
    rerender(29);
    expect(screen.getByRole("button", { name: "Next template" })).toBeDisabled();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "ArrowRight" });
    expect(onIndexChange).not.toHaveBeenCalled();
  });

  it("fetches the page that holds the index on demand, and the neighbours' pages", () => {
    mockLoadedPages = [2];
    renderPreview({ index: 24 });

    expect(screen.getByRole("heading", { name: "Template 24" })).toBeInTheDocument();
    expect(screen.getByText("25 of 30")).toBeInTheDocument();
    // The previous template (index 23) is on page 1, the next (25) on page 2.
    const asked = mockRequests.filter((request) => request.enabled).map((request) => request.page);
    expect(asked).toEqual(expect.arrayContaining([1, 2]));
    expect(mockRequests.every((request) => request.group === "ats" && request.limit === 24)).toBe(true);
  });

  it("shows the clicked template until a page that is not loaded arrives, then the template at the index", () => {
    mockLoadedPages = [];
    const { rerender } = renderPreview({ index: 5, opened: item(5) });
    expect(screen.getByRole("heading", { name: "Template 5" })).toBeInTheDocument();

    mockLoadedPages = [1];
    rerender(6);
    expect(screen.getByRole("heading", { name: "Template 6" })).toBeInTheDocument();
    expect(screen.getByText("7 of 30")).toBeInTheDocument();
  });

  it("keeps the clicked template while the list under it has changed, and acts on nothing while a stepped-to template is not loaded", () => {
    mockOverrides = { 5: { name: "Another" } };
    const { rerender } = renderPreview({ index: 5, opened: item(5) });
    // The page at the index now holds another template (a delete shifted the list): the clicked one stays.
    expect(screen.getByRole("heading", { name: "Template 5" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Use Template 5" })).toBeInTheDocument();

    mockLoadedPages = [1];
    rerender(30 - 1);
    // Index 29 is on page 2, not loaded: the count moved, the actions are gone and the bar says so.
    expect(screen.getByText("30 of 30")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Use / })).not.toBeInTheDocument();
    expect(screen.getByText("Loading the template...")).toBeInTheDocument();
  });

  it("walks the sorted and filtered list it was opened from", () => {
    mockLoadedPages = [1];
    renderPreview({ index: 3, list: { group: "ats", sort: "name_desc", photo: true, styleIds: ["modern"], total: 30 } });

    const asked = mockRequests.filter((request) => request.enabled);
    expect(asked.length).toBeGreaterThan(0);
    expect(asked.every((request) => request.sort === "name_desc" && request.photo === true && request.styleIds?.join() === "modern")).toBe(true);
  });

  it("walks a leading list first (Your templates ahead of everything) as one list", () => {
    mockLoadedPages = [1];
    renderPreview({ index: 1, list: { group: "everything", total: 30, before: { group: "yours", total: 4 } } });
    expect(screen.getByText("2 of 30")).toBeInTheDocument();
    // index 1 is inside Your templates (4), its neighbours too
    expect(mockRequests.filter((request) => request.enabled).every((request) => request.group === "yours" && request.page === 1)).toBe(true);

    mockRequests.length = 0;
    renderPreview({ index: 28, list: { group: "everything", total: 30, before: { group: "yours", total: 4 } } });
    // index 28 is the 25th of everything: its second page
    expect(mockRequests.filter((request) => request.enabled && request.group === "everything").map((request) => request.page)).toContain(2);
  });

  it("asks for nothing while it is closed", () => {
    renderPreview({ index: 0, list: null });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(mockRequests.every((request) => !request.enabled)).toBe(true);
  });

  it("walks a plain list it was given, without asking the templates API", () => {
    mockLoadedPages = [];
    const items = [item(0), item(1), item(2)];
    const onIndexChange = jest.fn();
    render(
      <ThemeProvider theme={createAppTheme()}>
        <TemplatePreview
          list={{ total: 3 }}
          items={items}
          index={1}
          opened={null}
          onIndexChange={onIndexChange}
          onClose={jest.fn()}
          actions={(template) => <button type="button">Use {template.name}</button>}
        />
      </ThemeProvider>
    );

    const dialog = screen.getByRole("dialog", { name: "Template 1" });
    expect(within(dialog).getByText("2 of 3")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Use Template 1" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next template" }));
    expect(onIndexChange).toHaveBeenCalledWith(2);
    expect(mockRequests.every((request) => !request.enabled)).toBe(true);
  });
});
