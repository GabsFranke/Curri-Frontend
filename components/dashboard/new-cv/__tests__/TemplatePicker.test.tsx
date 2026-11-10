/**
 * The New CV and New template picker: a search, "Your most used" and "More templates" in a
 * scroll box that loads pages as it scrolls, one radiogroup with arrow keys across both sections.
 */
import React, { useState } from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useTemplatePicker } from "@/components/dashboard/templates/gallery/useTemplatePicker";
import { pickerState, resetPickerState } from "@/components/dashboard/templates/gallery/pickerHooks.harness";
import TemplatePicker from "../TemplatePicker";

const mockFetched: { template: unknown; error: unknown } = { template: null, error: undefined };

jest.mock("@/hooks/useTemplates", () => ({ ...jest.requireActual("@/components/dashboard/templates/gallery/pickerHooks.harness").pickerHooksMock() }));
jest.mock("@/hooks/useTemplateData", () => ({ useTemplateData: () => mockFetched }));
jest.mock("@/components/dashboard/templates/TemplateThumbnail", () => ({ __esModule: true, default: () => null }));

const t = (id: string, name: string, extra: object = {}) => ({ id, name, thumbnailUrl: `/${id}.png`, ...extra });

/** What the browser's IntersectionObserver does for the sentinel: every observer made, to be triggered by hand. */
interface FakeObserver {
  callback: IntersectionObserverCallback;
  options?: IntersectionObserverInit;
  targets: Element[];
  disconnected: boolean;
}
let observers: FakeObserver[] = [];
class FakeIntersectionObserver {
  record: FakeObserver;
  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    this.record = { callback, options, targets: [], disconnected: false };
    observers.push(this.record);
  }
  observe(target: Element) {
    this.record.targets.push(target);
  }
  disconnect() {
    this.record.disconnected = true;
  }
  unobserve() {}
}
/** The sentinel enters the box's view. */
const intersect = () => {
  const live = observers.filter((observer) => !observer.disconnected).at(-1);
  if (!live) throw new Error("no live observer");
  act(() => live.callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver));
};

function Harness({ blankLabel, initial = "", onKey }: { blankLabel?: string; initial?: string; onKey?: () => void }) {
  const [value, setValue] = useState(initial);
  const picker = useTemplatePicker(value || null);
  return (
    <ThemeProvider theme={createAppTheme()}>
      <div onKeyDown={onKey}>
        <h2 id="label">Template</h2>
        <TemplatePicker picker={picker} value={value || picker.defaultId || ""} onChange={setValue} labelId="label" blankLabel={blankLabel} />
      </div>
    </ThemeProvider>
  );
}

const group = () => screen.getByRole("radiogroup", { name: "Template" });
const names = () => within(group()).getAllByRole("radio").map((radio) => radio.getAttribute("aria-label"));
const search = (text: string) => fireEvent.change(screen.getByRole("searchbox", { name: "Search templates" }), { target: { value: text } });

beforeEach(() => {
  jest.useFakeTimers();
  resetPickerState();
  observers = [];
  mockFetched.template = null;
  mockFetched.error = undefined;
  (global as unknown as { IntersectionObserver: unknown }).IntersectionObserver = FakeIntersectionObserver;
});
afterEach(() => {
  jest.useRealTimers();
  delete (global as unknown as { IntersectionObserver?: unknown }).IntersectionObserver;
});

