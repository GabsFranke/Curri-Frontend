import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { useUser } from "@auth0/nextjs-auth0";
import { createAppTheme } from "@/styles/theme";
import CVTemplatesView from "../CVTemplatesView";
import { useChatContextStore } from "@/store/chatContextStore";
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
const mockCalls: { group?: string; q?: string; page?: number; limit?: number }[] = [];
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
  useTemplates: (options: { group?: string; q?: string; page?: number; limit?: number }, enabled = true) => {
    if (!enabled) return { templates: [], total: 0, isLoading: false, error: undefined, mutate: mockMutate };
    mockCalls.push(options);
    const page = mockLists[`${options.group ?? ""}|${options.q ?? ""}|${options.page ?? 1}`] ?? { templates: [], total: 0 };
    return {
      templates: mockListsError ? [] : page.templates,
      total: mockListsError ? 0 : page.total,
      isLoading: false,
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
  mockSearch = "";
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

  it("says it is loading until the user is known", () => {
    (useUser as jest.Mock).mockReturnValue({ user: undefined, isLoading: true });
    renderGallery();

    expect(screen.getByRole("status")).toHaveTextContent("Loading templates");
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("opens a group as a grid from See all and from its chip, and writes the group to the address", () => {
    renderGallery();

    fireEvent.click(within(screen.getByRole("region", { name: "All templates" })).getByRole("button", { name: "See all 7" }));
    expect(mockCalls.at(-1)).toEqual({ group: "everything", q: "", limit: 24 });

    fireEvent.click(screen.getByRole("button", { name: "ATS-friendly" }));
    expect(screen.getByRole("article", { name: "ATS Modern" })).toBeInTheDocument();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(mockReplace).toHaveBeenLastCalledWith("/dashboard/cv-templates?group=ats", { scroll: false });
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
      expect(mockCalls.at(-1)).toEqual({ group: undefined, q: "serif", limit: 24 });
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

  it("offers a retry when the templates fail to load", () => {
    mockListsError = true;
    renderGallery();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(mockRevalidate).toHaveBeenCalled();
  });
});
