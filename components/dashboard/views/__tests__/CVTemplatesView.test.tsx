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
  groups: [],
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
const ATS = item("tpl-ats", "ATS Modern", { groups: ["ats"], styles: [{ id: "ats", name: "ATS" }], has_photo_spot: true });
const CLASSIC = item("tpl-classic", "Classic");

type Page = { templates: TemplateListItem[]; total: number };
/** What `useTemplates` returns, by the list it is asked for: `group|q|page`. */
let mockLists: Record<string, Page>;
let mockListsError = false;
let mockListsLoading = false;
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
  useTemplateGroups: () => ({
    groups: [
      { id: "ats", label: "ATS-friendly" },
      { id: "photo", label: "With photo" },
    ],
    isLoading: false,
  }),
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
  mockListsError = false;
  mockListsLoading = false;
  mockSearch = "";
  useTemplateGalleryStore.setState({ sort: "newest", groupBy: "groups", collapsedGroups: [] });
  localStorage.clear();
  mockLists = {
    "yours||1": { templates: [MINE], total: 1 },
    "everything||1": { templates: [CLASSIC, ATS], total: 7 },
    "ats||1": { templates: [ATS], total: 1 },
    "photo||1": { templates: [], total: 0 },
    "|serif|1": { templates: [CLASSIC], total: 1 },
    "|nothing|1": { templates: [], total: 0 },
  };
  (useUser as jest.Mock).mockReturnValue({ user: { sub: USER_ID }, isLoading: false });
  mockDuplicate.mockResolvedValue(MINE);
  mockDelete.mockResolvedValue(undefined);
  useChatContextStore.getState().reset();
});