describe("TemplatePicker sections", () => {
  beforeEach(() => {
    pickerState.mostUsed = [t("m-1", "Modern", { cv_count: 3 }), t("m-2", "Classic", { cv_count: 1 })];
    pickerState.pages = [t("a", "Alpha"), t("m-2", "Classic"), t("b", "Beta"), t("m-1", "Modern")];
  });

  it("shows Your most used with how many CVs use each, then More templates without the duplicates", () => {
    render(<Harness />);

    const headings = within(group()).getAllByRole("heading").map((heading) => heading.textContent);
    expect(headings).toEqual(["Your most used", "More templates"]);
    expect(names()).toEqual(["Modern", "Classic", "Alpha", "Beta"]);
    expect(within(group()).getByText("3 CVs")).toBeInTheDocument();
    expect(within(group()).getByText("1 CV")).toBeInTheDocument();
    // The headings are not radios, and the default is the first tile, the most used template.
    expect(within(group()).getByRole("radio", { name: "Modern" })).toHaveAttribute("aria-checked", "true");
    expect(within(group()).getByRole("radio", { name: "Modern" })).toHaveAttribute("tabindex", "0");
    expect(within(group()).getByRole("radio", { name: "Alpha" })).toHaveAttribute("tabindex", "-1");
  });

  it("puts the headings inside the scroll box as full-width grid items", () => {
    render(<Harness />);

    const heading = within(group()).getByRole("heading", { name: "More templates" });
    expect(heading.parentElement).toBe(group());
    expect(within(group()).queryAllByRole("radio").some((radio) => radio.contains(heading))).toBe(false);
  });

  it("moves the choice across the section boundary with the arrow keys, Home and End", () => {
    render(<Harness />);
    const radio = (name: string) => within(group()).getByRole("radio", { name });

    fireEvent.keyDown(radio("Modern"), { key: "ArrowRight" });
    expect(radio("Classic")).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(radio("Classic"), { key: "ArrowRight" });
    expect(radio("Alpha")).toHaveAttribute("aria-checked", "true");
    expect(radio("Alpha")).toHaveFocus();
    fireEvent.keyDown(radio("Alpha"), { key: "ArrowUp" });
    expect(radio("Classic")).toHaveFocus();
    fireEvent.keyDown(radio("Classic"), { key: "End" });
    expect(radio("Beta")).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(radio("Beta"), { key: "Home" });
    expect(radio("Modern")).toHaveAttribute("aria-checked", "true");
  });

  it("shows a chosen template that is on no loaded page first, before the sections", () => {
    mockFetched.template = t("z", "Zeta");
    render(<Harness initial="z" />);

    expect(names()).toEqual(["Zeta", "Modern", "Classic", "Alpha", "Beta"]);
    expect(within(group()).getByRole("radio", { name: "Zeta" })).toHaveAttribute("aria-checked", "true");
    expect(within(group()).getAllByRole("heading").map((heading) => heading.textContent)).toEqual(["Your most used", "More templates"]);

    // Choosing another tile does not reorder them under the pointer.
    fireEvent.click(within(group()).getByRole("radio", { name: "Beta" }));
    expect(names()).toEqual(["Zeta", "Modern", "Classic", "Alpha", "Beta"]);
  });

  it("puts the Blank card before everything, in the keyboard order", () => {
    render(<Harness blankLabel="Blank" initial="" />);

    expect(names()).toEqual(["Blank", "Modern", "Classic", "Alpha", "Beta"]);
    // Nothing is chosen yet but the default: Blank is not it.
    const radio = (name: string) => within(group()).getByRole("radio", { name });
    fireEvent.click(radio("Blank"));
    fireEvent.keyDown(radio("Blank"), { key: "ArrowLeft" });
    expect(radio("Beta")).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(radio("Beta"), { key: "ArrowRight" });
    expect(radio("Blank")).toHaveFocus();
  });
});

describe("TemplatePicker without most used templates", () => {
  it("shows just the list, with no headings, when the user has none", () => {
    pickerState.pages = [t("a", "Alpha"), t("b", "Beta")];
    render(<Harness />);

    expect(within(group()).queryByRole("heading")).not.toBeInTheDocument();
    expect(names()).toEqual(["Alpha", "Beta"]);
    expect(screen.queryByText(/\d CVs?$/)).not.toBeInTheDocument();
  });

  it("shows just the list when the most used request failed", () => {
    pickerState.mostUsedError = new Error("down");
    pickerState.pages = [t("a", "Alpha"), t("b", "Beta")];
    render(<Harness />);

    expect(within(group()).queryByRole("heading")).not.toBeInTheDocument();
    expect(names()).toEqual(["Alpha", "Beta"]);
  });
});

