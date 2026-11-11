import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { useUser } from "@auth0/nextjs-auth0";
import { createAppTheme } from "@/styles/theme";
import CVTemplatesView from "../CVTemplatesView";
import { templateTags } from "@/components/dashboard/templates/gallery/templateGalleryUtils";
import { useChatContextStore } from "@/store/chatContextStore";
import { useTemplateGalleryStore } from "@/store/templateGalleryStore";
import type { TemplateListItem } from "@/types/style.types";

const USER_ID = "auth0|me";
const item = (id: string, name: string, extra: Partial<TemplateListItem> = {}): TemplateListItem => ({
  id,
  name,
  description: `${name} description`,
  styleIds: ["classic"],
  styles: [{ id: "classic", name: "Classic" }],
  has_photo_spot: false,
  is_public: true,
  auth0_user_id: "auth0|curri",
  preview_image_url: null,
  thumbnailUrl: `https://img.test/${id}-card.webp`,
  previewPageUrls: [`https://img.test/${id}-1.webp`, `https://img.test/${id}-2.webp`],
  check: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
  ...extra,
});
const MINE = item("tpl-mine", "Classic (mine)", { is_public: false, auth0_user_id: USER_ID, description: undefined });
const ATS = item("tpl-ats", "ATS Modern", { styles: [{ id: "modern", name: "Modern" }], has_photo_spot: true });
const CLASSIC = item("tpl-classic", "Classic");

type Page = { templates: TemplateListItem[]; total: number };
type Batch = { rows: { group: string; label: string; total: number; templates: TemplateListItem[] }[]; nextOffset: number | null };
/** What `useTemplates` returns, by the list it is asked for: `group|q|page`. */
let mockLists: Record<string, Page>;
/** What `useTemplateRows` returns, by the batch it is asked for: `by|offset`, with the same suffixes. */
let mockBatches: Record<string, Batch>;
/** Batches that are still loading, by the same keys. */
const mockLoadingBatches = new Set<string>();
let mockListsError = false;
let mockListsLoading = false;
const mockRowCalls: { by: string; offset: number; rows: number; cards: number; sort?: string; photo?: boolean; styleIds?: string[] }[] = [];
const mockCalls: { group?: string; q?: string; page?: number; limit?: number; sort?: string; photo?: boolean; styleIds?: string[] }[] = [];
let mockSearch = "";
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockRevalidate = jest.fn();
const mockMutate = jest.fn();
const mockDuplicate = jest.fn();
const mockDelete = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  usePathname: () => "/dashboard/cv-templates",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));
jest.mock("@/hooks/useTemplates", () => ({
  useTemplates: (
    options: { group?: string; q?: string; page?: number; limit?: number; sort?: string; photo?: boolean; styleIds?: string[] },
    enabled = true
  ) => {
    if (!enabled) return { templates: [], total: 0, isLoading: false, error: undefined, mutate: mockMutate };
    mockCalls.push(options);
    // A list narrowed by the View menu is looked up with a suffix: `|photo`, `|styles:modern`, `|name_desc`.
    const suffix = `${options.photo ? "|photo" : ""}${options.styleIds ? `|styles:${options.styleIds.join(",")}` : ""}${
      options.sort && options.sort !== "newest" ? `|${options.sort}` : ""
    }`;
    const page = mockLists[`${options.group ?? ""}|${options.q ?? ""}|${options.page ?? 1}${suffix}`] ?? { templates: [], total: 0 };
    return {
      templates: mockListsError ? [] : page.templates,
      total: mockListsError ? 0 : page.total,
      isLoading: mockListsLoading,
      error: mockListsError ? new Error("down") : undefined,
      mutate: mockMutate,
    };
  },
  useTemplateRows: (
    options: { by: string; offset: number; rows: number; cards: number; sort?: string; photo?: boolean; styleIds?: string[] },
    enabled = true
  ) => {
    if (!enabled) return { rows: [], totalRows: 0, nextOffset: null, isLoading: false, error: undefined, mutate: mockMutate };
    mockRowCalls.push(options);
    const suffix = `${options.photo ? "|photo" : ""}${options.styleIds ? `|styles:${options.styleIds.join(",")}` : ""}${
      options.sort && options.sort !== "newest" ? `|${options.sort}` : ""
    }`;
    const key = `${options.by}|${options.offset}${suffix}`;
    const batch = mockBatches[key] ?? { rows: [], nextOffset: null };
    return {
      rows: mockListsError ? [] : batch.rows,
      totalRows: batch.rows.length,
      nextOffset: batch.nextOffset,
      isLoading: mockListsLoading || mockLoadingBatches.has(key),
      error: mockListsError ? new Error("down") : undefined,
      mutate: mockMutate,
    };
  },
  useTemplateStylesInUse: () => ({
    styles: [
      { id: "modern", name: "Modern", count: 9 },
      { id: "classic", name: "Classic", count: 4 },
    ],
    isLoading: false,
  }),
  revalidateTemplateLists: () => mockRevalidate(),
}));
jest.mock("@/hooks/useTemplateActions", () => ({
  useTemplateActions: () => ({ duplicateTemplate: mockDuplicate, deleteTemplate: mockDelete }),
}));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));

