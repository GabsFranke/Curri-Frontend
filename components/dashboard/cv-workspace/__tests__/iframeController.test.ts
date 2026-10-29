/**
 * public/iframe-controller.js, the script inside the CV page: edit mode,
 * Escape, Tab and content updates while a line is being edited; Curri's
 * changes drawn inside their lines; the writing state; the pages and the
 * fit-to-width zoom.
 */
import fs from "fs";
import path from "path";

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

let messageHandler: ((event: MessageEvent) => void) | null = null;
let listeners: [string, EventListenerOrEventListenerObject][] = [];
let sent: { type: string; payload: Record<string, unknown> }[] = [];

/** A message from the parent to the page. */
const send = (type: string, payload: Record<string, unknown>) =>
  messageHandler?.(new MessageEvent("message", { data: { type, payload }, origin: window.origin }));

const page = (html: string) => send("CONTENT_UPDATE", { content: html });
const line = (dataPath: string) => document.querySelector<HTMLElement>(`[data-path="${dataPath}"]`)!;
const keyDown = (element: HTMLElement, key: string) =>
  element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
const caretAtEnd = (element: HTMLElement) => {
  const range = window.getSelection()!.getRangeAt(0);
  return range.collapsed && range.endContainer === element && range.endOffset === element.childNodes.length;
};

const LIST = (items: string[]) =>
  items.map((text, index) => `<li data-editable data-path="list.${index}">${text}</li>`).join("");

beforeEach(() => {
  document.body.innerHTML = '<div id="cv-content"></div>';
  sent = [];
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
  listeners.forEach(([type, listener]) => window.removeEventListener(type, listener));
  jest.restoreAllMocks();
});

describe("iframe controller", () => {
  it("keeps the typed text and puts the caret at the end when an update leaves the line at its path", () => {
    page(`<ul>${LIST(["Built dashboards", "Led the migration"])}</ul>`);
    send("EDIT_MODE_TOGGLE", { elementId: "list.1", enabled: true });
    line("list.1").textContent = "Led the migration to React";

    page(`<p data-editable data-path="summary">New summary</p><ul>${LIST(["Built dashboards", "Led the migration"])}</ul>`);

    expect(line("list.1").contentEditable).toBe("true");
    expect(line("list.1").textContent).toBe("Led the migration to React");
    expect(caretAtEnd(line("list.1"))).toBe(true);
    expect(sent.some((message) => message.type === "EDIT_CANCEL")).toBe(false);
  });

  it("ends the edit when an update puts another line at the edited path", () => {
    page(`<ul>${LIST(["Built dashboards", "Led the migration"])}</ul>`);
    send("EDIT_MODE_TOGGLE", { elementId: "list.1", enabled: true });
    line("list.1").textContent = "Led the migration to React";

    // Curri inserted a bullet before the edited one.
    page(`<ul>${LIST(["Built dashboards", "Cut load time by 40%", "Led the migration"])}</ul>`);

    expect(line("list.1").contentEditable).not.toBe("true");
    expect(line("list.1").textContent).toBe("Cut load time by 40%");
    expect(sent).toContainEqual(expect.objectContaining({ type: "EDIT_CANCEL", payload: { elementId: "list.1" } }));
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
const messages = (type: string) => sent.filter((message) => message.type === type);

describe("Curri's changes on the page", () => {
  const SUMMARY = '<p data-editable data-path="summary">New <b>summary</b></p>';

  it("draws a rewrite inside its line: the old text struck, the new text marked, then Accept and Undo", () => {
    page(SUMMARY);
    send("SUGGESTIONS", { items: [{ path: "summary", before: "<p>Old summary</p>" }], canUndo: true });

    const summary = line("summary");
    expect(summary.hasAttribute("data-curri-pending")).toBe(true);
    expect(summary.querySelector("del.curri-del")!.textContent).toBe("Old summary");
    expect(summary.querySelector("ins.curri-ins")!.innerHTML).toBe("New <b>summary</b>");
    expect([...summary.querySelectorAll(".curri-review button")].map((button) => button.textContent)).toEqual([
      "Accept",
      "Undo",
    ]);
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
    expect(undo.disabled).toBe(true);
    expect(undo.title).toBe("Undo is available when Curri finishes");

    page(`${SUMMARY}<p data-editable data-path="headline">Engineer</p>`);
    expect(line("summary").querySelector("del")!.textContent).toBe("Old summary");

    send("SUGGESTIONS", { items: [{ path: "summary", before: "Old summary" }], canUndo: true });
    expect(line("summary").querySelector<HTMLButtonElement>(".curri-undo")!.disabled).toBe(false);
  });

  it("Accept all (the list emptied by the parent) folds the changes away", () => {
    page(SUMMARY);
    send("SUGGESTIONS", { items: [{ path: "summary", before: "Old summary" }], canUndo: true });

    send("SUGGESTIONS", { items: [], canUndo: true });

    expect(line("summary").innerHTML).toBe("New <b>summary</b>");
    expect(messages("SUGGESTION_ACTION")).toEqual([]);
  });
});

describe("while Curri writes the CV", () => {
  const SECTION = (key: string, text: string) =>
    `<section class="cv-section"><h2 data-editable data-path="section_metadata.${key}.title">${key}</h2>` +
    `<p data-editable data-path="${key}">${text}</p></section>`;
  const CV = (sections: string) => `<div class="cv-container">${sections}</div>`;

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

  it("each section Curri writes fades in, and its keywords sweep in", () => {
    jest.useFakeTimers();
    try {
      page(CV(SECTION("summary", "Frontend developer")));
      send("WRITING", { active: true, keywords: ["React", "TypeScript"] });

      page(CV(SECTION("summary", "Frontend developer") + SECTION("experience", "Built React and TypeScript apps")));

      const [summary, experience] = document.querySelectorAll("section");
      expect(summary.classList.contains("curri-reveal")).toBe(false);
      expect(experience.classList.contains("curri-reveal")).toBe(true);
      const marks = [...experience.querySelectorAll("mark.curri-kw")];
      expect(marks.map((mark) => mark.textContent)).toEqual(["React", "TypeScript"]);
      expect(marks.every((mark) => !mark.classList.contains("curri-hit"))).toBe(true);
      jest.advanceTimersByTime(60);
      expect(marks.every((mark) => mark.classList.contains("curri-hit"))).toBe(true);
      expect(line("experience").textContent).toBe("Built React and TypeScript apps");

      // The marks stay, without the sweep, on the next update.
      send("WRITING", { active: false, keywords: ["React"] });
      page(CV(SECTION("summary", "React developer")));
      expect(document.querySelector("section")!.classList.contains("curri-reveal")).toBe(false);
      expect(document.querySelector("mark.curri-kw.curri-hit")!.textContent).toBe("React");
    } finally {
      jest.useRealTimers();
    }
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

  it("moves an entry that does not fit to the next sheet, with its heading, and draws the sheets", async () => {
    page(CV('<div class="item"><p data-h="60">A</p><p data-h="60">B</p></div>'));
    await nextFrame();
    await nextFrame();

    // The section moves whole: its heading stays with the entry.
    const spacer = document.getElementById("education")!.previousElementSibling as HTMLElement;
    expect(spacer.classList.contains("curri-page-gap")).toBe(true);
    expect(parseFloat(spacer.style.height)).toBeCloseTo(SHEET + gap + MARGIN - 1010, 1);
    expect(messages("PAGE_COUNT").at(-1)!.payload).toEqual({ totalPages: 2 });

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
    expect(messages("PAGE_COUNT").at(-1)!.payload).toEqual({ totalPages: 1 });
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
