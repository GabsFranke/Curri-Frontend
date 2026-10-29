/**
 * public/iframe-controller.js, the script inside the CV page: edit mode,
 * Escape, Tab and content updates while a line is being edited.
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
  addListener.mockRestore();
  send("INIT", { iframeId: "frame-1", enableInlineEdit: true });
});

afterEach(() => {
  if (messageHandler) window.removeEventListener("message", messageHandler);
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
