/**
 * The Design tab's template picker: a search, "Your most used" (with how many CVs use each) and
 * "More templates" in a bordered scroll box of compact tiles, arrow keys across both sections.
 */
import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import DesignTab from "../DesignTab";
import type { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import type { StyleVariables } from "@/types/style.types";
import { pickerState, resetPickerState } from "@/components/dashboard/templates/gallery/pickerHooks.harness";

const mockFetched: { template: unknown } = { template: null };

jest.mock("@/hooks/useTemplates", () => ({ ...jest.requireActual("@/components/dashboard/templates/gallery/pickerHooks.harness").pickerHooksMock() }));
jest.mock("@/hooks/useTemplateData", () => ({
  templateKey: (id: string) => `/api/v1/templates/${id}`,
  useTemplateData: () => mockFetched,
}));
jest.mock("@/lib/swrFetchers", () => ({
  swrFetcher: async (url: string) => ({ id: url.split("/").at(-1), name: "Fetched", style_variables: {} }),
}));
jest.mock("@/hooks/useApiClient", () => ({ useApiClient: () => ({ duplicateTemplate: jest.fn(), updateTemplate: jest.fn() }) }));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));
jest.mock("@/components/dashboard/templates/TemplateThumbnail", () => ({ __esModule: true, default: () => null }));

const STYLES = { colors: {}, layout: {}, typography: {} } as unknown as StyleVariables;
const t = (id: string, name: string, extra: object = {}) => ({ id, name, ...extra });

class FakeIntersectionObserver {
  static made: Array<{ options?: IntersectionObserverInit; callback: IntersectionObserverCallback; disconnected: boolean }> = [];
  record: (typeof FakeIntersectionObserver.made)[number];
  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    this.record = { callback, options, disconnected: false };
    FakeIntersectionObserver.made.push(this.record);
  }
  observe() {}
  unobserve() {}
  disconnect() {
    this.record.disconnected = true;
  }
}

const theme = createAppTheme();
const renderCv = (templateId = "m-1") => {
  const onChange = jest.fn();
  render(
    <ThemeProvider theme={theme}>
      <DesignTab
        cv={{ id: "cv-1", template_id: templateId, template: { id: templateId, name: "x", style_variables: STYLES }, style_overrides: {} } as unknown as CvWithTemplate}
        onChange={onChange}
        onSave={jest.fn().mockResolvedValue(undefined)}
      />
    </ThemeProvider>
  );
  return { onChange };
};
const picker = () => screen.getByRole("radiogroup", { name: "Template" });
const tileNames = () => within(picker()).getAllByRole("radio").map((radio) => radio.getAttribute("aria-label") ?? radio.textContent);

beforeEach(() => {
  resetPickerState();
  mockFetched.template = null;
  FakeIntersectionObserver.made = [];
  (global as unknown as { IntersectionObserver: unknown }).IntersectionObserver = FakeIntersectionObserver;
  pickerState.mostUsed = [t("m-1", "Modern", { cv_count: 3 }), t("m-2", "Classic", { cv_count: 1 })];
  pickerState.pages = [t("a", "Alpha"), t("m-2", "Classic"), t("b", "Beta"), t("m-1", "Modern")];
});
afterEach(() => {
  delete (global as unknown as { IntersectionObserver?: unknown }).IntersectionObserver;
});

describe("DesignTab template picker", () => {
  it("shows a search, Your most used with its CV counts, then More templates, and Browse all under the box", () => {
    renderCv();

    expect(screen.getByRole("searchbox", { name: "Search templates" })).toBeInTheDocument();
    expect(within(picker()).getAllByRole("heading").map((heading) => heading.textContent)).toEqual(["Your most used", "More templates"]);
    expect(tileNames()).toEqual(["Modern, 3 CVs", "Classic, 1 CV", "Alpha", "Beta"]);
    // The caption is on the tile, under the name.
    expect(within(within(picker()).getByRole("radio", { name: "Modern, 3 CVs" })).getByText("3 CVs")).toBeInTheDocument();
    expect(within(picker()).getByRole("radio", { name: "Modern, 3 CVs" })).toHaveAttribute("aria-checked", "true");

    const browse = screen.getByRole("button", { name: "Browse all templates" });
    expect(browse).toHaveClass("MuiButton-text");
    expect(picker().compareDocumentPosition(browse) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows the CV's own template first when it is on no loaded page", () => {
    mockFetched.template = t("z", "Zeta");
    renderCv("z");

    expect(tileNames()).toEqual(["Zeta", "Modern, 3 CVs", "Classic, 1 CV", "Alpha", "Beta"]);
    expect(within(picker()).getByRole("radio", { name: "Zeta" })).toHaveAttribute("aria-checked", "true");
  });

  it("has no headings and no counts when the user has no most used templates", () => {
    pickerState.mostUsed = [];
    renderCv("a");

    expect(within(picker()).queryByRole("heading")).not.toBeInTheDocument();
    expect(tileNames()).toEqual(["Alpha", "Classic", "Beta", "Modern"]);
  });

  it("switches the CV's template with the arrow keys across the section boundary", async () => {
    pickerState.pages = [t("a", "Alpha"), t("b", "Beta")];
    const { onChange } = renderCv("m-2");
    const radio = (name: string) => within(picker()).getByRole("radio", { name });

    // Classic is the last of Your most used: the next is the first of More templates.
    fireEvent.keyDown(radio("Classic, 1 CV"), { key: "ArrowRight" });
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ template_id: "a" })));
    expect(radio("Alpha")).toHaveFocus();

    // Back across it: the focus follows, onto the template the CV already has.
    fireEvent.keyDown(radio("Alpha"), { key: "ArrowLeft" });
    expect(radio("Classic, 1 CV")).toHaveFocus();
  });

  it("is a scroll box that loads the next page when its end comes near", () => {
    pickerState.hasMore = true;
    renderCv();

    const observer = FakeIntersectionObserver.made.filter((made) => !made.disconnected).at(-1);
    expect(observer?.options?.root).toBe(picker());
    act(() => observer?.callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
    expect(pickerState.loadMore).toHaveBeenCalledTimes(1);
  });

  it("finds any template by search and shows only the matches", () => {
    jest.useFakeTimers();
    try {
      pickerState.searches = { alp: [t("a", "Alpha")] };
      renderCv();

      fireEvent.change(screen.getByRole("searchbox", { name: "Search templates" }), { target: { value: "alp" } });
      act(() => {
        jest.advanceTimersByTime(300);
      });

      expect(pickerState.pageCalls.at(-1)).toEqual({ q: "alp", limit: 24 });
      expect(tileNames()).toEqual(["Alpha"]);
      expect(within(picker()).queryByRole("heading")).not.toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });
});