const renderGallery = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <CVTemplatesView />
    </ThemeProvider>
  );

const card = (name: string) => screen.getByRole("article", { name });

beforeEach(() => {
  jest.clearAllMocks();
  mockCalls.length = 0;
  mockRowCalls.length = 0;
  mockLoadingBatches.clear();
  mockListsError = false;
  mockListsLoading = false;
  mockSearch = "";
  useTemplateGalleryStore.setState({ sort: "newest", groupBy: "styles", collapsedGroups: [] });
  localStorage.clear();
  mockLists = {
    "yours||1": { templates: [MINE], total: 1 },
    "everything||1": { templates: [CLASSIC, ATS], total: 7 },
    "modern||1": { templates: [ATS], total: 5 },
    "with-photo||1": { templates: [], total: 0 },
    "|serif|1": { templates: [CLASSIC], total: 1 },
    "|nothing|1": { templates: [], total: 0 },
  };
  mockBatches = { "style|0": { rows: [{ group: "modern", label: "Modern", total: 5, templates: [ATS] }], nextOffset: null } };
  (useUser as jest.Mock).mockReturnValue({ user: { sub: USER_ID }, isLoading: false });
  mockDuplicate.mockResolvedValue(MINE);
  mockDelete.mockResolvedValue(undefined);
  useChatContextStore.getState().reset();
});

