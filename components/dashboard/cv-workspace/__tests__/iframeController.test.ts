/**
 * public/iframe-controller.js, the script inside the CV page: edit mode,
 * Escape, Tab and content updates while a line is being edited; Curri's
 * changes drawn inside their lines; the writing state; the pages and the
 * fit-to-width zoom.
 */
import fs from "fs";
import path from "path";
import { PAGE_MOTION, StyleGenerator } from "@/components/dashboard/preview/StyleGenerator";
import { createTokens } from "@/styles/tokens";

const source = fs.readFileSync(path.join(process.cwd(), "public", "iframe-controller.js"), "utf8");

// jsdom has no contentEditable; the script reads and writes it and queries the attribute.
Object.defineProperty(HTMLElement.prototype, "contentEditable", {
  configurable: true,
  get() {
    return this.getAttribute("contenteditable") ?? "inherit";
  },
  set(value: string) {
    this.setAttribute("contenteditable", value);
  },
});

/** The page's ResizeObserver (jsdom has none): what it observes, and a way to fire it. */
let observed: Element[] = [];
let resizeCallbacks: ((entries: { target: Element }[]) => void)[] = [];
class FakeResizeObserver {
  constructor(callback: (entries: { target: Element }[]) => void) {
    resizeCallbacks.push(callback);
  }
  observe(element: Element) {
    observed.push(element);
  }
  disconnect() {
    observed = [];
  }
  unobserve() {}
}

let messageHandler: ((event: MessageEvent) => void) | null = null;
let listeners: [string, EventListenerOrEventListenerObject][] = [];
let sent: { type: string; payload: Record<string, unknown> }[] = [];

/** A message from the parent to the page. */
const send = (type: string, payload: Record<string, unknown>) =>
  messageHandler?.(new MessageEvent("message", { data: { type, payload }, origin: window.origin, source: window.parent }));

const messages = (type: string) => sent.filter((message) => message.type === type);
const page = (html: string) => send("CONTENT_UPDATE", { content: html });
const line = (dataPath: string) => document.querySelector<HTMLElement>(`[data-path="${dataPath}"]`)!;
const keyDown = (element: HTMLElement, key: string) =>
  element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
/** The user's selection in the element's text, as the offsets of its start and end. */
const selectionOffsets = (element: HTMLElement) => {
  const range = window.getSelection()!.getRangeAt(0);
  const before = (container: Node, offset: number) => {
    const measure = document.createRange();
    measure.selectNodeContents(element);
    measure.setEnd(container, offset);
    return measure.toString().length;
  };
  return { start: before(range.startContainer, range.startOffset), end: before(range.endContainer, range.endOffset) };
};
/** The user selects from `start` to `end` in the element's single text node. */
const select = (element: HTMLElement, start: number, end = start) => {
  const range = document.createRange();
  range.setStart(element.firstChild!, start);
  range.setEnd(element.firstChild!, end);
  window.getSelection()!.removeAllRanges();
  window.getSelection()!.addRange(range);
};

const LIST = (items: string[]) =>
  items.map((text, index) => `<li data-editable data-path="list.${index}">${text}</li>`).join("");

beforeEach(() => {
  document.body.innerHTML = '<div id="cv-content"></div>';
  sent = [];
  observed = [];
  resizeCallbacks = [];
  (window as unknown as { ResizeObserver: unknown }).ResizeObserver = FakeResizeObserver;
  jest.spyOn(window, "postMessage").mockImplementation((message: unknown) => {
    sent.push(message as (typeof sent)[number]);
  });
  const addListener = jest.spyOn(window, "addEventListener");
  new Function(source)();
  messageHandler = addListener.mock.calls.find(([type]) => type === "message")![1] as (event: MessageEvent) => void;
  send("INIT", { iframeId: "frame-1", enableInlineEdit: true });
  listeners = addListener.mock.calls.map(([type, listener]) => [type, listener as EventListenerOrEventListenerObject]);
  addListener.mockRestore();
});

afterEach(() => {
  delete (window as unknown as { ResizeObserver?: unknown }).ResizeObserver;
  listeners.forEach(([type, listener]) => window.removeEventListener(type, listener));
  jest.restoreAllMocks();
});

describe("iframe controller", () => {
  it("tells the parent how far the page scrolled, since the parent cannot read the frame's window", () => {
    const scrollTo = (y: number) => {
      Object.defineProperty(window, "scrollY", { value: y, configurable: true });
      window.dispatchEvent(new Event("scroll"));
    };
    scrollTo(120);
    expect(messages("PAGE_SCROLL").at(-1)?.payload).toEqual({ dx: 0, dy: 120 });
    scrollTo(40);
    expect(messages("PAGE_SCROLL").at(-1)?.payload).toEqual({ dx: 0, dy: -80 });
    Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  });

  it("scrolls to the very top for the first page, so opening a page does not move its sheet", () => {
    page('<div class="a4-page"><div class="cv-container"><p>Text</p></div></div>');
    const scrollTo = jest.fn();
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;

    send("PAGE_NAVIGATION", { currentPage: 1 });

    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 0 }));
  });

  it("keeps the typed text and the caret where the user had it when an update leaves the line at its path", () => {
    page(`<ul>${LIST(["Built dashboards", "Led the migration"])}</ul>`);
    send("EDIT_MODE_TOGGLE", { elementId: "list.1", enabled: true });
    line("list.1").textContent = "Led the migration to React";
    // The user moved back to just after "Led".
    select(line("list.1"), 3);

    page(`<p data-editable data-path="summary">New summary</p><ul>${LIST(["Built dashboards", "Led the migration"])}</ul>`);

    expect(line("list.1").contentEditable).toBe("true");
    expect(line("list.1").textContent).toBe("Led the migration to React");
    expect(selectionOffsets(line("list.1"))).toEqual({ start: 3, end: 3 });
    expect(sent.some((message) => message.type === "EDIT_CANCEL")).toBe(false);
  });

  it("keeps a selected range through an update, across the markup of the line", () => {
    page('<p data-editable data-path="summary">Built <b>fast</b> dashboards</p><ul>' + LIST(["One"]) + "</ul>");
    send("EDIT_MODE_TOGGLE", { elementId: "summary", enabled: true });
    const text = line("summary");
    // "fast dashb": from inside the <b> into the text after it.
    const range = document.createRange();
    range.setStart(text.querySelector("b")!.firstChild!, 0);
    range.setEnd(text.lastChild!, 6);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);

    page('<p data-editable data-path="summary">Built <b>fast</b> dashboards</p><ul>' + LIST(["One", "Two"]) + "</ul>");

    expect(selectionOffsets(line("summary"))).toEqual({ start: 6, end: 16 });
  });

  it("puts the caret at the end when the user's selection was not in the line", () => {
    page(`<ul>${LIST(["Built dashboards", "Led the migration"])}</ul>`);
    send("EDIT_MODE_TOGGLE", { elementId: "list.1", enabled: true });
    window.getSelection()!.removeAllRanges();

    page(`<ul>${LIST(["Built dashboards", "Led the migration"])}<li>New</li></ul>`);

    expect(line("list.1").contentEditable).toBe("true");
    expect(selectionOffsets(line("list.1"))).toEqual({ start: 17, end: 17 });
  });

  it("ends the edit when an update puts another line at the edited path", () => {
    page(`<ul>${LIST(["Built dashboards", "Led the migration"])}</ul>`);
    send("EDIT_MODE_TOGGLE", { elementId: "list.1", enabled: true });
    line("list.1").textContent = "Led the migration to React";

    // Curri inserted a bullet before the edited one.
    page(`<ul>${LIST(["Built dashboards", "Cut load time by 40%", "Led the migration"])}</ul>`);

    expect(line("list.1").contentEditable).not.toBe("true");
    expect(line("list.1").textContent).toBe("Cut load time by 40%");
    expect(sent).toContainEqual(expect.objectContaining({ type: "EDIT_CANCEL", payload: { elementId: "list.1", reason: "content-changed" } }));
  });

  it("edits an added bullet once it arrives, even where another bullet still sits at its path", () => {
    page(`<ul>${LIST(["Built dashboards", "Led the migration"])}</ul>`);
    send("EDIT_MODE_TOGGLE", { elementId: "list.1", enabled: true, pending: true });
    expect(line("list.1").contentEditable).not.toBe("true");

    page(`<ul>${LIST(["Built dashboards", "", "Led the migration"])}</ul>`);
    expect(line("list.1").contentEditable).toBe("true");
    expect(line("list.1").textContent).toBe("");
  });

  it("Escape puts the original text back before cancelling", () => {
    page('<p data-editable data-path="summary">Old <b>summary</b></p>');
    send("EDIT_MODE_TOGGLE", { elementId: "summary", enabled: true });
    line("summary").textContent = "Half typed";

    keyDown(line("summary"), "Escape");

    expect(line("summary").innerHTML).toBe("Old <b>summary</b>");
    expect(sent).toContainEqual(expect.objectContaining({ type: "EDIT_CANCEL", payload: { elementId: "summary" } }));
  });

  it("a line left as it was says so when it saves, whichever way the edit ends", () => {
    page('<p data-editable data-path="date">March 2021</p><p data-editable data-path="headline">Engineer</p>');
    const saves = () => messages("EDIT_SAVE").map((message) => message.payload);

    // Clicked into and away again (the page's text is the displayed "March 2021").
    send("EDIT_MODE_TOGGLE", { elementId: "date", enabled: true });
    line("date").dispatchEvent(new FocusEvent("blur"));
    expect(saves().at(-1)).toEqual({ elementId: "date", content: "March 2021", unchanged: true });

    send("EDIT_MODE_TOGGLE", { elementId: "date", enabled: true });
    keyDown(line("date"), "Enter");
    expect(saves().at(-1)).toEqual({ elementId: "date", content: "March 2021", unchanged: true });

    send("EDIT_MODE_TOGGLE", { elementId: "date", enabled: true });
    send("TRIGGER_SAVE", { elementId: "date" });
    expect(saves().at(-1)).toEqual({ elementId: "date", content: "March 2021", unchanged: true });

    // Surrounding whitespace is not a change.
    send("EDIT_MODE_TOGGLE", { elementId: "date", enabled: true });
    line("date").textContent = "  March 2021 ";
    send("TRIGGER_SAVE", { elementId: "date" });
    expect(saves().at(-1)).toEqual({ elementId: "date", content: "March 2021", unchanged: true });
  });

  it("a line that was typed in saves without the flag", () => {
    page('<p data-editable data-path="date">March 2021</p>');
    send("EDIT_MODE_TOGGLE", { elementId: "date", enabled: true });
    line("date").textContent = "April 2021";
    send("TRIGGER_SAVE", { elementId: "date" });
    keyDown(line("date"), "Enter");

    expect(messages("EDIT_SAVE").map((message) => message.payload)).toEqual([
      { elementId: "date", content: "April 2021" },
      { elementId: "date", content: "April 2021" },
    ]);
  });

  it("an empty line is never flagged unchanged, so the parent can drop it", () => {
    page(`<ul>${LIST(["Built dashboards", ""])}</ul>`);
    send("EDIT_MODE_TOGGLE", { elementId: "list.1", enabled: true });
    keyDown(line("list.1"), "Enter");

    expect(messages("EDIT_SAVE").at(-1)!.payload).toEqual({ elementId: "list.1", content: "" });
  });

  it("ignores messages that did not come from the parent window", () => {
    page('<p data-editable data-path="summary">Old summary</p>');
    const other = document.createElement("iframe");
    document.body.appendChild(other);
    const update = { type: "CONTENT_UPDATE", payload: { content: '<p data-editable data-path="summary">Hijacked</p>' } };

    messageHandler!(new MessageEvent("message", { data: update, origin: window.origin, source: other.contentWindow }));
    messageHandler!(new MessageEvent("message", { data: update, origin: window.origin }));
    expect(line("summary").textContent).toBe("Old summary");

    send(update.type, update.payload);
    expect(line("summary").textContent).toBe("Hijacked");
  });

  it("tells the parent about Tab, so it can move the focus to its toolbar", () => {
    page('<p data-editable data-path="summary">Old summary</p>');
    send("EDIT_MODE_TOGGLE", { elementId: "summary", enabled: true });

    keyDown(line("summary"), "Tab");

    expect(sent).toContainEqual(expect.objectContaining({ type: "EDIT_TAB", payload: { elementId: "summary" } }));
  });
});

