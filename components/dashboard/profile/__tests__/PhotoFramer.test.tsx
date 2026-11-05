import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import PhotoFramer, { FRAME_SAVE_DELAY } from "../PhotoFramer";
import { DEFAULT_PHOTO_FOCUS, type PhotoFocus } from "@/lib/api/users";

const FRAME = 200;

// jsdom has no PointerEvent: this one carries the button, the position and the pointer id.
class TestPointerEvent extends MouseEvent {
  pointerId: number;
  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerId = init.pointerId ?? 0;
  }
}
beforeAll(() => {
  Object.defineProperty(window, "PointerEvent", { value: TestPointerEvent, configurable: true, writable: true });
});

beforeEach(() => {
  jest.useFakeTimers();
  // jsdom has no layout: the frame is 200px wide.
  jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: FRAME, height: FRAME } as DOMRect);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const theme = createAppTheme();
const ui = (focus: PhotoFocus, onChange: (focus: PhotoFocus) => void) => (
  <ThemeProvider theme={theme}>
    <PhotoFramer original="data:image/jpeg;base64,AAAA" focus={focus} onChange={onChange} />
  </ThemeProvider>
);

/** Renders and loads the photo at the given natural size. */
function setup(size: { width: number; height: number }, focus: PhotoFocus = { x: 0.5, y: 0.5, zoom: 1 }) {
  const onChange = jest.fn();
  const view = render(ui(focus, onChange));
  const image = view.container.querySelector("img")!;
  Object.defineProperty(image, "naturalWidth", { value: size.width });
  Object.defineProperty(image, "naturalHeight", { value: size.height });
  fireEvent.load(image);
  const frame = screen.getByRole("group", { name: /Your photo/ });
  return { onChange, frame, image, rerender: (next: PhotoFocus) => view.rerender(ui(next, onChange)), unmount: view.unmount };
}

const drag = (frame: HTMLElement, from: [number, number], to: [number, number]) => {
  fireEvent.pointerDown(frame, { clientX: from[0], clientY: from[1], button: 0, pointerId: 1 });
  fireEvent.pointerMove(frame, { clientX: to[0], clientY: to[1], pointerId: 1 });
  fireEvent.pointerUp(frame, { clientX: to[0], clientY: to[1], pointerId: 1 });
};
const wait = () =>
  act(() => {
    jest.advanceTimersByTime(FRAME_SAVE_DELAY);
  });

