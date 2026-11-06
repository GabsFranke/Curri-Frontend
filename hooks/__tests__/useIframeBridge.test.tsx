/**
 * The parent's half of the frame's conversation, against the real controller
 * script: the messages the controller posts are the ones handed to the hook, so
 * a field renamed on either side fails here while each side's own tests pass.
 */
import fs from "fs";
import path from "path";
import React, { useRef } from "react";
import { act, render } from "@testing-library/react";
import { useIframeBridge, type UseIframeBridgeOptions } from "../useIframeBridge";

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

type Message = { type: string; payload: Record<string, unknown>; iframeId?: string };

/** What the frame's window receives from the parent, and what the controller posts to its parent. */
let toFrame: Message[] = [];
let fromController: Message[] = [];
let controllerHandler: (event: MessageEvent) => void;
let controllerListeners: [string, EventListenerOrEventListenerObject][] = [];
const frameWindow = { postMessage: (message: Message) => toFrame.push(message) } as unknown as Window;

const Harness = (props: UseIframeBridgeOptions) => {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  useIframeBridge(iframeRef, props);
  return <iframe ref={iframeRef} title="frame" />;
};

/** The controller sends to its parent: the hook sees it as coming from the frame. */
const deliverToParent = (message: Message) =>
  act(() => {
    window.dispatchEvent(new MessageEvent("message", { data: message, source: frameWindow }));
  });
/** The parent sends to the frame: the controller sees it as coming from its parent. */
const deliverToController = (message: Message) =>
  controllerHandler(new MessageEvent("message", { data: message, source: window.parent }));

const line = (dataPath: string) => document.querySelector<HTMLElement>(`[data-path="${dataPath}"]`)!;

/** Opens the conversation as the page does: the controller is ready, the hook answers with INIT. */
const openFrame = (props: UseIframeBridgeOptions) => {
  render(<Harness onReady={jest.fn()} enableInlineEdit {...props} />);
  deliverToParent({ type: "READY", payload: { timestamp: 1 } });
  const init = toFrame.find((message) => message.type === "INIT")!;
  deliverToController(init);
  deliverToController({
    type: "CONTENT_UPDATE",
    payload: { content: '<p data-editable data-path="summary">Old summary</p>' },
  });
};

beforeEach(() => {
  document.body.innerHTML = '<div id="cv-content"></div>';
  toFrame = [];
  fromController = [];
  jest.spyOn(HTMLIFrameElement.prototype, "contentWindow", "get").mockReturnValue(frameWindow);
  jest.spyOn(window, "postMessage").mockImplementation((message: unknown) => {
    fromController.push(message as Message);
  });
  const addListener = jest.spyOn(window, "addEventListener");
  new Function(source)();
  controllerHandler = addListener.mock.calls.find(([type]) => type === "message")![1] as (event: MessageEvent) => void;
  controllerListeners = addListener.mock.calls.map(([type, listener]) => [type, listener as EventListenerOrEventListenerObject]);
  addListener.mockRestore();
});

afterEach(() => {
  controllerListeners.forEach(([type, listener]) => window.removeEventListener(type, listener));
  jest.restoreAllMocks();
});

describe("useIframeBridge with the controller", () => {
  it("passes the edited line's text from the controller's EDIT_SAVE to onEditSave", () => {
    const onEditSave = jest.fn();
    openFrame({ onEditSave });
    deliverToController({ type: "EDIT_MODE_TOGGLE", payload: { elementId: "summary", enabled: true } });
    line("summary").textContent = "New summary";

    deliverToController({ type: "TRIGGER_SAVE", payload: { elementId: "summary" } });
    const save = fromController.find((message) => message.type === "EDIT_SAVE")!;
    deliverToParent(save);

    expect(onEditSave).toHaveBeenCalledWith("summary", "New summary", false);
  });

  it("passes `unchanged` through when the line was left as it was", () => {
    const onEditSave = jest.fn();
    openFrame({ onEditSave });
    deliverToController({ type: "EDIT_MODE_TOGGLE", payload: { elementId: "summary", enabled: true } });

    deliverToController({ type: "TRIGGER_SAVE", payload: { elementId: "summary" } });
    deliverToParent(fromController.find((message) => message.type === "EDIT_SAVE")!);

    expect(onEditSave).toHaveBeenCalledWith("summary", "Old summary", true);
  });

  it("passes the controller's EDIT_CANCEL (Escape) to onEditCancel", () => {
    const onEditCancel = jest.fn();
    openFrame({ onEditCancel });
    deliverToController({ type: "EDIT_MODE_TOGGLE", payload: { elementId: "summary", enabled: true } });

    line("summary").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    deliverToParent(fromController.find((message) => message.type === "EDIT_CANCEL")!);

    expect(onEditCancel).toHaveBeenCalledWith("summary");
  });

  it("ignores an EDIT_SAVE that does not carry the id the hook gave the frame", () => {
    const onEditSave = jest.fn();
    openFrame({ onEditSave });
    deliverToController({ type: "EDIT_MODE_TOGGLE", payload: { elementId: "summary", enabled: true } });
    deliverToController({ type: "TRIGGER_SAVE", payload: { elementId: "summary" } });
    const save = fromController.find((message) => message.type === "EDIT_SAVE")!;

    deliverToParent({ ...save, iframeId: "another-frame" });

    expect(onEditSave).not.toHaveBeenCalled();
  });
});