/** Lets the page's next animation frame (where it lays out the pages) run. */
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
const click = (element: Element) => element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));

describe("Curri's changes on the page", () => {
  const SUMMARY = '<p data-editable data-path="summary">New <b>summary</b></p>';

  it("draws a rewrite inside its line: the old text struck, the new text marked, then Accept and Undo", () => {
    page(SUMMARY);
    send("SUGGESTIONS", { items: [{ path: "summary", before: "<p>Old summary</p>" }], canUndo: true });

    const summary = line("summary");
    expect(summary.hasAttribute("data-curri-pending")).toBe(true);
    expect(summary.querySelector("del.curri-del")!.textContent).toBe("Removed: Old summary");
    expect(summary.querySelector("ins.curri-ins")!.innerHTML).toBe('<span class="curri-sr">Added: </span>New <b>summary</b>');
    expect([...summary.querySelectorAll(".curri-review button")].map((button) => button.textContent)).toEqual([
      "Accept",
      "Undo",
    ]);
  });

  it("does not show the old text as added while the page still has it, and draws the change once the new page lands", () => {
    page('<p data-editable data-path="summary">Old  summary</p>');
    send("SUGGESTIONS", { items: [{ path: "summary", before: "<p>Old summary</p>" }], canUndo: true });

    // The CV holds Curri's text, but the page on screen is the one rendered before it.
    expect(line("summary").hasAttribute("data-curri-pending")).toBe(false);
    expect(line("summary").querySelector("ins")).toBeNull();
    expect(line("summary").textContent).toBe("Old  summary");

    page(SUMMARY);
    expect(line("summary").hasAttribute("data-curri-pending")).toBe(true);
    expect(line("summary").querySelector("del.curri-del")!.textContent).toBe("Removed: Old summary");
    expect(line("summary").querySelector("ins.curri-ins")!.textContent).toBe("Added: New summary");
  });

  it("a pending line can't be edited until it is settled", () => {
    page(SUMMARY);
    send("SUGGESTIONS", { items: [{ path: "summary", before: "Old summary" }], canUndo: true });

    click(line("summary").querySelector("ins")!);
    send("EDIT_MODE_TOGGLE", { elementId: "summary", enabled: true });

    expect(messages("ELEMENT_CLICK")).toEqual([]);
    expect(line("summary").contentEditable).not.toBe("true");
  });

  it("Accept tells the parent, and the line reads Curri's text once the change is dropped", () => {
    page(SUMMARY);
    send("SUGGESTIONS", { items: [{ path: "summary", before: "Old summary" }], canUndo: true });

    click(line("summary").querySelector(".curri-accept")!);
    expect(line("summary").classList.contains("curri-accepting")).toBe(true);
    expect(messages("SUGGESTION_ACTION")).toEqual([
      expect.objectContaining({ payload: { path: "summary", action: "accept" } }),
    ]);
    expect(messages("ELEMENT_CLICK")).toEqual([]);

    send("SUGGESTIONS", { items: [], canUndo: true });
    expect(line("summary").innerHTML).toBe("New <b>summary</b>");
    expect(line("summary").hasAttribute("data-curri-pending")).toBe(false);
  });

  it("Undo tells the parent, and the line reads the old text until the update renders it", () => {
    page(SUMMARY);
    send("SUGGESTIONS", { items: [{ path: "summary", before: "Old summary" }], canUndo: true });

    click(line("summary").querySelector(".curri-undo")!);
    expect(messages("SUGGESTION_ACTION")).toEqual([
      expect.objectContaining({ payload: { path: "summary", action: "undo" } }),
    ]);

    send("SUGGESTIONS", { items: [], canUndo: true });
    expect(line("summary").textContent).toBe("Old summary");
  });

  it("disables Undo while Curri works, and draws the change again after a content update", () => {
    page(SUMMARY);
    send("SUGGESTIONS", { items: [{ path: "summary", before: "Old summary" }], canUndo: false });
    const undo = line("summary").querySelector<HTMLButtonElement>(".curri-undo")!;
    expect(undo.getAttribute("aria-disabled")).toBe("true");
    expect(undo.disabled).toBe(false);
    expect(undo.title).toBe("Undo is available when Curri finishes");
    click(undo);
    expect(messages("SUGGESTION_ACTION")).toEqual([]);
    expect(line("summary").classList.contains("curri-undoing")).toBe(false);

    page(`${SUMMARY}<p data-editable data-path="headline">Engineer</p>`);
    expect(line("summary").querySelector("del")!.textContent).toBe("Removed: Old summary");

    send("SUGGESTIONS", { items: [{ path: "summary", before: "Old summary" }], canUndo: true });
    expect(line("summary").querySelector(".curri-undo")!.getAttribute("aria-disabled")).toBe("false");
  });

  it("Accept all (the list emptied by the parent) folds the changes away", () => {
    page(SUMMARY);
    send("SUGGESTIONS", { items: [{ path: "summary", before: "Old summary" }], canUndo: true });

    send("SUGGESTIONS", { items: [], canUndo: true });

    expect(line("summary").innerHTML).toBe("New <b>summary</b>");
    expect(messages("SUGGESTION_ACTION")).toEqual([]);
  });

  it("draws the old text as typed, so angle brackets stay", () => {
    page('<p data-editable data-path="headline">Over 5 years</p>');
    send("SUGGESTIONS", { items: [{ path: "headline", before: "<5 years, C<->D and a < b" }], canUndo: true });
    expect(line("headline").querySelector("del")!.textContent).toBe("Removed: <5 years, C<->D and a < b");

    click(line("headline").querySelector(".curri-undo")!);
    send("SUGGESTIONS", { items: [], canUndo: true });
    expect(line("headline").textContent).toBe("<5 years, C<->D and a < b");
  });

  it("a description stored as HTML is struck as its text", () => {
    page(SUMMARY);
    send("SUGGESTIONS", { items: [{ path: "summary", before: "<p>Old <b>summary</b></p><p>Two</p>" }], canUndo: true });
    expect(line("summary").querySelector("del")!.textContent).toBe("Removed: Old summaryTwo");
  });

  it("an Undo folding while the page is redrawn stays an Undo", () => {
    page(SUMMARY);
    send("SUGGESTIONS", { items: [{ path: "summary", before: "Old summary" }], canUndo: true });
    click(line("summary").querySelector(".curri-undo")!);

    // Another change redraws the page before the parent has heard the action.
    page(`${SUMMARY}<p data-editable data-path="headline">Engineer</p>`);
    expect(line("summary").classList.contains("curri-undoing")).toBe(true);
    expect(line("summary").classList.contains("curri-accepting")).toBe(false);
    expect(messages("SUGGESTION_ACTION")).toEqual([
      expect.objectContaining({ payload: { path: "summary", action: "undo" } }),
    ]);

    // A click on the redrawn line does nothing, and the line ends as the old text.
    click(line("summary").querySelector(".curri-accept")!);
    expect(messages("SUGGESTION_ACTION")).toHaveLength(1);
    send("SUGGESTIONS", { items: [], canUndo: true });
    expect(line("summary").textContent).toBe("Old summary");
  });

  it("an Undo folding when the change is dropped after a redraw ends as the old text", () => {
    page(SUMMARY);
    send("SUGGESTIONS", { items: [{ path: "summary", before: "Old summary" }], canUndo: true });
    click(line("summary").querySelector(".curri-undo")!);
    page(SUMMARY);
    send("SUGGESTIONS", { items: [], canUndo: true });

    expect(line("summary").textContent).toBe("Old summary");
    expect(line("summary").hasAttribute("data-curri-pending")).toBe(false);
  });

  it("keeps the buttons on the line of the text's last word", () => {
    page(SUMMARY);
    send("SUGGESTIONS", { items: [{ path: "summary", before: "Old summary" }], canUndo: true });

    const joiner = line("summary").querySelector("ins")!.nextSibling!;
    expect(joiner.nodeType).toBe(Node.TEXT_NODE);
    expect(joiner.nodeValue).toBe("⁠");
    expect(joiner.nextSibling).toBe(line("summary").querySelector(".curri-review"));
  });

  describe("for screen readers and the keyboard", () => {
    const THREE =
      '<p data-editable data-path="a">First <b>line</b></p><p data-editable data-path="b">Second line</p><p data-editable data-path="c">Third line</p>';
    const items = (...paths: string[]) => paths.map((path) => ({ path, before: "Old " + path }));
    const accept = (path: string) => line(path).querySelector<HTMLButtonElement>(".curri-accept")!;
    const undo = (path: string) => line(path).querySelector<HTMLButtonElement>(".curri-undo")!;

    it("says what each button settles: the removed and the added text", () => {
      page(THREE);
      send("SUGGESTIONS", { items: items("a", "b"), canUndo: true });

      const del = line("a").querySelector("del")!;
      const ins = line("a").querySelector("ins")!;
      expect(del.querySelector(".curri-sr")!.textContent).toBe("Removed: ");
      expect(ins.querySelector(".curri-sr")!.textContent).toBe("Added: ");
      for (const button of [accept("a"), undo("a")]) {
        expect(button.getAttribute("aria-describedby")).toBe(`${del.id} ${ins.id}`);
      }
      expect(document.getElementById(del.id)).toBe(del);
      expect(document.getElementById(ins.id)).toBe(ins);
      expect(accept("b").getAttribute("aria-describedby")).not.toBe(accept("a").getAttribute("aria-describedby"));
    });

    it("the hidden labels are not marked as keywords", () => {
      page(THREE);
      send("WRITING", { active: false, keywords: ["Added", "Removed"] });
      send("SUGGESTIONS", { items: items("a"), canUndo: true });
      page(THREE);
      expect(document.querySelectorAll(".curri-sr mark")).toHaveLength(0);
    });

    it("after a click the focus moves to the next pending change's Accept, in the page's order", () => {
      page(THREE);
      send("SUGGESTIONS", { items: items("c", "a", "b"), canUndo: true });

      click(accept("a"));
      expect(document.activeElement).toBe(accept("b"));
      click(accept("b"));
      expect(document.activeElement).toBe(accept("c"));
      click(undo("c"));
      // None left: the line itself.
      expect(document.activeElement).toBe(line("c"));
      expect(line("c").getAttribute("tabindex")).toBe("-1");
    });

    it("the focus survives the parent redrawing the page after the action", () => {
      page(THREE);
      send("SUGGESTIONS", { items: items("a", "b"), canUndo: true });
      click(accept("a"));
      expect(document.activeElement).toBe(accept("b"));

      // The parent: the content update, then the list without the settled change.
      page(THREE);
      send("SUGGESTIONS", { items: items("b"), canUndo: true });
      expect(document.activeElement).toBe(accept("b"));

      // The last change: the line takes the focus back after its redraw.
      click(accept("b"));
      expect(document.activeElement).toBe(line("b"));
      send("SUGGESTIONS", { items: [], canUndo: true });
      page(THREE);
      expect(document.activeElement).toBe(line("b"));
    });

    it("the user's own key press ends the hand-back", () => {
      page(THREE);
      send("SUGGESTIONS", { items: items("a", "b"), canUndo: true });
      click(accept("a"));
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
      (document.activeElement as HTMLElement).blur();

      page(THREE);
      send("SUGGESTIONS", { items: items("b"), canUndo: true });
      expect(document.activeElement).toBe(document.body);
    });
  });
});