describe("CVTemplatesView", () => {
  it("goes back to the rows when the address loses its group (the nav's Templates link on ?group=ats)", () => {
    mockSearch = "group=ats";
    const view = () => (
      <ThemeProvider theme={createAppTheme()}>
        <CVTemplatesView />
      </ThemeProvider>
    );
    const { rerender } = render(view());
    expect(screen.getByRole("button", { name: "ATS-friendly" })).toHaveAttribute("aria-pressed", "true");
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

  it("shows a row per group, leaving out the groups with nothing in them, and counts the user's and Curri's templates", () => {
    renderGallery();

    expect(screen.getByRole("heading", { name: "Templates" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("8 templates");
    for (const label of ["Your templates", "ATS-friendly", "All templates"]) {
      expect(screen.getByRole("region", { name: label })).toBeInTheDocument();
    }
    expect(screen.queryByRole("region", { name: "With photo" })).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Your templates" })).getByRole("article", { name: "Classic (mine)" })
    ).toBeInTheDocument();
    expect(within(card("Classic")).getByText("Classic description")).toBeInTheDocument();
  });

  it("tags a card Photo first, then its styles, and has no owner chip", () => {
    renderGallery();

    const chips = within(within(screen.getByRole("region", { name: "ATS-friendly" })).getByRole("article", { name: "ATS Modern" }));
    expect(chips.getByText("Photo")).toBeInTheDocument();
    expect(chips.getByText("ATS")).toBeInTheDocument();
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

  it("shows only the cards that fit a row, with See all for the others", () => {
    const real = window.getComputedStyle;
    const spy = jest.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
      const style = real(element, pseudo);
      Object.defineProperty(style, "gridTemplateColumns", { value: "270px", configurable: true });
      return style;
    });
    mockLists["ats||1"] = { templates: [ATS, CLASSIC], total: 2 };
    renderGallery();
    spy.mockRestore();

    const row = screen.getByRole("region", { name: "ATS-friendly" });
    expect(within(row).getAllByRole("article")).toHaveLength(1);
    expect(within(row).getByRole("button", { name: "See all 2" })).toBeInTheDocument();
  });

  it("says it is loading until the user is known", () => {
    (useUser as jest.Mock).mockReturnValue({ user: undefined, isLoading: true });
    renderGallery();

    expect(screen.getByText("Loading templates")).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("opens a group as a grid from See all and from its chip, and writes the group to the address", () => {
    renderGallery();

    fireEvent.click(within(screen.getByRole("region", { name: "All templates" })).getByRole("button", { name: "See all 7" }));
    expect(mockCalls.at(-1)).toEqual(expect.objectContaining({ group: "everything", limit: 24, sort: "newest" }));
    expect(mockPush).toHaveBeenLastCalledWith("/dashboard/cv-templates?group=everything", { scroll: false });

    fireEvent.click(screen.getByRole("button", { name: "ATS-friendly" }));
    expect(screen.getByRole("article", { name: "ATS Modern" })).toBeInTheDocument();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    // A new group is a history entry, so the browser Back and Forward walk through the groups.
    expect(mockPush).toHaveBeenLastCalledWith("/dashboard/cv-templates?group=ats", { scroll: false });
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

      fireEvent.click(screen.getByRole("button", { name: "All groups" }));
      expect(mockPush).toHaveBeenLastCalledWith("/dashboard/cv-templates", { scroll: false });
      expect(screen.getByRole("region", { name: "ATS-friendly" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "All groups" })).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "ATS-friendly" }));
      expect(screen.getByRole("heading", { name: /ATS-friendly/ })).toBeInTheDocument();
      // The All chip always returns to the rows
      fireEvent.click(screen.getByRole("button", { name: "All" }));
      expect(screen.getByRole("region", { name: "Your templates" })).toBeInTheDocument();
    });

    it("follows the address on the browser Back and Forward, without writing it back", () => {
      const { rerender } = render(page());
      fireEvent.click(screen.getByRole("button", { name: "ATS-friendly" }));
      // the address follows the gallery
      mockSearch = "group=ats";
      rerender(page());
      expect(screen.getByRole("heading", { name: /ATS-friendly/ })).toBeInTheDocument();

      // Back: the address loses the group
      mockSearch = "";
      rerender(page());
      expect(screen.getByRole("region", { name: "All templates" })).toBeInTheDocument();

      // Forward: the group is back
      mockSearch = "group=ats";
      rerender(page());
      expect(screen.getByRole("heading", { name: /ATS-friendly/ })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "ATS-friendly" })).toHaveAttribute("aria-pressed", "true");
      // one write, for the chip: Back and Forward add nothing to the history
      expect(mockPush).toHaveBeenCalledTimes(1);
    });

    it("closes the preview when the address changes from outside", async () => {
      const { rerender } = render(page());
      fireEvent.click(within(screen.getByRole("region", { name: "ATS-friendly" })).getByRole("link", { name: "ATS Modern" }));
      expect(screen.getByRole("heading", { name: "ATS Modern" })).toBeInTheDocument();

      mockSearch = "group=photo";
      rerender(page());
      await waitFor(() => expect(screen.queryByRole("heading", { name: "ATS Modern" })).not.toBeInTheDocument());
    });

    it("keeps the count on the header while the next view loads", () => {
      const { rerender } = render(page());
      expect(screen.getByRole("status")).toHaveTextContent("8 templates");

      mockListsLoading = true;
      mockSearch = "group=photo";
      rerender(page());
      expect(screen.getAllByRole("status")[0]).toHaveTextContent("8 templates");
    });

    it("sorts the rows, the grids and the preview list, and keeps the choice", () => {
      mockLists["everything||1|name_desc"] = { templates: [ATS, CLASSIC], total: 7 };
      mockLists["ats||1|name_desc"] = { templates: [ATS], total: 1 };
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
      mockLists["ats||1|photo"] = { templates: [ATS], total: 1 };
      mockLists["everything||1|photo"] = { templates: [ATS], total: 1 };
      renderGallery();

      openView();
      fireEvent.click(view().getByRole("switch", { name: "Has a photo spot" }));
      expect(screen.getByRole("button", { name: "View, 1 filter on", hidden: true })).toBeInTheDocument();
      fireEvent.keyDown(screen.getByRole("dialog", { name: "View" }), { key: "Escape" });
      // a row with no match is left out
      expect(screen.queryByRole("region", { name: "Your templates" })).not.toBeInTheDocument();
      expect(screen.getByRole("region", { name: "ATS-friendly" })).toBeInTheDocument();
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
      mockSearch = "group=ats";
      renderGallery();

      openView();
      fireEvent.click(view().getByRole("switch", { name: "Has a photo spot" }));
      fireEvent.keyDown(screen.getByRole("dialog", { name: "View" }), { key: "Escape" });
      const empty = screen.getByRole("heading", { name: "No templates found" }).parentElement as HTMLElement;
      fireEvent.click(within(empty).getByRole("button", { name: "Clear filters" }));

      expect(screen.getByRole("article", { name: "ATS Modern" })).toBeInTheDocument();
    });

    it("keeps the filters when the address changes from outside", () => {
      mockLists["ats||1|photo"] = { templates: [ATS], total: 1 };
      const { rerender } = render(page());
      openView();
      fireEvent.click(view().getByRole("switch", { name: "Has a photo spot" }));
      fireEvent.keyDown(screen.getByRole("dialog", { name: "View" }), { key: "Escape" });
      mockSearch = "group=ats";
      rerender(page());

      expect(screen.getByRole("button", { name: "View, 1 filter on" })).toBeInTheDocument();
      expect(mockCalls.at(-1)).toEqual(expect.objectContaining({ group: "ats", photo: true }));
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
      expect(screen.queryByRole("button", { name: "All groups" })).not.toBeInTheDocument();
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
      const region = () => screen.getByRole("region", { name: "ATS-friendly" });
      fireEvent.click(within(region()).getByRole("button", { name: /ATS-friendly/ }));
      expect(within(region()).getByRole("button", { name: /ATS-friendly/ })).toHaveAttribute("aria-expanded", "false");
      expect(useTemplateGalleryStore.getState().collapsedGroups).toEqual(["ats"]);
      unmount();

      renderGallery();
      expect(within(region()).getByRole("button", { name: /ATS-friendly/ })).toHaveAttribute("aria-expanded", "false");
      expect(within(screen.getByRole("region", { name: "All templates" })).getByRole("button", { name: /All templates/ })).toHaveAttribute(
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