describe("TemplatePicker search", () => {
  beforeEach(() => {
    pickerState.mostUsed = [t("m-1", "Modern", { cv_count: 3 })];
    pickerState.pages = [t("a", "Alpha"), t("b", "Beta")];
    pickerState.searches = { serif: [t("s-1", "Serif One"), t("m-1", "Modern", { cv_count: 3 })] };
  });

  it("sends the text after 300 ms and shows only the templates found, with no headings or counts", () => {
    render(<Harness />);

    search("serif");
    expect(names()).toEqual(["Modern", "Alpha", "Beta"]);
    act(() => {
      jest.advanceTimersByTime(300);
    });

    expect(pickerState.pageCalls.at(-1)).toEqual({ q: "serif", limit: 24 });
    expect(names()).toEqual(["Serif One", "Modern"]);
    expect(within(group()).queryByRole("heading")).not.toBeInTheDocument();
    expect(screen.queryByText("3 CVs")).not.toBeInTheDocument();
    // The default does not follow the search: it stays the most used template, found here too.
    expect(within(group()).getByRole("radio", { name: "Modern" })).toHaveAttribute("aria-checked", "true");
    expect(within(group()).getByRole("radio", { name: "Serif One" })).toHaveAttribute("aria-checked", "false");
  });

  it("says so in the box when nothing matches", () => {
    render(<Harness />);

    search("zzz");
    act(() => {
      jest.advanceTimersByTime(300);
    });

    expect(within(group()).getByRole("status")).toHaveTextContent('No template matches "zzz".');
    expect(within(group()).queryAllByRole("radio")).toHaveLength(0);
  });

  it("clears on Escape and keeps the key from reaching the dialog around it", () => {
    const onKey = jest.fn();
    render(<Harness onKey={onKey} />);
    const field = screen.getByRole("searchbox", { name: "Search templates" });

    search("serif");
    fireEvent.keyDown(field, { key: "Escape" });
    expect(field).toHaveValue("");
    expect(onKey).not.toHaveBeenCalled();
    expect(within(group()).getAllByRole("heading")).toHaveLength(2);

    // With no text, Escape goes on to whatever is around.
    fireEvent.keyDown(field, { key: "Escape" });
    expect(onKey).toHaveBeenCalledTimes(1);
  });

  it("has the placeholder and name Search templates", () => {
    render(<Harness />);

    expect(screen.getByPlaceholderText("Search templates")).toBe(screen.getByRole("searchbox", { name: "Search templates" }));
  });
});

describe("TemplatePicker paging", () => {
  beforeEach(() => {
    pickerState.pages = [t("a", "Alpha"), t("b", "Beta")];
  });

  it("asks for the next page when the end of the list comes near, watching the scroll box itself", () => {
    pickerState.hasMore = true;
    render(<Harness />);

    const observer = observers.filter((candidate) => !candidate.disconnected).at(-1);
    expect(observer?.options?.root).toBe(group());
    expect(observer?.options?.rootMargin).toMatch(/^\d+px 0px$/);
    expect(pickerState.loadMore).not.toHaveBeenCalled();

    intersect();
    expect(pickerState.loadMore).toHaveBeenCalledTimes(1);
  });

  it("watches nothing once there are no more pages", () => {
    pickerState.hasMore = false;
    render(<Harness />);

    expect(observers.filter((observer) => !observer.disconnected)).toHaveLength(0);
  });

  it("shows skeleton tiles while a page loads, and stops watching meanwhile", () => {
    pickerState.hasMore = true;
    pickerState.loadingMore = true;
    const { container } = render(<Harness />);

    expect(container.querySelectorAll(".MuiSkeleton-root").length).toBeGreaterThanOrEqual(3);
    expect(observers.filter((observer) => !observer.disconnected)).toHaveLength(0);
  });

  it("shows Retry in the box when a page fails, and asks again", () => {
    pickerState.hasMore = true;
    pickerState.pagesError = new Error("down");
    render(<Harness />);

    expect(within(group()).getByText("Could not load templates.")).toBeInTheDocument();
    fireEvent.click(within(group()).getByRole("button", { name: "Retry" }));
    expect(pickerState.retry).toHaveBeenCalledTimes(1);
  });
});

describe("TemplatePicker scrolls to the chosen template", () => {
  it("brings a chosen template below the rows in view into the box, without scrolling the page", () => {
    pickerState.pages = [t("a", "Alpha"), t("b", "Beta"), t("c", "Gamma")];
    // jsdom has no layout: the box shows y 0 to 300, Gamma sits at y 500 to 700.
    const rect = (top: number, height: number) => ({ top, bottom: top + height, left: 0, right: 100, width: 100, height, x: 0, y: top, toJSON: () => ({}) });
    const spy = jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      if (this.getAttribute("role") === "radiogroup") return rect(0, 300) as DOMRect;
      if (this.getAttribute("aria-label") === "Gamma") return rect(500, 200) as DOMRect;
      return rect(10, 100) as DOMRect;
    });
    const pageScroll = jest.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    try {
      render(<Harness initial="c" />);
      // The box moves down by what was hidden (700 - 300) and a little room.
      expect(group().scrollTop).toBe(408);
      expect(pageScroll).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
      pageScroll.mockRestore();
    }
  });
});