describe("while Curri writes the CV", () => {
  const SECTION = (key: string, text: string) =>
    `<section class="cv-section"><h2 data-editable data-path="section_metadata.${key}.title">${key}</h2>` +
    `<p data-editable data-path="${key}">${text}</p></section>`;
  const CV = (sections: string) => `<div class="cv-container">${sections}</div>`;

  // The page's motions, as its styles set them.
  beforeEach(() =>
    Object.entries(PAGE_MOTION).forEach(([name, ms]) =>
      document.documentElement.style.setProperty(`--curri-${name}`, `${ms}ms`)
    )
  );
  afterEach(() => document.documentElement.removeAttribute("style"));

  it("the sections still to come shimmer after the last one, and a click says Curri is writing", () => {
    page(CV(SECTION("summary", "Frontend developer")));
    send("WRITING", { active: true, keywords: [] });

    const skeletons = document.querySelectorAll(".curri-skeleton");
    expect(skeletons).toHaveLength(2);
    expect(skeletons[0].previousElementSibling).toBe(document.querySelector("section"));
    expect(document.body.classList.contains("curri-writing")).toBe(true);

    click(line("summary"));
    expect(messages("ELEMENT_CLICK")).toEqual([]);
    expect(messages("EDIT_BLOCKED")).toEqual([expect.objectContaining({ payload: { elementId: "summary" } })]);

    send("WRITING", { active: false, keywords: [] });
    expect(document.querySelectorAll(".curri-skeleton")).toHaveLength(0);
    expect(document.body.classList.contains("curri-writing")).toBe(false);
  });

  describe("what Curri just wrote fades in", () => {
    const reveals = (element: Element) => element.classList.contains("curri-reveal");
    const lineDelays = (element: Element) =>
      [...element.querySelectorAll<HTMLElement>(".curri-reveal-line")].map((item) => item.style.animationDelay);
    const ENTRY = (index: number, position: string) =>
      `<div class="item"><p data-path="experience.${index}.position">${position}</p>` +
      `<p data-path="experience.${index}.company">Company ${index}</p></div>`;
    const EXPERIENCE = (...positions: string[]) =>
      CV(
        '<section class="cv-section"><h2 data-path="section_metadata.experience.title">Experience</h2>' +
          positions.map((position, index) => ENTRY(index, position)).join("") +
          "</section>"
      );
    /** The page's animationend for one of its motions. */
    const motionEnds = (element: Element, animationName: string) => {
      const event = new Event("animationend", { bubbles: true });
      Object.defineProperty(event, "animationName", { value: animationName });
      element.dispatchEvent(event);
    };

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it("a new section fades in as one block, its lines one after another; the section already there stays still", () => {
      page(CV(SECTION("summary", "Frontend developer")));
      send("WRITING", { active: true, keywords: [] });

      page(CV(SECTION("summary", "Frontend developer") + SECTION("experience", "Built apps")));

      const [summary, experience] = document.querySelectorAll("section");
      expect(reveals(summary)).toBe(false);
      expect(lineDelays(summary)).toEqual([]);
      expect(reveals(experience)).toBe(true);
      expect((experience as HTMLElement).style.animationDelay).toBe("0ms");
      expect(lineDelays(experience)).toEqual(["0ms", "45ms"]);
    });

    it("a later update picks each motion up where it was, and what has settled never plays again", () => {
      page(CV(SECTION("summary", "Frontend developer")));
      send("WRITING", { active: true, keywords: [] });
      page(CV(SECTION("summary", "Frontend developer") + SECTION("experience", "Built apps")));

      jest.advanceTimersByTime(200);
      page(CV(SECTION("summary", "Frontend developer") + SECTION("experience", "Built apps") + SECTION("education", "BSc")));
      const [, experience, education] = document.querySelectorAll("section");
      expect(reveals(experience)).toBe(true);
      expect((experience as HTMLElement).style.animationDelay).toBe("-200ms");
      expect(lineDelays(experience)).toEqual(["-200ms", "-155ms"]);
      expect(reveals(education)).toBe(true);
      expect((education as HTMLElement).style.animationDelay).toBe("0ms");

      jest.advanceTimersByTime(2000);
      page(
        CV(
          SECTION("summary", "Frontend developer") +
            SECTION("experience", "Built apps") +
            SECTION("education", "BSc") +
            SECTION("skills", "React")
        )
      );
      const later = document.querySelectorAll("section");
      expect(reveals(later[1])).toBe(false);
      expect(reveals(later[2])).toBe(false);
      expect(document.querySelectorAll(".curri-reveal-line")).toHaveLength(2);
      expect(reveals(later[3])).toBe(true);
    });

    it("a new entry in a section already there fades in alone", () => {
      page(EXPERIENCE("Engineer"));
      send("WRITING", { active: true, keywords: [] });

      page(EXPERIENCE("Engineer", "Lead"));

      const [first, second] = document.querySelectorAll(".item");
      expect(reveals(document.querySelector("section")!)).toBe(false);
      expect(reveals(line("section_metadata.experience.title"))).toBe(false);
      expect(reveals(first)).toBe(false);
      expect(lineDelays(first)).toEqual([]);
      expect(reveals(second)).toBe(true);
      expect(lineDelays(second)).toEqual(["0ms", "45ms"]);
    });

    it("in a template without section wrappers, a line that is its own block keeps its own timing", () => {
      const HEAD = (key: string) => `<h2 data-path="section_metadata.${key}.title">${key}</h2>`;
      const TEXT = (key: string, text: string) => `<p data-path="${key}">${text}</p>`;
      page(CV(HEAD("summary")));
      send("WRITING", { active: true, keywords: [] });
      page(CV(HEAD("summary") + TEXT("summary", "Frontend developer")));
      expect(line("summary").style.animationDelay).toBe("0ms");

      jest.advanceTimersByTime(100);
      page(CV(HEAD("summary") + TEXT("summary", "Frontend developer") + HEAD("experience")));

      // Still fading in from its own start, not restarted with the new heading.
      expect(reveals(line("summary"))).toBe(true);
      expect(line("summary").style.animationDelay).toBe("-100ms");
      expect(line("section_metadata.experience.title").style.animationDelay).toBe("0ms");
      expect(reveals(line("section_metadata.summary.title"))).toBe(false);
    });

    it("wrappers holding the same new lines fade once, as the outermost", () => {
      page(CV(SECTION("summary", "Frontend developer")));
      send("WRITING", { active: true, keywords: [] });

      page(
        CV(
          SECTION("summary", "Frontend developer") +
            `<div class="outer"><div class="inner">${SECTION("experience", "Built apps")}</div></div>`
        )
      );

      expect([...document.querySelectorAll(".curri-reveal")].map((element) => element.className)).toEqual([
        "outer curri-reveal",
      ]);
      expect(lineDelays(document.querySelector(".outer")!)).toEqual(["0ms", "45ms"]);
    });

    it("a new line's keywords sweep in once it settles; the marks already there are drawn at once", () => {
      page(CV(SECTION("summary", "React developer")));
      send("WRITING", { active: true, keywords: ["React", "TypeScript"] });

      page(CV(SECTION("summary", "React developer") + SECTION("experience", "Built React and TypeScript apps")));

      const summaryMark = document.querySelector<HTMLElement>('[data-path="summary"] mark.curri-kw')!;
      expect(summaryMark.textContent).toBe("React");
      expect(summaryMark.classList.contains("curri-sweep")).toBe(false);
      const marks = [...line("experience").querySelectorAll<HTMLElement>("mark.curri-kw")];
      expect(marks.map((mark) => mark.textContent)).toEqual(["React", "TypeScript"]);
      // The line starts 45ms in and settles 500ms later.
      expect(marks.map((mark) => [mark.classList.contains("curri-sweep"), mark.style.animationDelay])).toEqual([
        [true, "545ms"],
        [true, "545ms"],
      ]);
      expect(line("experience").textContent).toBe("Built React and TypeScript apps");

      // Once Curri finishes, the marks stay without the sweep.
      send("WRITING", { active: false, keywords: ["React"] });
      page(CV(SECTION("summary", "React developer") + SECTION("experience", "Built React apps")));
      expect(document.querySelectorAll(".curri-reveal, .curri-reveal-line, mark.curri-sweep")).toHaveLength(0);
      expect(document.querySelectorAll("mark.curri-kw")).toHaveLength(2);
    });

    it("a motion that ends leaves its element as it was, whatever ends inside it", () => {
      page(CV(SECTION("summary", "Frontend developer")));
      send("WRITING", { active: true, keywords: [] });
      page(CV(SECTION("summary", "Frontend developer") + SECTION("experience", "Built apps")));
      const experience = document.querySelectorAll<HTMLElement>("section")[1];

      motionEnds(line("experience"), "curri-reveal-line");
      expect(line("experience").classList.contains("curri-reveal-line")).toBe(false);
      expect(line("experience").style.animationDelay).toBe("");
      expect(reveals(experience)).toBe(true);

      motionEnds(experience, "curri-reveal");
      expect(reveals(experience)).toBe(false);
      expect(experience.style.animationDelay).toBe("");
    });

    it("the skeleton where the text appears fades out over it, and fades in again where it moved to", () => {
      document.body.innerHTML = '<div class="a4-page"><div class="a4-content"><div id="cv-content"></div></div></div>';
      const ghosts = () => document.querySelectorAll(".a4-page > .curri-skeleton-ghost");
      page(CV(SECTION("summary", "Frontend developer")));
      send("WRITING", { active: true, keywords: [] });
      expect(document.querySelectorAll(".curri-skeleton-in")).toHaveLength(0);

      page(CV(SECTION("summary", "Frontend developer") + SECTION("experience", "Built apps")));
      expect(ghosts()).toHaveLength(2);
      expect(
        [...document.querySelectorAll<HTMLElement>(".curri-skeleton")].map((block) => [
          block.classList.contains("curri-skeleton-in"),
          block.style.animationDelay,
        ])
      ).toEqual([
        [true, "0ms, 0ms"],
        [true, "0ms, 0ms"],
      ]);

      // The same content again: nothing new, so no new fade; the moved skeleton keeps fading in,
      // and its pulse keeps its phase.
      jest.advanceTimersByTime(100);
      page(CV(SECTION("summary", "Frontend developer") + SECTION("experience", "Built apps")));
      expect(ghosts()).toHaveLength(2);
      expect(document.querySelector<HTMLElement>(".curri-skeleton")!.style.animationDelay).toBe("-100ms, -100ms");

      motionEnds(ghosts()[0], "curri-ghost-out");
      expect(ghosts()).toHaveLength(1);

      // When Curri stops, the skeleton fades out where it stood instead of vanishing.
      send("WRITING", { active: false, keywords: [] });
      expect(document.querySelectorAll(".curri-skeleton")).toHaveLength(0);
      expect(ghosts()).toHaveLength(3);
      ghosts().forEach((ghost) => motionEnds(ghost, "curri-ghost-out"));
      expect(ghosts()).toHaveLength(0);
    });

    it("the skeleton doesn't fade in again when the lines above it did not change, and its pulse keeps its phase", () => {
      document.body.innerHTML = '<div class="a4-page"><div class="a4-content"><div id="cv-content"></div></div></div>';
      const COLUMNS = (main: string) =>
        CV(`<main class="right-column">${main}</main><aside class="left-column">${SECTION("skills", "React")}</aside>`);
      page(COLUMNS(SECTION("summary", "Frontend developer")));
      send("WRITING", { active: true, keywords: [] });

      // New text in the other column: the skeleton, under the skills, stays where it was.
      jest.advanceTimersByTime(300);
      page(COLUMNS(SECTION("summary", "Frontend developer") + SECTION("experience", "Built apps")));
      expect(reveals(document.querySelectorAll("section")[1])).toBe(true);
      expect(document.querySelectorAll(".curri-skeleton-ghost, .curri-skeleton-in")).toHaveLength(0);
      const skeleton = document.querySelector<HTMLElement>(".curri-skeleton")!;
      expect(skeleton.parentElement!.tagName).toBe("ASIDE");
      expect(skeleton.style.animationDelay).toBe("-300ms");
    });

    it("a block that gains a line mid-fade keeps fading from its start, its lines from their own", () => {
      const ITEMS = (...positions: string[]) =>
        CV(
          SECTION("summary", "Frontend developer") +
            '<section class="cv-section"><h2 data-path="section_metadata.experience.title">Experience</h2>' +
            positions.map((position, index) => ENTRY(index, position)).join("") +
            "</section>"
        );
      page(CV(SECTION("summary", "Frontend developer")));
      send("WRITING", { active: true, keywords: [] });
      page(ITEMS("Engineer"));
      const section = () => document.querySelectorAll<HTMLElement>("section")[1];
      expect(reveals(section())).toBe(true);

      jest.advanceTimersByTime(100);
      page(ITEMS("Engineer", "Lead"));
      const [first, second] = document.querySelectorAll<HTMLElement>(".item");
      const heading = line("section_metadata.experience.title");
      // The section changed, so it doesn't fade; what it held goes on from the section's start.
      expect(reveals(section())).toBe(false);
      expect(reveals(first)).toBe(true);
      expect(first.style.animationDelay).toBe("-100ms");
      expect(lineDelays(first)).toEqual(["-55ms", "-10ms"]);
      expect([reveals(heading), heading.classList.contains("curri-reveal-line")]).toEqual([true, true]);
      expect(heading.style.animationDelay).toBe("-100ms, -100ms");
      // The new entry fades in alone, from now.
      expect(reveals(second)).toBe(true);
      expect(second.style.animationDelay).toBe("0ms");
      expect(lineDelays(second)).toEqual(["0ms", "45ms"]);

      // The heading's fade ends first; its rise goes on with its own delay.
      motionEnds(heading, "curri-reveal");
      expect([reveals(heading), heading.classList.contains("curri-reveal-line")]).toEqual([false, true]);
      expect(heading.style.animationDelay).toBe("-100ms");

      // A later update finds the regrouped blocks as they are.
      jest.advanceTimersByTime(50);
      page(ITEMS("Engineer", "Lead"));
      expect(document.querySelectorAll<HTMLElement>(".item")[0].style.animationDelay).toBe("-150ms");
    });

    it("a block never grows into the page's layout: the container or a column", () => {
      page(CV('<aside class="left-column"><div class="photo">Photo</div></aside><main class="right-column"></main>'));
      send("WRITING", { active: true, keywords: [] });

      page(
        CV(
          `<aside class="left-column"><div class="photo">Photo</div>${SECTION("skills", "React")}</aside>` +
            '<main class="right-column"></main>'
        )
      );

      expect(reveals(document.querySelector(".cv-container")!)).toBe(false);
      expect(reveals(document.querySelector("aside")!)).toBe(false);
      expect(reveals(document.querySelector("section")!)).toBe(true);
    });

    it("a line whose text is already in its section is new when it comes up once more", () => {
      page(EXPERIENCE("Engineer"));
      send("WRITING", { active: true, keywords: [] });

      page(EXPERIENCE("Engineer", "Engineer"));

      const [first, second] = document.querySelectorAll(".item");
      expect(reveals(first)).toBe(false);
      expect(reveals(second)).toBe(true);
      expect(lineDelays(second)).toEqual(["0ms", "45ms"]);
    });

    it("every line of an entry that just appeared is new, even one whose text the page held", () => {
      const ITEM = (index: number, company: string) =>
        `<div class="item" data-deletable-item data-path="experience.${index}">` +
        `<p data-path="experience.${index}.company">${company}</p></div>`;
      const HEAD = '<h2 data-path="section_metadata.experience.title">Experience</h2>';
      page(CV(`<section class="cv-section">${HEAD}${ITEM(0, "Acme")}</section>`));
      send("WRITING", { active: true, keywords: [] });

      page(CV(`<section class="cv-section">${HEAD}${ITEM(0, "Globex")}${ITEM(1, "Acme")}</section>`));

      const [first, second] = document.querySelectorAll(".item");
      expect(reveals(first)).toBe(true);
      expect(reveals(second)).toBe(true);
    });

    it("the line being edited stays out of the reveal", () => {
      page(CV(SECTION("summary", "Frontend developer")));
      send("EDIT_MODE_TOGGLE", { elementId: "summary", enabled: true });
      line("summary").textContent = "Frontend developer and designer";
      send("WRITING", { active: true, keywords: [] });

      page(CV(SECTION("summary", "Frontend developer") + SECTION("experience", "Built apps")));
      jest.advanceTimersByTime(100);
      page(CV(SECTION("summary", "Frontend developer") + SECTION("experience", "Built apps")));

      expect(line("summary").contentEditable).toBe("true");
      expect(line("summary").textContent).toBe("Frontend developer and designer");
      expect(line("summary").className).not.toMatch(/curri-reveal/);
      expect(reveals(document.querySelector("section")!)).toBe(false);
      expect(reveals(document.querySelectorAll("section")[1])).toBe(true);
    });

    it("the pages are laid out again once the last line settles", async () => {
      document.body.innerHTML = '<div class="a4-page"><div class="a4-content"><div id="cv-content"></div></div></div>';
      // The layout the page asked for when it opened, before the fake timers.
      jest.useRealTimers();
      await nextFrame();
      jest.useFakeTimers();
      page(CV(SECTION("summary", "Frontend developer")));
      send("WRITING", { active: true, keywords: [] });
      page(CV(SECTION("summary", "Frontend developer") + SECTION("experience", "Built apps")));
      // A layout leaves the container spanning the sheets; this one is wiped to see the next.
      const container = document.querySelector<HTMLElement>(".cv-container")!;
      jest.advanceTimersByTime(20);
      expect(container.style.minHeight).not.toBe("");
      container.style.minHeight = "";

      // The second line starts 45ms in and settles 500ms later.
      jest.advanceTimersByTime(520);
      expect(container.style.minHeight).toBe("");
      jest.advanceTimersByTime(30);
      expect(container.style.minHeight).not.toBe("");
    });

    it("an element with its own animation keeps it: its lines reveal instead", () => {
      const style = document.createElement("style");
      style.textContent = ".item { animation-name: template-in; }";
      document.head.appendChild(style);
      try {
        page(EXPERIENCE("Engineer"));
        send("WRITING", { active: true, keywords: [] });
        page(EXPERIENCE("Engineer", "Lead"));

        const second = document.querySelectorAll(".item")[1];
        expect(reveals(second)).toBe(false);
        expect(second.getAttribute("style")).toBeNull();
        expect([...second.querySelectorAll(".curri-reveal")]).toHaveLength(2);
      } finally {
        style.remove();
      }
    });
    it("the page's styles time the motions from PAGE_MOTION, and a line rises without a blur of its own", () => {
      const tokens = createTokens("light");
      const page = StyleGenerator.generatePageBreakCSS(true, {
        paper: tokens.paper,
        motion: tokens.motion,
        canvas: "#eee",
        canvasMuted: "#666",
        accent: "#00f",
        shadow: "none",
        scrollbarThumb: "#999",
        scrollbarThumbHover: "#666",
      });
      Object.entries(PAGE_MOTION).forEach(([name, ms]) => expect(page).toContain(`--curri-${name}: ${ms}ms;`));
      const css = StyleGenerator.generateInlineEditCSS(true);
      expect(css).toMatch(/animation: curri-reveal var\(--curri-reveal\)/);
      expect(css).not.toMatch(/animation: curri-[\w-]+ \d+ms/);
      const lineRise = css.slice(css.indexOf("@keyframes curri-reveal-line"));
      expect(lineRise.slice(0, lineRise.indexOf("}"))).not.toMatch(/blur/);
    });

    it("under reduced motion nothing moves: the text and its marks are there at once", () => {
      Object.defineProperty(window, "matchMedia", {
        configurable: true,
        value: (query: string) => ({ matches: query === "(prefers-reduced-motion: reduce)" }),
      });
      try {
        document.body.innerHTML = '<div class="a4-page"><div class="a4-content"><div id="cv-content"></div></div></div>';
        page(CV(SECTION("summary", "Frontend developer")));
        send("WRITING", { active: true, keywords: ["React"] });

        page(CV(SECTION("summary", "Frontend developer") + SECTION("experience", "Built React apps")));

        expect(document.querySelectorAll(".curri-reveal, .curri-reveal-line, .curri-skeleton-in")).toHaveLength(0);
        expect(document.querySelectorAll(".curri-skeleton-ghost")).toHaveLength(0);
        const mark = document.querySelector("mark.curri-kw")!;
        expect(mark.textContent).toBe("React");
        expect(mark.classList.contains("curri-sweep")).toBe(false);
      } finally {
        delete (window as unknown as { matchMedia?: unknown }).matchMedia;
      }
    });
  });
});