describe("PhotoFramer", () => {
  it("places a landscape photo: its short side fills the frame, the chosen point in the middle", () => {
    const { image } = setup({ width: 400, height: 200 }, { x: 0.25, y: 0.5, zoom: 2 });

    // scale = frame / short side * zoom: the image is 400 * scale wide, as a share of the frame.
    expect(image.style.width).toBe("400%");
    expect(image.style.height).toBe("200%");
    expect(image.style.left).toBe("-50%"); // 50% - 0.25 * 400%
    expect(image.style.top).toBe("-50%"); // 50% - 0.5 * 200%
  });

  it("places a portrait photo the same way", () => {
    const { image } = setup({ width: 200, height: 400 }, { x: 0.5, y: 0.38, zoom: 1 });

    expect(image.style.width).toBe("100%");
    expect(image.style.height).toBe("200%");
    expect(image.style.left).toBe("0%");
    expect(image.style.top).toBe("-26%"); // 50% - 0.38 * 200%
  });

  it("moves the chosen point against the drag, and sends one change for the whole drag", () => {
    const { frame, onChange } = setup({ width: 200, height: 200 });

    fireEvent.pointerDown(frame, { clientX: 100, clientY: 100, button: 0, pointerId: 1 });
    fireEvent.pointerMove(frame, { clientX: 120, clientY: 110, pointerId: 1 });
    fireEvent.pointerMove(frame, { clientX: 140, clientY: 120, pointerId: 1 });
    wait();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(frame, { clientX: 140, clientY: 120, pointerId: 1 });
    expect(onChange).not.toHaveBeenCalled();
    wait();

    // 40px right on a 200px frame at scale 1 is 0.2 of the photo: the point goes left by 0.2.
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ x: 0.3, y: 0.4, zoom: 1 });
  });

  it("clamps the point to 0.05 and 0.95", () => {
    const { frame, onChange } = setup({ width: 200, height: 200 });

    drag(frame, [0, 0], [-1000, 1000]);
    wait();

    expect(onChange).toHaveBeenCalledWith({ x: 0.95, y: 0.05, zoom: 1 });
  });

  it("sends nothing for a click that does not move", () => {
    const { frame, onChange } = setup({ width: 200, height: 200 });

    fireEvent.pointerDown(frame, { clientX: 10, clientY: 10, button: 0, pointerId: 1 });
    fireEvent.pointerUp(frame, { clientX: 10, clientY: 10, pointerId: 1 });
    wait();

    expect(onChange).not.toHaveBeenCalled();
  });

  it("moves with the arrow keys, Shift for bigger steps", () => {
    const { frame, onChange } = setup({ width: 200, height: 200 });

    fireEvent.keyDown(frame, { key: "ArrowLeft" });
    wait();
    expect(onChange).toHaveBeenLastCalledWith({ x: 0.51, y: 0.5, zoom: 1 });
    fireEvent.keyDown(frame, { key: "ArrowDown", shiftKey: true });
    wait();
    expect(onChange).toHaveBeenLastCalledWith({ x: 0.51, y: 0.45, zoom: 1 });
    fireEvent.keyDown(frame, { key: "ArrowRight" });
    fireEvent.keyDown(frame, { key: "ArrowUp" });
    wait();
    expect(onChange).toHaveBeenLastCalledWith({ x: 0.5, y: 0.46, zoom: 1 });
  });

  it("changes the size with plus and minus, from 1 to 3", () => {
    const { frame, onChange } = setup({ width: 200, height: 200 }, { x: 0.5, y: 0.5, zoom: 2.98 });

    fireEvent.keyDown(frame, { key: "+" });
    wait();
    expect(onChange).toHaveBeenLastCalledWith({ x: 0.5, y: 0.5, zoom: 3 });
    fireEvent.keyDown(frame, { key: "-" });
    wait();
    expect(onChange).toHaveBeenLastCalledWith({ x: 0.5, y: 0.5, zoom: 2.95 });
  });

  it("sets the size from the slider, read as a percentage", () => {
    const { onChange } = setup({ width: 200, height: 200 });
    const field = screen.getByRole("spinbutton", { name: "Size" });
    expect(field).toHaveValue("100");

    fireEvent.change(field, { target: { value: "250" } });
    fireEvent.keyDown(field, { key: "Enter" });
    wait();

    expect(onChange).toHaveBeenCalledWith({ x: 0.5, y: 0.5, zoom: 2.5 });
  });

  it("goes back to the default framing with Reset", () => {
    const { onChange } = setup({ width: 200, height: 200 }, { x: 0.7, y: 0.6, zoom: 2 });

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    wait();

    expect(onChange).toHaveBeenCalledWith(DEFAULT_PHOTO_FOCUS);
  });

  it("shows the hint and names the keys on the frame", () => {
    const { frame } = setup({ width: 200, height: 200 });

    expect(screen.getByText("Keep your face inside the oval, so every shape shows it.")).toBeInTheDocument();
    expect(frame).toHaveAttribute("tabindex", "0");
    expect(frame).toHaveAttribute("aria-label", expect.stringContaining("arrow keys"));
  });

  it("sends a pending change when it goes away", () => {
    const { frame, onChange, unmount } = setup({ width: 200, height: 200 });

    fireEvent.keyDown(frame, { key: "ArrowLeft" });
    expect(onChange).not.toHaveBeenCalled();
    unmount();

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ x: 0.51, y: 0.5, zoom: 1 });
  });

  it("sends nothing when it goes away with nothing pending", () => {
    const { onChange, unmount } = setup({ width: 200, height: 200 });

    unmount();

    expect(onChange).not.toHaveBeenCalled();
  });

  it("follows a new framing from outside while idle", () => {
    const { image, rerender } = setup({ width: 200, height: 200 });

    rerender({ x: 0.25, y: 0.5, zoom: 1 });

    expect(image.style.left).toBe("25%"); // 50% - 0.25 * 100%
  });

  it("ignores a new framing from outside during a drag and while a change is pending", () => {
    const { frame, image, rerender } = setup({ width: 200, height: 200 });

    fireEvent.pointerDown(frame, { clientX: 100, clientY: 100, button: 0, pointerId: 1 });
    fireEvent.pointerMove(frame, { clientX: 120, clientY: 100, pointerId: 1 });
    rerender({ x: 0.9, y: 0.5, zoom: 1 });
    expect(image.style.left).toBe("10%"); // x is 0.4 from the drag: 50% - 0.4 * 100%
    fireEvent.pointerUp(frame, { clientX: 120, clientY: 100, pointerId: 1 });
    rerender({ x: 0.8, y: 0.5, zoom: 1 });
    expect(image.style.left).toBe("10%");
  });
});