describe("CVTemplatesView", () => {
  it("goes back to the rows when the address loses its group (the nav's Templates link on ?group=modern)", () => {
    mockSearch = "group=modern";
    const view = () => (
      <ThemeProvider theme={createAppTheme()}>
        <CVTemplatesView />
      </ThemeProvider>
    );
    const { rerender } = render(view());
    expect(screen.getByRole("heading", { name: /^Modern/ })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "All templates" })).not.toBeInTheDocument();

    mockSearch = "";
    rerender(view());

    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("region", { name: "All templates" })).toBeInTheDocument();
  });

  it("links to the New template page from the header", () => {
    renderGallery();

    expect(screen.getByRole("link", { name: "New template" })).toHaveAttribute("href", "/dashboard/cv-templates/new");
  });

  it("shows a row per style, leaving out the rows with nothing in them, and counts the user's and Curri's templates", () => {
    renderGallery();

    expect(screen.getByRole("heading", { name: "Templates" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("8 templates");
    for (const label of ["Your templates", "Modern", "All templates"]) {
      expect(screen.getByRole("region", { name: label })).toBeInTheDocument();
    }
    expect(screen.queryByRole("region", { name: "Classic" })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Your templates" })).getByRole("article", { name: "Classic (mine)" })
    ).toBeInTheDocument();
    expect(within(card("Classic")).getByText("Classic description")).toBeInTheDocument();
  });

  it("tags a card Photo first, then its styles, and has no owner chip", () => {
    renderGallery();

    const chips = within(within(screen.getByRole("region", { name: "Modern" })).getByRole("article", { name: "ATS Modern" }));
    expect(chips.getByText("Photo")).toBeInTheDocument();
    expect(chips.getByText("Modern")).toBeInTheDocument();
    expect(screen.queryByText("Curri")).not.toBeInTheDocument();
  });

  it("shows one Photo chip on a template with a photo spot and a style called Photo", () => {
    expect(
      templateTags({
        has_photo_spot: true,
        styles: [
          { id: "photo", name: "Photo" },
          { id: "organic", name: "Organic" },
        ],
      } as unknown as Parameters<typeof templateTags>[0])
    ).toEqual(["Photo", "Organic"]);
  });

  it("scrolls a row that holds more cards than fit, with See all and the arrows", () => {
    // One card's width: the row fits one column.
    const width = jest.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(280);
    mockBatches["style|0"].rows[0] = { group: "modern", label: "Modern", total: 2, templates: [ATS, CLASSIC] };
    try {
      renderGallery();
      const row = screen.getByRole("region", { name: "Modern" });
      // Both cards are in the row; the second is past its edge until the row scrolls.
      expect(within(row).getAllByRole("article")).toHaveLength(2);
      expect(within(row).getByRole("button", { name: "See all 2" })).toBeInTheDocument();
      expect(within(row).getByRole("button", { name: "Previous: Modern" })).toBeDisabled();
      expect(within(row).getByRole("button", { name: "Next: Modern" })).toBeInTheDocument();
    } finally {
      width.mockRestore();
    }
  });

  it("says it is loading until the user is known", () => {
    (useUser as jest.Mock).mockReturnValue({ user: undefined, isLoading: true });
    renderGallery();

    expect(screen.getByText("Loading templates")).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("opens a group as a grid from See all, and writes the group to the address", () => {
    renderGallery();

    fireEvent.click(within(screen.getByRole("region", { name: "All templates" })).getByRole("button", { name: "See all 7" }));
    expect(mockCalls.at(-1)).toEqual(expect.objectContaining({ group: "everything", limit: 24, sort: "newest" }));
    expect(mockPush).toHaveBeenLastCalledWith("/dashboard/cv-templates?group=everything", { scroll: false });

    fireEvent.click(screen.getByRole("button", { name: "All" }));
    fireEvent.click(within(screen.getByRole("region", { name: "Modern" })).getByRole("button", { name: "See all 5" }));
    expect(mockCalls.at(-1)).toEqual(expect.objectContaining({ group: "modern", limit: 24, sort: "newest" }));
    expect(screen.getByRole("article", { name: "ATS Modern" })).toBeInTheDocument();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    // A new group is a history entry, so the browser Back and Forward walk through the groups.
    expect(mockPush).toHaveBeenLastCalledWith("/dashboard/cv-templates?group=modern", { scroll: false });
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("searches the user's and Curri's templates after the typing pauses, and clears the search from the empty state", () => {
    jest.useFakeTimers();
    try {
      renderGallery();

      fireEvent.change(screen.getByRole("searchbox", { name: "Search templates" }), { target: { value: "serif" } });
      expect(mockCalls.some((call) => call.q === "serif")).toBe(false);
      act(() => {
        jest.advanceTimersByTime(400);
      });
      expect(mockCalls.at(-1)).toEqual(expect.objectContaining({ group: undefined, q: "serif", limit: 24, sort: "newest" }));
      expect(screen.getByRole("article", { name: "Classic" })).toBeInTheDocument();
      expect(mockReplace).toHaveBeenLastCalledWith("/dashboard/cv-templates?q=serif", { scroll: false });

      fireEvent.change(screen.getByRole("searchbox", { name: "Search templates" }), { target: { value: "nothing" } });
      act(() => {
        jest.advanceTimersByTime(400);
      });
      expect(screen.getByRole("heading", { name: "No templates found" })).toBeInTheDocument();
      fireEvent.click(within(screen.getByRole("heading", { name: "No templates found" }).parentElement as HTMLElement).getByRole("button", { name: "Clear search" }));
      act(() => {
        jest.advanceTimersByTime(10);
      });
      expect(screen.getByRole("region", { name: "Your templates" })).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  it("previews a card on a plain click and leaves a ctrl click to the browser", () => {
    renderGallery();

    fireEvent.click(within(card("Classic")).getByRole("link", { name: "Classic" }), { ctrlKey: true });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    fireEvent.click(within(card("Classic")).getByRole("link", { name: "Classic" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Classic" })).toBeInTheDocument();
    expect(within(dialog).getByText("1 of 7")).toBeInTheDocument();
    expect(within(dialog).getAllByRole("img")).toHaveLength(2);
  });

  it("goes to New CV with the template chosen from the preview", () => {
    renderGallery();

    fireEvent.click(within(card("Classic")).getByRole("link", { name: "Classic" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Use this template" }));
    expect(mockPush).toHaveBeenCalledWith("/dashboard/my-cvs/new?templateId=tpl-classic");
  });

  it("links the card to the template workspace, and opens it from the menu", () => {
    renderGallery();

    expect(within(card("Classic")).getByRole("link", { name: "Open Classic" })).toHaveAttribute(
      "href",
      "/dashboard/cv-templates/tpl-classic"
    );
    fireEvent.click(within(card("Classic")).getByRole("button", { name: "More for Classic" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Open" }));
    expect(mockPush).toHaveBeenCalledWith("/dashboard/cv-templates/tpl-classic");
  });

  it("adds a template to the chat", () => {
    renderGallery();

    fireEvent.click(within(card("Classic")).getByRole("button", { name: "Add Classic to chat" }));
    expect(useChatContextStore.getState().activeContext).toEqual(
      expect.objectContaining({ id: "template-tpl-classic", type: "template", label: "Classic" })
    );
  });

  it("duplicates any template and deletes only the user's own, after the inline confirm", () => {
    renderGallery();

    fireEvent.click(within(card("Classic")).getByRole("button", { name: "More for Classic" }));
    let menu = screen.getByRole("menu");
    expect(within(menu).queryByRole("menuitem", { name: "Delete" })).not.toBeInTheDocument();
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Duplicate" }));
    expect(mockDuplicate).toHaveBeenCalledWith("tpl-classic");

    fireEvent.click(within(card("Classic (mine)")).getByRole("button", { name: "More for Classic (mine)" }));
    menu = screen.getByRole("menu");
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Delete" }));
    expect(within(menu).getByText("Delete this template?")).toBeInTheDocument();
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Delete" }));
    expect(mockDelete).toHaveBeenCalledWith("tpl-mine");
  });

  describe("navigation", () => {
    const openView = () => fireEvent.click(screen.getByRole("button", { name: /^View/ }));
    const view = () => within(screen.getByRole("dialog", { name: "View" }));
    const page = () => (
      <ThemeProvider theme={createAppTheme()}>
        <CVTemplatesView />
      </ThemeProvider>
    );

    it("gives a group grid a heading with the way back to the rows", () => {
      renderGallery();

      fireEvent.click(within(screen.getByRole("region", { name: "All templates" })).getByRole("button", { name: "See all 7" }));
      // See all of All templates is no chip: nothing looks like plain All
      expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByRole("heading", { name: /All templates/ })).toHaveTextContent("7");

      fireEvent.click(screen.getByRole("button", { name: "All styles" }));
      expect(mockPush).toHaveBeenLastCalledWith("/dashboard/cv-templates", { scroll: false });
      expect(screen.getByRole("region", { name: "Modern" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "All styles" })).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Yours" }));
      expect(screen.getByRole("heading", { name: /Your templates/ })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Yours" })).toHaveAttribute("aria-pressed", "true");
      // The All chip always returns to the rows
      fireEvent.click(screen.getByRole("button", { name: "All" }));
      expect(screen.getByRole("region", { name: "Your templates" })).toBeInTheDocument();
    });

    it("follows the address on the browser Back and Forward, without writing it back", () => {
      const { rerender } = render(page());
      fireEvent.click(within(screen.getByRole("region", { name: "Modern" })).getByRole("button", { name: "See all 5" }));
      // the address follows the gallery
      mockSearch = "group=modern";
      rerender(page());
      expect(screen.getByRole("heading", { name: /^Modern/ })).toBeInTheDocument();

      // Back: the address loses the group
      mockSearch = "";
      rerender(page());
      expect(screen.getByRole("region", { name: "All templates" })).toBeInTheDocument();

      // Forward: the group is back
      mockSearch = "group=modern";
      rerender(page());
      expect(screen.getByRole("heading", { name: /^Modern/ })).toBeInTheDocument();
      // one write, for the chip: Back and Forward add nothing to the history
      expect(mockPush).toHaveBeenCalledTimes(1);
    });

    it("closes the preview when the address changes from outside", async () => {
      const { rerender } = render(page());
      fireEvent.click(within(screen.getByRole("region", { name: "Modern" })).getByRole("link", { name: "ATS Modern" }));
      expect(screen.getByRole("heading", { name: "ATS Modern" })).toBeInTheDocument();

      mockSearch = "group=with-photo";
      rerender(page());
      await waitFor(() => expect(screen.queryByRole("heading", { name: "ATS Modern" })).not.toBeInTheDocument());
    });

    it("keeps the count on the header while the next view loads", () => {
      const { rerender } = render(page());
      expect(screen.getByRole("status")).toHaveTextContent("8 templates");

      mockListsLoading = true;
      mockSearch = "group=with-photo";
      rerender(page());
      expect(screen.getAllByRole("status")[0]).toHaveTextContent("8 templates");
    });

    it("sorts the rows, the grids and the preview list, and keeps the choice", () => {
      mockLists["everything||1|name_desc"] = { templates: [ATS, CLASSIC], total: 7 };
      mockBatches["style|0|name_desc"] = { rows: [{ group: "modern", label: "Modern", total: 5, templates: [ATS] }], nextOffset: null };
      renderGallery();

      openView();
      fireEvent.click(view().getByRole("button", { name: "Name" }));
      // a new sort starts in its natural order: A to Z
      expect(useTemplateGalleryStore.getState().sort).toBe("name_asc");
      fireEvent.click(view().getByRole("button", { name: "Z to A" }));
      expect(useTemplateGalleryStore.getState().sort).toBe("name_desc");
      expect(JSON.parse(localStorage.getItem("template-gallery-storage") as string).state.sort).toBe("name_desc");
      fireEvent.keyDown(screen.getByRole("dialog", { name: "View" }), { key: "Escape" });

      expect(mockCalls.some((call) => call.group === "everything" && call.limit === 6 && call.sort === "name_desc")).toBe(true);
      const region = screen.getByRole("region", { name: "All templates" });
      expect(within(region).getAllByRole("article").map((article) => article.getAttribute("aria-label"))).toEqual(["ATS Modern", "Classic"]);

      fireEvent.click(within(region).getByRole("link", { name: "ATS Modern" }));
      expect(mockCalls.at(-1)).toEqual(expect.objectContaining({ group: "everything", sort: "name_desc", page: 1, limit: 24 }));
      expect(within(screen.getByRole("dialog", { name: /ATS Modern/ })).getByText("1 of 7")).toBeInTheDocument();
    });

    it("narrows rows and grids by the photo switch and a style, counts the filters and clears them", () => {
      mockBatches["style|0|photo"] = { rows: [{ group: "modern", label: "Modern", total: 5, templates: [ATS] }], nextOffset: null };
      mockLists["everything||1|photo"] = { templates: [ATS], total: 1 };
      renderGallery();

      openView();
      fireEvent.click(view().getByRole("switch", { name: "Has a photo spot" }));
      expect(screen.getByRole("button", { name: "View, 1 filter on", hidden: true })).toBeInTheDocument();
      fireEvent.keyDown(screen.getByRole("dialog", { name: "View" }), { key: "Escape" });
      // a row with no match is left out
      expect(screen.queryByRole("region", { name: "Your templates" })).not.toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Modern" })).toBeInTheDocument();
      expect(mockRowCalls.at(-1)).toEqual(expect.objectContaining({ by: "style", photo: true }));
      expect(within(screen.getByRole("list", { name: "Active filters" })).getByText("Has a photo spot")).toBeInTheDocument();

      // a style on top, with its count in the menu: nothing matches both
      openView();
      fireEvent.click(view().getByRole("button", { name: "Modern (9)" }));
      expect(screen.getByRole("button", { name: "View, 2 filters on", hidden: true })).toBeInTheDocument();
      expect(mockCalls.at(-1)).toEqual(expect.objectContaining({ photo: true, styleIds: ["modern"] }));
      expect(screen.getByRole("heading", { name: "No templates found", hidden: true })).toBeInTheDocument();

      fireEvent.click(view().getByRole("button", { name: "Clear filters" }));
      fireEvent.keyDown(screen.getByRole("dialog", { name: "View" }), { key: "Escape" });
      expect(screen.getByRole("button", { name: "View" })).toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Your templates" })).toBeInTheDocument();
    });

    it("offers Clear filters from the empty state of a grid", () => {
      mockSearch = "group=modern";
      renderGallery();

      openView();
      fireEvent.click(view().getByRole("switch", { name: "Has a photo spot" }));
      fireEvent.keyDown(screen.getByRole("dialog", { name: "View" }), { key: "Escape" });
      const empty = screen.getByRole("heading", { name: "No templates found" }).parentElement as HTMLElement;
      fireEvent.click(within(empty).getByRole("button", { name: "Clear filters" }));

      expect(screen.getByRole("article", { name: "ATS Modern" })).toBeInTheDocument();
    });

    it("keeps the filters when the address changes from outside", () => {
      mockLists["modern||1|photo"] = { templates: [ATS], total: 1 };
      const { rerender } = render(page());
      openView();
      fireEvent.click(view().getByRole("switch", { name: "Has a photo spot" }));
      fireEvent.keyDown(screen.getByRole("dialog", { name: "View" }), { key: "Escape" });
      mockSearch = "group=modern";
      rerender(page());

      expect(screen.getByRole("button", { name: "View, 1 filter on" })).toBeInTheDocument();
      expect(mockCalls.at(-1)).toEqual(expect.objectContaining({ group: "modern", photo: true }));
    });

    it("groups by None as one grid, Your templates first, and the preview walks both", () => {
      useTemplateGalleryStore.setState({ groupBy: "none" });
      renderGallery();

      expect(screen.queryByRole("region")).not.toBeInTheDocument();
      expect(screen.getAllByRole("article").map((article) => article.getAttribute("aria-label"))).toEqual([
        "Classic (mine)",
        "Classic",
        "ATS Modern",
      ]);
      // no way back needed: this is the base view
      expect(screen.queryByRole("button", { name: /^All styles$/ })).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
      expect(screen.getByRole("status")).toHaveTextContent("8 templates");

      fireEvent.click(within(card("Classic")).getByRole("link", { name: "Classic" }));
      // one list: the user template, then Curri's
      expect(within(screen.getByRole("dialog")).getByText("2 of 8")).toBeInTheDocument();
    });

    it("does not put Your templates first in a grid that is filtered", () => {
      useTemplateGalleryStore.setState({ groupBy: "none" });
      mockLists["||1|photo"] = { templates: [ATS], total: 1 };
      renderGallery();

      openView();
      fireEvent.click(view().getByRole("switch", { name: "Has a photo spot" }));
      fireEvent.keyDown(screen.getByRole("dialog", { name: "View" }), { key: "Escape" });

      expect(screen.getAllByRole("article").map((article) => article.getAttribute("aria-label"))).toEqual(["ATS Modern"]);
      expect(mockCalls.at(-1)).toEqual(expect.objectContaining({ group: undefined, photo: true }));
    });

    it("keeps a collapsed group collapsed after a reload", () => {
      const { unmount } = renderGallery();
      const region = () => screen.getByRole("region", { name: "Modern" });
      fireEvent.click(within(region()).getByRole("button", { name: /^Modern/ }));
      expect(within(region()).getByRole("button", { name: /^Modern/ })).toHaveAttribute("aria-expanded", "false");
      expect(useTemplateGalleryStore.getState().collapsedGroups).toEqual(["modern"]);
      unmount();

      renderGallery();
      expect(within(region()).getByRole("button", { name: /^Modern/ })).toHaveAttribute("aria-expanded", "false");
      expect(within(screen.getByRole("region", { name: "All templates" })).getByRole("button", { name: /^All templates/ })).toHaveAttribute(
        "aria-expanded",
        "true"
      );
    });
  });

  it("offers a retry when the templates fail to load", () => {
    mockListsError = true;
    renderGallery();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(mockRevalidate).toHaveBeenCalled();
  });
});

describe("CVTemplatesView style and photo rows", () => {
  const regionNames = () => screen.getAllByRole("region").map((region) => region.getAttribute("aria-label"));
  const row = (group: string, label: string, total: number, templates: TemplateListItem[]) => ({ group, label, total, templates });

  class MockObserver {
    static instances: MockObserver[] = [];
    observe = jest.fn();
    disconnect = jest.fn();
    constructor(
      private callback: IntersectionObserverCallback,
      public options?: IntersectionObserverInit
    ) {
      MockObserver.instances.push(this);
    }
    /** The sentinel comes within the margin. */
    intersect() {
      act(() => this.callback([{ isIntersecting: true } as IntersectionObserverEntry], this as unknown as IntersectionObserver));
    }
  }
  const liveObservers = () => MockObserver.instances.filter((observer) => observer.observe.mock.calls.length > 0 && observer.disconnect.mock.calls.length === 0);

  beforeEach(() => {
    MockObserver.instances = [];
    (window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = MockObserver;
  });
  afterEach(() => {
    delete (window as unknown as { IntersectionObserver?: unknown }).IntersectionObserver;
  });

  it("shows the style rows between Your templates and All templates, with their counts, and a template in two rows in both", () => {
    mockBatches["style|0"] = {
      rows: [row("modern", "Modern", 5, [ATS, CLASSIC]), row("classic", "Classic", 4, [CLASSIC])],
      nextOffset: null,
    };
    renderGallery();

    expect(regionNames()).toEqual(["Your templates", "Modern", "Classic", "All templates"]);
    expect(within(screen.getByRole("region", { name: "Modern" })).getByRole("heading", { level: 2, name: /^Modern/ })).toHaveTextContent("5");
    expect(within(screen.getByRole("region", { name: "Classic" })).getByRole("heading", { level: 2, name: /^Classic/ })).toHaveTextContent("4");
    expect(within(screen.getByRole("region", { name: "Modern" })).getAllByRole("article").map((article) => article.getAttribute("aria-label"))).toEqual([
      "ATS Modern",
      "Classic",
    ]);
    expect(within(screen.getByRole("region", { name: "Classic" })).getByRole("article", { name: "Classic" })).toBeInTheDocument();
    expect(mockRowCalls[0]).toEqual(expect.objectContaining({ by: "style", offset: 0, rows: 6, cards: 6, sort: "newest" }));
  });

  it("opens the grid of a style from See all, with its name, All styles and the way back to the rows", () => {
    mockBatches["style|0"] = { rows: [row("modern", "Modern", 5, [ATS])], nextOffset: null };
    renderGallery();

    fireEvent.click(within(screen.getByRole("region", { name: "Modern" })).getByRole("button", { name: "See all 5" }));
    expect(mockPush).toHaveBeenLastCalledWith("/dashboard/cv-templates?group=modern", { scroll: false });
    expect(mockCalls.at(-1)).toEqual(expect.objectContaining({ group: "modern", limit: 24 }));
    expect(screen.getByRole("heading", { name: /^Modern/ })).toHaveTextContent("5");
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Yours" })).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(screen.getByRole("button", { name: "All styles" }));
    expect(mockPush).toHaveBeenLastCalledWith("/dashboard/cv-templates", { scroll: false });
    expect(regionNames()).toEqual(["Your templates", "Modern", "All templates"]);
  });

  it("previews a style row's cards as the list of that style", () => {
    mockBatches["style|0"] = { rows: [row("modern", "Modern", 5, [ATS])], nextOffset: null };
    renderGallery();

    fireEvent.click(within(screen.getByRole("region", { name: "Modern" })).getByRole("link", { name: "ATS Modern" }));
    expect(mockCalls.at(-1)).toEqual(expect.objectContaining({ group: "modern", page: 1, limit: 24 }));
    expect(within(screen.getByRole("dialog", { name: /ATS Modern/ })).getByText("1 of 5")).toBeInTheDocument();
  });

  it("opens a style from the address, and an unknown group as All", () => {
    mockSearch = "group=modern";
    const { unmount } = renderGallery();
    expect(screen.getByRole("heading", { name: /^Modern/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All styles" })).toBeInTheDocument();
    expect(mockCalls.at(-1)).toEqual(expect.objectContaining({ group: "modern" }));
    unmount();

    mockSearch = "group=ats";
    renderGallery();
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    expect(regionNames()).toContain("Your templates");
  });

  it("shows the Photo view's two rows, without an All templates row", () => {
    useTemplateGalleryStore.setState({ groupBy: "photo" });
    mockBatches["photo|0"] = {
      rows: [row("with-photo", "With photo", 4, [ATS]), row("without-photo", "Without photo", 9, [CLASSIC])],
      nextOffset: null,
    };
    renderGallery();

    expect(regionNames()).toEqual(["Your templates", "With photo", "Without photo"]);
    expect(mockRowCalls.every((call) => call.by === "photo")).toBe(true);
    expect(screen.getByRole("status")).toHaveTextContent("8 templates");

    fireEvent.click(within(screen.getByRole("region", { name: "Without photo" })).getByRole("button", { name: "See all 9" }));
    expect(mockCalls.at(-1)).toEqual(expect.objectContaining({ group: "without-photo" }));
    expect(screen.getByRole("heading", { name: /^Without photo/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "All templates" }));
    expect(regionNames()).toEqual(["Your templates", "With photo", "Without photo"]);
  });

  it("asks for no rows when grouped by None", () => {
    useTemplateGalleryStore.setState({ groupBy: "none" });
    renderGallery();

    expect(mockRowCalls).toEqual([]);
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("asks for the next batch only once the sentinel intersects, and keeps it", () => {
    mockBatches["style|0"] = { rows: [row("modern", "Modern", 5, [ATS])], nextOffset: 6 };
    mockBatches["style|6"] = { rows: [row("bold", "Bold", 2, [CLASSIC])], nextOffset: null };
    renderGallery();

    expect(mockRowCalls.some((call) => call.offset === 6)).toBe(false);
    expect(regionNames()).toEqual(["Your templates", "Modern", "All templates"]);
    const [observer] = liveObservers();
    expect(observer.options).toEqual(expect.objectContaining({ rootMargin: "800px 0px" }));

    observer.intersect();
    expect(mockRowCalls.at(-1)).toEqual(expect.objectContaining({ by: "style", offset: 6, rows: 6, cards: 6 }));
    // the batch comes before All templates, which stays last
    expect(regionNames()).toEqual(["Your templates", "Modern", "Bold", "All templates"]);
    expect(liveObservers()).toHaveLength(0);
  });

  it("watches the scrolling ancestor of the gallery, not the viewport", () => {
    mockBatches["style|0"] = { rows: [row("modern", "Modern", 5, [ATS])], nextOffset: 6 };
    const scrollHeight = jest.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(2000);
    const clientHeight = jest.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(500);
    try {
      render(
        <ThemeProvider theme={createAppTheme()}>
          <div data-testid="scroller" style={{ overflowY: "auto" }}>
            <CVTemplatesView />
          </div>
        </ThemeProvider>
      );
      expect(liveObservers()[0].options?.root).toBe(screen.getByTestId("scroller"));
    } finally {
      scrollHeight.mockRestore();
      clientHeight.mockRestore();
    }
  });

  it("shows skeletons while the first batch loads", () => {
    mockBatches["style|0"] = { rows: [row("modern", "Modern", 5, [ATS])], nextOffset: null };
    mockLoadingBatches.add("style|0");
    const { container } = renderGallery();

    expect(screen.queryByRole("region", { name: "Modern" })).not.toBeInTheDocument();
    expect(container.querySelectorAll(".MuiSkeleton-root").length).toBeGreaterThan(0);
  });

  it("keeps the rows on screen while a later batch loads", () => {
    mockBatches["style|0"] = { rows: [row("modern", "Modern", 5, [ATS])], nextOffset: 6 };
    mockLoadingBatches.add("style|6");
    const { container } = renderGallery();
    liveObservers()[0].intersect();

    expect(screen.getByRole("region", { name: "Modern" })).toBeVisible();
    expect(screen.getByRole("region", { name: "All templates" })).toBeVisible();
    expect(container.querySelectorAll(".MuiSkeleton-root").length).toBeGreaterThan(0);
  });
});