describe("pages", () => {
  const MM = 96 / 25.4;
  const SHEET = 297 * MM;
  const MARGIN = 50;
  let gap = 28;

  // A block layout: each block stacks under the one before it; a leaf is as tall as its data-h,
  // a block as tall as its children plus its data-pt and data-pb padding.
  const pad = (element: Element, side: "pt" | "pb") => Number(element.getAttribute(`data-${side}`) ?? 0);
  const flow = (element: Element) =>
    [...element.children].filter((child) => (child as HTMLElement).style.position !== "absolute");
  const heightOf = (element: Element): number => {
    if (element.classList.contains("curri-page-gap")) return parseFloat((element as HTMLElement).style.height);
    const children = flow(element);
    if (children.length === 0) return Number(element.getAttribute("data-h") ?? 0);
    return pad(element, "pt") + children.reduce((sum, child) => sum + heightOf(child), 0) + pad(element, "pb");
  };
  const topOf = (element: Element): number => {
    if (element.classList.contains("a4-page") || !element.parentElement) return 0;
    const parent = element.parentElement;
    let top = topOf(parent) + pad(parent, "pt");
    for (const sibling of flow(parent)) {
      if (sibling === element) break;
      top += heightOf(sibling);
    }
    return top;
  };
  // The page's probes: the sheet, the gap between sheets and the page margins.
  const probe = (height: string) => {
    if (height === "297mm") return SHEET;
    if (height.includes("--curri-page-gap")) return gap;
    return height.includes("--curri-page-m") ? MARGIN : 0;
  };

  beforeEach(() => {
    gap = 28;
    jest.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const element = this as HTMLElement;
      const absolute = element.style.position === "absolute";
      const top = absolute ? 0 : topOf(element);
      const height = absolute ? probe(element.style.height) : heightOf(element);
      return { top, bottom: top + height, height, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({}) } as DOMRect;
    });
    document.head.innerHTML = "<style>.item { break-inside: avoid; } h2 { break-after: avoid; }</style>";
    document.body.innerHTML = '<div class="a4-page"><div class="a4-content"><div id="cv-content"></div></div></div>';
  });

  afterEach(() => {
    document.head.innerHTML = "";
  });

  // A sheet holds content down to SHEET - MARGIN (1072.5); the third section starts at 1010.
  const CV = (item: string) =>
    `<div class="cv-container" data-pt="${MARGIN}" data-pb="${MARGIN}">` +
    '<section id="summary"><h2 data-h="30">Summary</h2><p data-h="100">Text</p></section>' +
    '<section id="experience"><h2 data-h="30">Experience</h2>' +
    '<div class="item" data-h="400"></div><div class="item" data-h="400"></div></section>' +
    `<section id="education"><h2 data-h="30">Education</h2>${item}</section>` +
    "</div>";

  it("remembers a row item's own margin when it is pushed more than once, so later passes do not add up", async () => {
    // This layout does not move an item its margin pushed, so the same item is pushed again and again.
    page(
      `<div class="cv-container" data-pt="${MARGIN}" data-pb="${MARGIN}">` +
        '<div data-h="1000"></div>' +
        '<div style="display: flex"><div id="cell" style="margin-top: 5px" data-h="600"></div><div data-h="1"></div></div>' +
        "</div>"
    );
    await nextFrame();
    await nextFrame();

    expect(document.getElementById("cell")!.getAttribute("data-curri-push")).toBe("5px");
  }, 20000);

  it("keeps a cloned column's padding on every sheet, as the PDF does", async () => {
    const real = window.getComputedStyle.bind(window);
    jest.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
      const style = real(element, pseudo);
      if (element.id !== "column") return style;
      const clone: Record<string, string> = { boxDecorationBreak: "clone", paddingTop: "40px", paddingBottom: "60px" };
      return new Proxy(style, {
        get: (target, key) => (typeof key === "string" && key in clone ? clone[key] : Reflect.get(target, key)),
      });
    });
    // The second entry ends at 1040: inside the page margin (1072.5), past the column's padding (1012.5).
    page(
      `<div class="cv-container" data-pt="${MARGIN}" data-pb="${MARGIN}">` +
        '<div id="column" data-pt="40" data-pb="60">' +
        '<div class="item" data-h="900"></div><div class="item" id="second" data-h="50"></div>' +
        "</div></div>"
    );
    await nextFrame();
    await nextFrame();

    const spacer = document.getElementById("second")!.previousElementSibling as HTMLElement;
    expect(spacer.classList.contains("curri-page-gap")).toBe(true);
    // It lands below the next sheet's margin and the column's top padding.
    expect(parseFloat(spacer.style.height)).toBeCloseTo(SHEET + gap + MARGIN + 40 - 990, 1);
    expect(messages("PAGE_COUNT").at(-1)!.payload).toEqual({ totalPages: 2, settled: true });
  });

  it("keeps a cloned column's borders on every sheet too, as the PDF does", async () => {
    const real = window.getComputedStyle.bind(window);
    jest.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) => {
      const style = real(element, pseudo);
      if (element.id !== "column") return style;
      const clone: Record<string, string> = { boxDecorationBreak: "clone", borderTopWidth: "40px", borderBottomWidth: "60px" };
      return new Proxy(style, {
        get: (target, key) => (typeof key === "string" && key in clone ? clone[key] : Reflect.get(target, key)),
      });
    });
    // As with padding: the second entry ends at 1040, inside the margin (1072.5) but past the border (1012.5).
    page(
      `<div class="cv-container" data-pt="${MARGIN}" data-pb="${MARGIN}">` +
        '<div id="column" data-pt="40" data-pb="60">' +
        '<div class="item" data-h="900"></div><div class="item" id="second" data-h="50"></div>' +
        "</div></div>"
    );
    await nextFrame();
    await nextFrame();

    const spacer = document.getElementById("second")!.previousElementSibling as HTMLElement;
    expect(spacer.classList.contains("curri-page-gap")).toBe(true);
    expect(parseFloat(spacer.style.height)).toBeCloseTo(SHEET + gap + MARGIN + 40 - 990, 1);
    expect(messages("PAGE_COUNT").at(-1)!.payload).toEqual({ totalPages: 2, settled: true });
  });

  it("moves an entry that does not fit to the next sheet, with its heading, and draws the sheets", async () => {
    page(CV('<div class="item"><p data-h="60">A</p><p data-h="60">B</p></div>'));
    await nextFrame();
    await nextFrame();

    // The section moves whole: its heading stays with the entry.
    const spacer = document.getElementById("education")!.previousElementSibling as HTMLElement;
    expect(spacer.classList.contains("curri-page-gap")).toBe(true);
    expect(parseFloat(spacer.style.height)).toBeCloseTo(SHEET + gap + MARGIN - 1010, 1);
    expect(messages("PAGE_COUNT").at(-1)!.payload).toEqual({ totalPages: 2, settled: true });

    const sheets = [...document.querySelectorAll<HTMLElement>(".a4-page > .curri-sheet")];
    expect(sheets.map((sheet) => parseFloat(sheet.style.top))).toEqual([0, expect.closeTo(SHEET + gap, 1)]);
    expect([...document.querySelectorAll(".curri-page-label")].map((label) => label.textContent)).toEqual([
      "Page 1",
      "Page 2",
    ]);
    const band = document.querySelector<HTMLElement>(".curri-page-band")!;
    expect(parseFloat(band.style.top)).toBeCloseTo(SHEET, 1);
    expect(parseFloat(band.style.height)).toBe(gap);
  });

  it("the container spans every sheet, so a corner decoration stays at the corners of the first and last sheet", async () => {
    page(CV('<div class="item"><p data-h="60">A</p><p data-h="60">B</p></div>'));
    await nextFrame();
    await nextFrame();

    const container = document.querySelector<HTMLElement>(".cv-container")!;
    expect(parseFloat(container.style.minHeight)).toBeCloseTo(2 * SHEET + gap, 1);
    expect(container.style.minHeight).toBe(document.querySelector<HTMLElement>(".a4-page")!.style.minHeight);

    // Back on one sheet (a shorter CV): the container's own height again, then one sheet.
    page(`<div class="cv-container" data-pt="${MARGIN}" data-pb="${MARGIN}"><p data-h="300">Short</p></div>`);
    await nextFrame();
    await nextFrame();
    expect(parseFloat(document.querySelector<HTMLElement>(".cv-container")!.style.minHeight)).toBeCloseTo(SHEET, 1);
  });

  it("with entry breaks on, an entry breaks between its lines", async () => {
    document.head.innerHTML = "<style>h2 { break-after: avoid; }</style>";
    page(CV('<div class="entry"><p data-h="20">A</p><p id="second" data-h="20">B</p></div>'));
    await nextFrame();
    await nextFrame();

    const spacer = document.getElementById("second")!.previousElementSibling as HTMLElement;
    expect(spacer.classList.contains("curri-page-gap")).toBe(true);
    expect(parseFloat(spacer.style.height)).toBeCloseTo(SHEET + gap + MARGIN - 1060, 1);
  });

  it("keeps everything on one sheet when it fits", async () => {
    page(`<div class="cv-container" data-pt="${MARGIN}" data-pb="${MARGIN}"><p data-h="300">Short</p></div>`);
    await nextFrame();
    await nextFrame();

    expect(document.querySelectorAll(".curri-page-gap")).toHaveLength(0);
    expect(document.querySelectorAll(".curri-sheet")).toHaveLength(1);
    expect(messages("PAGE_COUNT").at(-1)!.payload).toEqual({ totalPages: 1, settled: true });
  });

  describe("the settled PAGE_COUNT the workspace reveals the page on", () => {
    const fonts = (status: string) =>
      Object.defineProperty(document, "fonts", { configurable: true, value: { status, ready: Promise.resolve(), addEventListener: jest.fn() } });
    afterEach(() => void delete (document as { fonts?: unknown }).fonts);

    it("says the frame is not settled before any content landed", async () => {
      await nextFrame();
      await nextFrame();

      expect(messages("PAGE_COUNT").at(-1)!.payload).toEqual({ totalPages: 1, settled: false });
    });

    it("sends it again once the content landed, though the page count did not change", async () => {
      await nextFrame();
      await nextFrame();
      const before = messages("PAGE_COUNT").length;

      page(`<div class="cv-container"><p data-h="300">Short</p></div>`);
      await nextFrame();
      await nextFrame();

      expect(messages("PAGE_COUNT")).toHaveLength(before + 1);
      expect(messages("PAGE_COUNT").at(-1)!.payload).toEqual({ totalPages: 1, settled: true });
    });

    it("waits for the fonts: nothing settled is sent while they load, and it is sent when they are in", async () => {
      fonts("loading");
      page(`<div class="cv-container"><p data-h="300">Short</p></div>`);
      await nextFrame();
      await nextFrame();
      expect(messages("PAGE_COUNT").every((message) => message.payload.settled !== true)).toBe(true);

      fonts("loaded");
      send("CONTENT_UPDATE", { content: `<div class="cv-container"><p data-h="300">Short</p></div>` });
      await nextFrame();
      await nextFrame();
      expect(messages("PAGE_COUNT").at(-1)!.payload).toEqual({ totalPages: 1, settled: true });
    });
  });

  it("with page breaks hidden, the sheets join with a rule", async () => {
    gap = 0;
    page(CV('<div class="item"><p data-h="60">A</p><p data-h="60">B</p></div>'));
    await nextFrame();
    await nextFrame();

    expect(document.querySelectorAll(".curri-sheet, .curri-page-band, .curri-page-label")).toHaveLength(0);
    const rule = document.querySelector<HTMLElement>(".curri-page-rule")!;
    expect(parseFloat(rule.style.top)).toBeCloseTo(SHEET, 1);
    const pageElement = document.querySelector<HTMLElement>(".a4-page")!;
    expect(parseFloat(pageElement.style.minHeight)).toBeCloseTo(2 * SHEET, 1);
  });
});

