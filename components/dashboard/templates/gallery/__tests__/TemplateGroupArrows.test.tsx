import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { useUser } from "@auth0/nextjs-auth0";
import { createAppTheme } from "@/styles/theme";
import { useTemplateGalleryStore } from "@/store/templateGalleryStore";
import type { TemplateListItem } from "@/types/style.types";
import { useTemplateGallery } from "../TemplateGallery";

const item = (n: number): TemplateListItem => ({
  id: `tpl-${n}`,
  name: `Template ${n}`,
  description: `About ${n}`,
  styleIds: [],
  styles: [],
  has_photo_spot: false,
  is_public: true,
  auth0_user_id: "auth0|me",
  preview_image_url: null,
  thumbnailUrl: `https://img.test/${n}.webp`,
  previewPageUrls: [`https://img.test/${n}-1.webp`],
  check: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
});

/** How many templates the user has of their own: the one row these tests look at. */
let mockTotal: number;
/** The pages of 24 the row's list has loaded; another page is loading. */
let mockLoadedPages: number[];
/** The pages of 24 that failed. */
let mockFailedPages: number[];
const mockCalls: { group?: string; page?: number; limit?: number; enabled: boolean }[] = [];

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }) }));
jest.mock("@/hooks/useTemplates", () => ({
  useTemplates: (options: { group?: string; page?: number; limit?: number }, enabled = true) => {
    mockCalls.push({ group: options.group, page: options.page, limit: options.limit, enabled });
    const none = { templates: [], total: 0, isLoading: false, error: undefined, mutate: jest.fn() };
    if (!enabled || options.group !== "yours") return none;
    const page = options.page ?? 1;
    const limit = options.limit ?? 100;
    if (limit === 24 && mockFailedPages.includes(page)) return { ...none, total: mockTotal, error: new Error("failed") };
    if (limit === 24 && !mockLoadedPages.includes(page)) return { ...none, total: mockTotal, isLoading: true };
    const all = Array.from({ length: mockTotal }, (_, n) => item(n));
    return { ...none, templates: all.slice((page - 1) * limit, page * limit), total: mockTotal };
  },
  useTemplateRows: () => ({ rows: [], totalRows: 0, nextOffset: null, isLoading: false, error: undefined, mutate: jest.fn() }),
  useTemplateStylesInUse: () => ({ styles: [], isLoading: false }),
  revalidateTemplateLists: jest.fn(),
}));
jest.mock("@/hooks/useTemplateActions", () => ({ useTemplateActions: () => ({ duplicateTemplate: jest.fn(), deleteTemplate: jest.fn() }) }));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));

/** jsdom has no layout: the row is this wide, its cards are 302px apart (270px and a 16px gap, as the row measures four columns) and it has scrolled as far as `mockScroll` says. */
const ROW_WIDTH = 1144;
const CARD_STEP = 302;
const mockScroll = { left: 0, width: 0 };
const scrollTo = jest.fn();

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, "clientWidth", { configurable: true, get: () => ROW_WIDTH });
  Object.defineProperty(HTMLElement.prototype, "scrollWidth", { configurable: true, get: () => mockScroll.width });
  Object.defineProperty(HTMLElement.prototype, "scrollLeft", { configurable: true, get: () => mockScroll.left, set: () => undefined });
  HTMLElement.prototype.scrollTo = scrollTo;
});

/** Pretends the row holds `cards` cards and is scrolled to `left`, then lets its scroll handler run. */
function scrollRowTo(cards: number, left: number) {
  mockScroll.width = cards * CARD_STEP + 16;
  mockScroll.left = left;
  fireEvent.scroll(document.getElementById(rowId())!);
}

const rowId = () => screen.getByRole("button", { name: /^Your templates/ }).getAttribute("aria-controls")!;

function Harness() {
  const gallery = useTemplateGallery();
  return <>{gallery.content}</>;
}

function renderGallery() {
  return render(
    <ThemeProvider theme={createAppTheme()}>
      <Harness />
    </ThemeProvider>
  );
}

const yoursPages = () => mockCalls.filter((call) => call.group === "yours" && call.limit === 24 && call.enabled);
const nextButton = () => screen.getByRole("button", { name: "Next: Your templates" });
const previousButton = () => screen.getByRole("button", { name: "Previous: Your templates" });

beforeEach(() => {
  mockTotal = 30;
  mockLoadedPages = [];
  mockFailedPages = [];
  mockCalls.length = 0;
  mockScroll.left = 0;
  mockScroll.width = 6 * CARD_STEP + 16;
  scrollTo.mockClear();
  useTemplateGalleryStore.setState({ collapsedGroups: [] });
  (useUser as jest.Mock).mockReturnValue({ user: { sub: "auth0|me" }, isLoading: false });
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  }));
});