describe("pages follow the content's size", () => {
  // The layout size of each block by id (the content's and the entry's), 0 for the rest.
  let heights: Record<string, number> = {};
  /** The observer reports every element it watches, as the browser does when sizes change. */
  const fire = () => resizeCallbacks.forEach((callback) => callback(observed.map((target) => ({ target }))));

  beforeEach(() => {
    heights = { "cv-content": 400, entry: 120 };
    jest.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const element = this as HTMLElement;
      const h = element.style.position === "absolute" ? SHEET_PX : (heights[element.id] ?? 0);
      return { top: 0, bottom: h, height: h, left: 0, right: 0, width: 600, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
    });
    jest.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return heights[this.id] ?? 0;
    });
    jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(600);
    document.body.innerHTML = '<div class="a4-page"><div class="a4-content"><div id="cv-content"></div></div></div>';
  });

  const SHEET_PX = (297 * 96) / 25.4;
  /** Runs `check` with the next frames held, and returns how many were asked for. */
  const framesAskedWhile = (check: () => void) => {
    const frames: unknown[] = [];
    const schedule = jest.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      frames.push(callback);
      return frames.length;
    });
    try {
      check();
    } finally {
      schedule.mockRestore();
    }
    return frames.length;
  };

  it("watches the content once, however often the page is initialised", () => {
    send("INIT", { iframeId: "frame-1", enableInlineEdit: true });
    expect(resizeCallbacks).toHaveLength(1);
    expect(observed.map((element) => element.id)).toEqual(["cv-content"]);
  });

  it("lays the pages out again when the size changes, and not for the size its own layout left", async () => {
    page('<div class="cv-container"><p>Text</p></div>');
    await nextFrame();
    await nextFrame();

    // The report that follows the pagination's own spacers: the size it settled to.
    expect(framesAskedWhile(fire)).toBe(0);

    // Typing (or an image) made the content taller.
    heights["cv-content"] = 460;
    expect(framesAskedWhile(fire)).toBe(1);
  });

  it("after a pass it watches the blocks the pages are laid out from, not the content alone", async () => {
    page('<div class="cv-container" id="container"><section id="section"><p id="entry">Text</p></section></div>');
    await nextFrame();
    await nextFrame();

    expect(observed.map((element) => element.id)).toEqual(["cv-content", "container", "section", "entry"]);
  });

  it("sees a block shrink back though the container spanning every sheet keeps the content's size", async () => {
    page('<div class="cv-container"><section><p id="entry">Text</p></section></div>');
    await nextFrame();
    await nextFrame();

    // The block was tall for a pass and is back to its size: the content's height stays, held by the container.
    heights.entry = 60;
    expect(framesAskedWhile(fire)).toBe(1);
  });

  it("sees a block grow within the last sheet, as typing a line on page 1 does", async () => {
    page('<div class="cv-container"><section><p id="entry">Text</p></section></div>');
    await nextFrame();
    await nextFrame();

    heights.entry = 160;
    expect(framesAskedWhile(fire)).toBe(1);
  });

  it("a block's width alone is no change, the content's width is", async () => {
    page('<div class="cv-container"><section><p id="entry">Text</p></section></div>');
    await nextFrame();
    await nextFrame();

    const width = jest.spyOn(HTMLElement.prototype, "offsetWidth", "get");
    // A template's bar grows wider: its height, and so the pages, stay.
    width.mockImplementation(function (this: HTMLElement) {
      return this.id === "entry" ? 300 : 600;
    });
    expect(framesAskedWhile(fire)).toBe(0);

    // The frame got narrower: the text wraps again.
    width.mockImplementation(function (this: HTMLElement) {
      return this.id === "cv-content" ? 500 : 600;
    });
    expect(framesAskedWhile(fire)).toBe(1);
  });

  it("without ResizeObserver the page still works", () => {
    delete (window as unknown as { ResizeObserver?: unknown }).ResizeObserver;
    expect(() => send("INIT", { iframeId: "frame-1", enableInlineEdit: true })).not.toThrow();
  });
});

describe("fit-to-width zoom", () => {
  const resizeTo = (width: number) => {
    jest.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(width);
    window.dispatchEvent(new Event("resize"));
  };

  it("tells the parent the zoom that fits the sheet to the frame, between 40% and 100%", () => {
    resizeTo(700);
    expect(messages("FIT_ZOOM").at(-1)!.payload).toEqual({ zoom: 0.84 });

    resizeTo(2000);
    expect(messages("FIT_ZOOM").at(-1)!.payload).toEqual({ zoom: 1 });

    resizeTo(200);
    expect(messages("FIT_ZOOM").at(-1)!.payload).toEqual({ zoom: 0.4 });

    const count = messages("FIT_ZOOM").length;
    resizeTo(201);
    expect(messages("FIT_ZOOM")).toHaveLength(count);
  });
});

describe("a line Curri is rewriting", () => {
  const LINES = '<p data-editable data-path="summary">Old summary</p><ul>' + LIST(["Built dashboards"]) + "</ul>";

  // Lines have a size, so a click on one asks the parent to edit it.
  beforeEach(() => {
    const rect = { x: 0, y: 0, top: 0, left: 0, width: 200, height: 18, right: 200, bottom: 18 };
    jest
      .spyOn(Element.prototype, "getBoundingClientRect")
      .mockReturnValue({ ...rect, toJSON: () => rect } as DOMRect);
  });

  it("shimmers and can't be edited while its rewrite runs; other lines still can", () => {
    page(LINES);
    send("REWRITES", { items: [{ path: "summary", status: "pending" }] });

    expect(line("summary").hasAttribute("data-curri-rewriting")).toBe(true);
    expect(line("summary").getAttribute("aria-busy")).toBe("true");
    click(line("summary"));
    send("EDIT_MODE_TOGGLE", { elementId: "summary", enabled: true });
    expect(messages("ELEMENT_CLICK")).toEqual([]);
    expect(messages("EDIT_BLOCKED")).toEqual([]);
    expect(line("summary").contentEditable).not.toBe("true");

    click(line("list.0"));
    expect(messages("ELEMENT_CLICK")).toEqual([expect.objectContaining({ payload: expect.objectContaining({ elementId: "list.0" }) })]);
  });

  it("keeps the shimmer through a content update, and drops it once the parent does", () => {
    page(LINES);
    send("REWRITES", { items: [{ path: "summary", status: "pending" }] });

    page(LINES);
    expect(line("summary").hasAttribute("data-curri-rewriting")).toBe(true);

    send("REWRITES", { items: [] });
    expect(line("summary").hasAttribute("data-curri-rewriting")).toBe(false);
    expect(line("summary").hasAttribute("aria-busy")).toBe(false);
    expect(line("summary").textContent).toBe("Old summary");
  });

  it("shows a failed rewrite at the end of its line with Retry, which asks the parent to run it again", () => {
    page(LINES);
    send("REWRITES", { items: [{ path: "summary", status: "error", message: "Not enough credits to rewrite this line." }] });

    const note = line("summary").querySelector(".curri-rewrite-error")!;
    expect(note.textContent).toBe("Not enough credits to rewrite this line.Retry");
    expect(line("summary").hasAttribute("data-curri-rewriting")).toBe(false);

    click(note.querySelector("button")!);
    expect(messages("REWRITE_ACTION")).toEqual([
      expect.objectContaining({ payload: { path: "summary", action: "retry" } }),
    ]);
    expect(messages("ELEMENT_CLICK")).toEqual([]);

    // Retrying: the note gives way to the shimmer.
    send("REWRITES", { items: [{ path: "summary", status: "pending" }] });
    expect(line("summary").querySelector(".curri-rewrite-error")).toBeNull();
    expect(line("summary").hasAttribute("data-curri-rewriting")).toBe(true);
  });

  it("a failed line edited again loses its note, so the note never becomes its text", () => {
    page(LINES);
    send("REWRITES", { items: [{ path: "summary", status: "error", message: "Curri couldn't rewrite this line." }] });

    click(line("summary"));
    expect(messages("ELEMENT_CLICK")).toHaveLength(1);
    send("EDIT_MODE_TOGGLE", { elementId: "summary", enabled: true });
    expect(line("summary").querySelector(".curri-rewrite-error")).toBeNull();

    keyDown(line("summary"), "Enter");
    expect(messages("EDIT_SAVE")).toEqual([
      expect.objectContaining({ payload: { elementId: "summary", content: "Old summary", unchanged: true } }),
    ]);
  });

  it("announces a failed rewrite's note politely", () => {
    page('<p data-editable data-path="summary">Frontend developer</p>');
    send("REWRITES", { items: [{ path: "summary", status: "error", message: "Curri couldn't rewrite this line." }] });
    const note = document.querySelector(".curri-rewrite-error [aria-live]")!;
    expect(note.getAttribute("aria-live")).toBe("polite");
    expect(note.textContent).toBe("Curri couldn't rewrite this line.");
  });

  it("the shimmer is drawn from the paper's insert colour, and holds still under reduced motion", () => {
    const css = StyleGenerator.generateInlineEditCSS(true);
    const rule = css.slice(css.indexOf("[data-curri-rewriting] {"));
    expect(rule).toMatch(/var\(--curri-ins-bg\)/);
    expect(rule).toMatch(/animation: curri-rewriting/);
    const reduced = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toMatch(/\[data-curri-rewriting\] \{\s*animation: none !important;/);
  });
});

describe("the photo spot", () => {
  const JPEG = "data:image/jpeg;base64,/9j/4AAQ";
  const PLACEHOLDER = "data:image/svg+xml;base64,PHN2Zy8+";
  const photoPage = (src: string) =>
    page(`<p data-editable data-path="summary">Frontend developer</p><img data-editable-image data-path="about_me.photo" src="${src}">`);
  const photo = () => document.querySelector<HTMLImageElement>("[data-editable-image]")!;
  const BOUNDS = { x: 10, y: 20, width: 72, height: 90 };

  beforeEach(() => {
    jest.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      const rect = this.hasAttribute("data-editable-image") ? BOUNDS : { x: 0, y: 0, width: 400, height: 20 };
      return { ...rect, top: rect.y, left: rect.x, right: rect.x + rect.width, bottom: rect.y + rect.height, toJSON: () => rect } as DOMRect;
    });
  });

  it("tells the parent about a click on the user's photo, where it is and that it is a photo", () => {
    photoPage(JPEG);

    click(photo());

    expect(messages("PHOTO_CLICK")).toEqual([expect.objectContaining({ payload: { bounds: BOUNDS, hasPhoto: true } })]);
  });

  it("tells the parent the page holds the placeholder, by its SVG source (a user photo is always a JPEG)", () => {
    photoPage(PLACEHOLDER);

    click(photo());

    expect(messages("PHOTO_CLICK")).toEqual([expect.objectContaining({ payload: { bounds: BOUNDS, hasPhoto: false } })]);
  });

  it("draws the photo as clickable, with the ring of a hovered line", () => {
    photoPage(JPEG);
    const css = StyleGenerator.generateInlineEditCSS(true);

    expect(photo().classList.contains("editable-photo")).toBe(true);
    expect(css).toMatch(/\.editable-photo \{[^}]*cursor: pointer/);
    expect(css).toMatch(/\.editable-photo:hover \{\s*box-shadow: 0 0 0 calc\(2px \/ var\(--curri-zoom, 1\)\) var\(--curri-hover\);/);
    // Not drawn that way when the page is not editable.
    expect(StyleGenerator.generateInlineEditCSS(false)).not.toMatch(/\.editable-photo( \{|:hover)/);
  });

  it("is wired again by every new render, once", () => {
    photoPage(JPEG);
    photoPage(PLACEHOLDER);
    photoPage(JPEG);

    click(photo());

    expect(messages("PHOTO_CLICK")).toHaveLength(1);
    expect(photo().classList.contains("editable-photo")).toBe(true);
  });

  it("does nothing while inline editing is off, as on a template's sample page", () => {
    photoPage(JPEG);
    send("INLINE_EDIT_TOGGLE", { enabled: false });

    click(photo());

    expect(messages("PHOTO_CLICK")).toHaveLength(0);
    expect(photo().classList.contains("editable-photo")).toBe(false);

    send("INLINE_EDIT_TOGGLE", { enabled: true });
    click(photo());
    expect(messages("PHOTO_CLICK")).toHaveLength(1);
  });

  it("never wires the photo of a page that opened with inline editing off", () => {
    send("INIT", { iframeId: "frame-2", enableInlineEdit: false });
    photoPage(JPEG);

    click(photo());

    expect(messages("PHOTO_CLICK")).toHaveLength(0);
    expect(photo().classList.contains("editable-photo")).toBe(false);
  });

  it("reports a click anywhere else on the page so the parent can close its photo toolbar, but not a click on the photo", () => {
    photoPage(JPEG);

    // (Earlier tests' pages keep their document listeners, so count what a click adds, not the total.)
    click(photo());
    expect(messages("PAGE_CLICK")).toHaveLength(0);

    click(line("summary"));
    expect(messages("PAGE_CLICK").length).toBeGreaterThan(0);
  });
});

describe("3D scenes", () => {
  const PNG = "data:image/png;base64,AAAA";
  const PNG_2 = "data:image/png;base64,BBBB==";
  const JPEG_URL = "data:image/jpeg;base64,CCCC";
  const IMG_STYLE = "display:block;width:100%;height:100%;object-fit:contain";
  const spot = (name: string) => document.querySelector<HTMLElement>(`[data-scene="${name}"]`)!;
  const images = (name: string) => spot(name).querySelectorAll("img.cv-scene");
  const scenes = (pictures: Record<string, unknown>) => send("SCENES", { pictures });

  it("puts an img first in an img spot, with the markup the server's render gives", () => {
    page('<div class="cv-container"><div data-scene="cover"><span>text</span></div></div>');

    scenes({ cover: { as: "img", url: PNG } });

    const image = spot("cover").firstElementChild as HTMLImageElement;
    expect(image.tagName).toBe("IMG");
    expect(image.className).toBe("cv-scene");
    expect(image.getAttribute("alt")).toBe("");
    expect(image.getAttribute("src")).toBe(PNG);
    expect(image.getAttribute("style")).toBe(IMG_STYLE);
    expect(spot("cover").children).toHaveLength(2);
    expect(spot("cover").lastElementChild?.tagName).toBe("SPAN");
  });

  it("updates the src of the img it made on a later picture, and never adds a second img", () => {
    page('<div class="cv-container"><div data-scene="cover"></div></div>');
    scenes({ cover: { as: "img", url: PNG } });
    const first = images("cover")[0];

    scenes({ cover: { as: "img", url: JPEG_URL } });
    scenes({ cover: { as: "img", url: PNG_2 } });

    expect(images("cover")).toHaveLength(1);
    expect(images("cover")[0]).toBe(first);
    expect(first.getAttribute("src")).toBe(PNG_2);
  });

  it("sets --scene on a background spot", () => {
    page('<div class="cv-container"><div data-scene="strip"></div></div>');

    scenes({ strip: { as: "background", url: PNG } });

    expect(spot("strip").style.getPropertyValue("--scene")).toBe(`url(${PNG})`);
    expect(spot("strip").querySelector("img")).toBeNull();

    scenes({ strip: { as: "background", url: JPEG_URL } });
    expect(spot("strip").style.getPropertyValue("--scene")).toBe(`url(${JPEG_URL})`);
  });

  it("leaves a background spot alone when the element came with its own style attribute", () => {
    page('<div class="cv-container"><div data-scene="strip" style="color: red"></div></div>');

    scenes({ strip: { as: "background", url: PNG } });

    expect(spot("strip").getAttribute("style")).toBe("color: red");
    expect(spot("strip").style.getPropertyValue("--scene")).toBe("");
  });

  it("does not take its own earlier --scene for the element's own style: it keeps updating it", () => {
    page('<div class="cv-container"><div data-scene="strip"></div></div>');
    scenes({ strip: { as: "background", url: PNG } });

    scenes({ strip: { as: "background", url: PNG_2 } });

    expect(spot("strip").style.getPropertyValue("--scene")).toBe(`url(${PNG_2})`);
  });

  it("ignores a picture whose url is not a png or jpeg data url, and a name the pictures do not have", () => {
    page(
      '<div class="cv-container"><div data-scene="a"></div><div data-scene="b"></div><div data-scene="c"></div><div data-scene="toString"></div><div data-scene="none"></div></div>'
    );

    scenes({
      a: { as: "img", url: "https://example.com/x.png" },
      b: { as: "background", url: "data:image/svg+xml;base64,AAAA" },
      c: { as: "img", url: "data:image/png;base64,AA\")x" },
      toString: { as: "img", url: 5 },
    });

    expect(document.querySelector("img")).toBeNull();
    ["a", "b", "c", "toString", "none"].forEach((name) => expect(spot(name).getAttribute("style")).toBeNull());
    expect(spot("none").innerHTML).toBe("");
  });

  it("leaves the spots without a picture alone while the others get theirs", () => {
    page('<div class="cv-container"><div data-scene="cover"></div><div data-scene="foot"><b>b</b></div></div>');

    scenes({ cover: { as: "img", url: PNG } });

    expect(images("cover")).toHaveLength(1);
    expect(spot("foot").innerHTML).toBe("<b>b</b>");
  });

  it("applies the pictures again after every content update, which replaces the spots", () => {
    page('<div class="cv-container"><div data-scene="cover"></div><div data-scene="strip"></div></div>');
    scenes({ cover: { as: "img", url: PNG }, strip: { as: "background", url: JPEG_URL } });

    page('<div class="cv-container"><p>new text</p><div data-scene="cover"></div><div data-scene="strip"></div></div>');

    expect(images("cover")).toHaveLength(1);
    expect(images("cover")[0].getAttribute("src")).toBe(PNG);
    expect(spot("strip").style.getPropertyValue("--scene")).toBe(`url(${JPEG_URL})`);
  });

  it("applies the pictures that came before the first content update", () => {
    scenes({ cover: { as: "img", url: PNG } });

    page('<div class="cv-container"><div data-scene="cover"></div></div>');

    expect(images("cover")).toHaveLength(1);
  });

  it("takes the pictures of the newest message: a spot the new ones do not name is left as the page has it", () => {
    page('<div class="cv-container"><div data-scene="cover"></div></div>');
    scenes({ cover: { as: "img", url: PNG } });
    scenes({});

    page('<div class="cv-container"><div data-scene="cover"></div></div>');

    expect(images("cover")).toHaveLength(0);
  });

  it("makes an img that is no editable line and has no path", () => {
    page('<div class="cv-container"><div data-scene="cover"></div><p data-editable data-path="summary">Text</p></div>');
    scenes({ cover: { as: "img", url: PNG } });

    expect(images("cover")[0].closest("[data-editable]")).toBeNull();
    expect(images("cover")[0].hasAttribute("data-path")).toBe(false);
  });
});