describe("template row arrows", () => {
  it("shows no arrows when every card fits", () => {
    mockTotal = 3;
    renderGallery();

    expect(screen.getByRole("button", { name: /^Your templates/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^(Previous|Next): / })).not.toBeInTheDocument();
  });

  it("shows arrows when there are more cards than columns, Previous disabled at the start", () => {
    renderGallery();

    expect(previousButton()).toBeDisabled();
    expect(nextButton()).toBeEnabled();
    expect(nextButton()).toHaveAttribute("aria-controls", rowId());
  });

  it("shows no arrows in a collapsed row", () => {
    useTemplateGalleryStore.setState({ collapsedGroups: ["yours"] });
    renderGallery();

    expect(screen.queryByRole("button", { name: /^(Previous|Next): / })).not.toBeInTheDocument();
  });

  it("slides by one set of cards, smoothly, to the sets' fixed places", () => {
    const set = ROW_WIDTH + 16;
    mockScroll.width = 30 * CARD_STEP + 16;
    renderGallery();
    fireEvent.click(nextButton());
    expect(scrollTo).toHaveBeenLastCalledWith({ left: set, behavior: "smooth" });

    scrollRowTo(30, set);
    fireEvent.click(previousButton());
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: "smooth" });

    // A swipe left the row two cards in: Next goes to the second set, not two cards past it.
    scrollRowTo(30, 2 * CARD_STEP);
    expect(previousButton()).toBeEnabled();
    fireEvent.click(nextButton());
    expect(scrollTo).toHaveBeenLastCalledWith({ left: set, behavior: "smooth" });
    fireEvent.click(previousButton());
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: "smooth" });
  });

  it("holds a Next pressed before its cards came, then goes to the next set", () => {
    const { rerender } = renderGallery();
    // Six cards: the second set is not there yet.
    fireEvent.click(nextButton());
    expect(scrollTo).not.toHaveBeenCalled();

    mockLoadedPages = [1];
    mockScroll.width = 24 * CARD_STEP + 16;
    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <Harness />
      </ThemeProvider>
    );
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenLastCalledWith({ left: ROW_WIDTH + 16, behavior: "smooth" });
  });

  it("jumps with reduced motion", () => {
    (window.matchMedia as jest.Mock).mockImplementation((query: string) => ({
      matches: true,
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));
    mockScroll.width = 30 * CARD_STEP + 16;
    renderGallery();
    fireEvent.click(nextButton());

    expect(scrollTo).toHaveBeenCalledWith({ left: ROW_WIDTH + 16, behavior: "instant" });
  });

  it("asks for the group's pages on the first Next, not on load", () => {
    renderGallery();
    expect(yoursPages()).toHaveLength(0);

    fireEvent.click(nextButton());

    expect(yoursPages()).toContainEqual({ group: "yours", page: 1, limit: 24, enabled: true });
    expect(yoursPages().some((call) => call.page === 2)).toBe(false);
  });

  it("keeps the first cards in place and does not duplicate them when page 1 arrives", () => {
    const { container, rerender } = renderGallery();
    expect(container.querySelectorAll("article")).toHaveLength(6);

    fireEvent.click(nextButton());
    // Page 1 is on its way: the six stay, a set of skeletons follows.
    expect(screen.getAllByText("Template 0")).toHaveLength(1);
    expect(container.querySelectorAll("article")).toHaveLength(6);
    expect(container.querySelectorAll(".MuiSkeleton-root").length).toBeGreaterThan(0);

    mockLoadedPages = [1];
    mockScroll.width = 24 * CARD_STEP + 16;
    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <Harness />
      </ThemeProvider>
    );

    expect(container.querySelectorAll("article")).toHaveLength(24);
    expect(container.querySelectorAll(".MuiSkeleton-root")).toHaveLength(0);
    for (const n of [0, 5, 6, 23]) expect(screen.getAllByText(`Template ${n}`)).toHaveLength(1);
  });

  it("loads the next page near the end of the loaded cards and gives later cards their place in the whole list", () => {
    mockLoadedPages = [1, 2];
    // Page 1's 24 cards are in the row once it is loaded.
    mockScroll.width = 24 * CARD_STEP + 16;
    renderGallery();
    fireEvent.click(nextButton());
    expect(yoursPages().some((call) => call.page === 2)).toBe(false);

    // Far from the end of 24 cards: nothing more is asked for.
    scrollRowTo(24, 4 * CARD_STEP);
    expect(yoursPages().some((call) => call.page === 2)).toBe(false);

    // Within one set of it: page 2.
    scrollRowTo(24, 18 * CARD_STEP);
    expect(yoursPages()).toContainEqual({ group: "yours", page: 2, limit: 24, enabled: true });
    expect(yoursPages().some((call) => call.page === 3)).toBe(false);

    // A card from page 2 opens the preview at its place in the whole list.
    fireEvent.click(screen.getByText("Template 25"));
    expect(screen.getByText("26 of 30")).toBeInTheDocument();
  });

  it("disables Next on the last set once everything is loaded", () => {
    mockLoadedPages = [1, 2];
    mockScroll.width = 24 * CARD_STEP + 16;
    renderGallery();
    fireEvent.click(nextButton());
    scrollRowTo(24, 18 * CARD_STEP);
    expect(nextButton()).toBeEnabled();

    scrollRowTo(30, 30 * CARD_STEP + 16 - ROW_WIDTH);
    expect(nextButton()).toBeDisabled();
    expect(previousButton()).toBeEnabled();
  });

  it("shows a Retry at the end of the row when a page fails, and keeps the first cards", () => {
    mockFailedPages = [1];
    const { container } = renderGallery();
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();

    fireEvent.click(nextButton());

    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(container.querySelectorAll("article")).toHaveLength(6);
  });
});
