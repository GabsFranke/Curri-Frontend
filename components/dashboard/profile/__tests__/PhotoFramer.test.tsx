import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import PhotoFramer, { FRAME_SAVE_DELAY, framerGeometry } from "../PhotoFramer";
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

/** left, top, width and height of an element positioned in percent, as numbers. */
const box = (element: HTMLElement) => {
  const style = element.style.left ? element.style : getComputedStyle(element);
  return [style.left, style.top, style.width, style.height].map((value) => parseFloat(value));
};
const expectBox = (actual: number[], expected: number[]) => {
  expect(actual).toHaveLength(4);
  actual.forEach((value, index) => expect(value).toBeCloseTo(expected[index], 3));
};
const kept = () => box(screen.getByTestId("photo-kept"));
const oval = () => box(screen.getByTestId("photo-oval"));

const drag = (frame: HTMLElement, from: [number, number], to: [number, number]) => {
  fireEvent.pointerDown(frame, { clientX: from[0], clientY: from[1], button: 0, pointerId: 1 });
  fireEvent.pointerMove(frame, { clientX: to[0], clientY: to[1], pointerId: 1 });
  fireEvent.pointerUp(frame, { clientX: to[0], clientY: to[1], pointerId: 1 });
};
const wait = () =>
  act(() => {
    jest.advanceTimersByTime(FRAME_SAVE_DELAY);
  });

describe("framerGeometry", () => {
  const geometry = (width: number, height: number, x: number, y: number, zoom: number) => framerGeometry(width, height, { x, y, zoom });

  it("fits a portrait photo, keeps the top 76% of it and draws the oval centred on the focus", () => {
    const { image, kept: keptBox, oval: ovalBox } = geometry(600, 800, 0.5, 0.38, 1);

    expectBox(Object.values(image), [12.5, 0, 75, 100]);
    // Half widths 0.5 and 0.38 of the image: the full width and 0.76 of the height.
    expectBox(Object.values(keptBox), [12.5, 0, 75, 76]);
    // 600 x 608 px: s = 600, t = min(600, 486.4) = 486.4. The oval is 486.4 x 600 px, at 0.125% of the frame per pixel.
    expectBox(Object.values(ovalBox), [19.6, 0.5, 60.8, 75]);
  });

  it("fits a landscape photo inside the square", () => {
    const { image, kept: keptBox, oval: ovalBox } = geometry(800, 600, 0.5, 0.5, 1);

    expectBox(Object.values(image), [0, 12.5, 100, 75]);
    expectBox(Object.values(keptBox), [0, 12.5, 100, 75]);
    // 800 x 600 px: s = 600, t = min(800, 480) = 480. The oval is 480 x 600 px at 0.125% per pixel.
    expectBox(Object.values(ovalBox), [20, 12.5, 60, 75]);
  });

  it("halves the kept rectangle and the oval at zoom 2", () => {
    const { image, kept: keptBox, oval: ovalBox } = geometry(600, 800, 0.5, 0.38, 2);

    expectBox(Object.values(image), [12.5, 0, 75, 100]);
    // Half widths 0.25 and 0.19 of the image.
    expectBox(Object.values(keptBox), [31.25, 19, 37.5, 38]);
    // 300 x 304 px: s = 300, t = min(300, 243.2) = 243.2. The oval is 243.2 x 300 px, centred on (50%, 38%).
    expectBox(Object.values(ovalBox), [34.8, 19.25, 30.4, 37.5]);
  });

  it("shrinks the kept rectangle toward an edge", () => {
    const { kept: keptBox, oval: ovalBox } = geometry(600, 800, 0.2, 0.9, 1);

    // Half widths min(0.2, 0.8) = 0.2 and min(0.9, 0.1) = 0.1: 240 x 160 px.
    expectBox(Object.values(keptBox), [12.5, 80, 30, 20]);
    // s = 160, t = min(240, 128) = 128: the oval is 128 x 160 px, centred on (27.5%, 90%).
    expectBox(Object.values(ovalBox), [19.5, 80, 16, 20]);
  });
});

describe("PhotoFramer", () => {
  it("shows the whole photo fitted in the frame, the kept area and the oval", () => {
    const { image } = setup({ width: 600, height: 800 }, { x: 0.5, y: 0.38, zoom: 1 });

    expectBox(box(image), [12.5, 0, 75, 100]);
    expectBox(kept(), [12.5, 0, 75, 76]);
    expectBox(oval(), [19.6, 0.5, 60.8, 75]);
  });

  it("moves the oval and the kept area with the drag, and sends one change for the whole drag", () => {
    const { frame, image, onChange } = setup({ width: 200, height: 200 });
    const before = box(image);

    fireEvent.pointerDown(frame, { clientX: 100, clientY: 100, button: 0, pointerId: 1 });
    fireEvent.pointerMove(frame, { clientX: 120, clientY: 110, pointerId: 1 });
    fireEvent.pointerMove(frame, { clientX: 140, clientY: 120, pointerId: 1 });
    wait();
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(frame, { clientX: 140, clientY: 120, pointerId: 1 });
    expect(onChange).not.toHaveBeenCalled();
    wait();

    // 40px right and 20px down on a 200px wide photo: x rises by 0.2 and y by 0.1.
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ x: 0.7, y: 0.6, zoom: 1 });
    expect(box(image)).toEqual(before);
    expectBox(kept(), [40, 20, 60, 80]); // half widths 0.3 and 0.4
  });

  it("divides a drag by the fitted size of the photo on each axis", () => {
    const { frame, onChange } = setup({ width: 200, height: 400 });

    // The photo is 100px wide and 200px tall in the 200px frame.
    drag(frame, [50, 50], [70, 70]);
    wait();

    expect(onChange).toHaveBeenCalledWith({ x: 0.7, y: 0.6, zoom: 1 });
  });

  it("clamps the focus to 0.05 and 0.95", () => {
    const { frame, onChange } = setup({ width: 200, height: 200 });

    drag(frame, [0, 0], [1000, -1000]);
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

    fireEvent.keyDown(frame, { key: "ArrowUp" });
    wait();
    expect(onChange).toHaveBeenLastCalledWith({ x: 0.5, y: 0.49, zoom: 1 });
    fireEvent.keyDown(frame, { key: "ArrowRight", shiftKey: true });
    wait();
    expect(onChange).toHaveBeenLastCalledWith({ x: 0.55, y: 0.49, zoom: 1 });
    fireEvent.keyDown(frame, { key: "ArrowDown" });
    fireEvent.keyDown(frame, { key: "ArrowLeft" });
    wait();
    expect(onChange).toHaveBeenLastCalledWith({ x: 0.54, y: 0.5, zoom: 1 });
  });

  it("changes the zoom with plus and minus, from 1 to 3", () => {
    const { frame, onChange } = setup({ width: 200, height: 200 }, { x: 0.5, y: 0.5, zoom: 2.98 });

    fireEvent.keyDown(frame, { key: "+" });
    wait();
    expect(onChange).toHaveBeenLastCalledWith({ x: 0.5, y: 0.5, zoom: 3 });
    fireEvent.keyDown(frame, { key: "-" });
    wait();
    expect(onChange).toHaveBeenLastCalledWith({ x: 0.5, y: 0.5, zoom: 2.95 });
  });

  it("sets the zoom from the slider, read as a percentage, and the kept area shrinks", () => {
    const { onChange } = setup({ width: 200, height: 200 });
    const field = screen.getByRole("spinbutton", { name: "Zoom" });
    expect(field).toHaveValue("100");
    expectBox(kept(), [0, 0, 100, 100]);

    fireEvent.change(field, { target: { value: "250" } });
    fireEvent.keyDown(field, { key: "Enter" });
    wait();

    expect(onChange).toHaveBeenCalledWith({ x: 0.5, y: 0.5, zoom: 2.5 });
    expectBox(kept(), [30, 30, 40, 40]); // half width 0.5 / 2.5 = 0.2
  });

  it("goes back to the default framing with Reset", () => {
    const { onChange } = setup({ width: 200, height: 200 }, { x: 0.7, y: 0.6, zoom: 2 });

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    wait();

    expect(onChange).toHaveBeenCalledWith(DEFAULT_PHOTO_FOCUS);
  });

  it("shows the hint and names the keys on the frame", () => {
    const { frame } = setup({ width: 200, height: 200 });

    expect(screen.getByText("Drag the oval onto your face. What's inside it shows on every template.")).toBeInTheDocument();
    expect(frame).toHaveAttribute("tabindex", "0");
    expect(frame).toHaveAttribute("aria-label", expect.stringContaining("Drag the oval"));
    expect(frame).toHaveAttribute("aria-label", expect.stringContaining("arrow keys"));
  });

  it("sends a pending change when it goes away", () => {
    const { frame, onChange, unmount } = setup({ width: 200, height: 200 });

    fireEvent.keyDown(frame, { key: "ArrowRight" });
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
    const { rerender } = setup({ width: 200, height: 200 });

    rerender({ x: 0.25, y: 0.5, zoom: 1 });

    expectBox(kept(), [0, 0, 50, 100]); // half width 0.25
  });

  it("ignores a new framing from outside during a drag and while a change is pending", () => {
    const { frame, rerender } = setup({ width: 200, height: 200 });

    fireEvent.pointerDown(frame, { clientX: 100, clientY: 100, button: 0, pointerId: 1 });
    fireEvent.pointerMove(frame, { clientX: 120, clientY: 100, pointerId: 1 });
    rerender({ x: 0.9, y: 0.5, zoom: 1 });
    expectBox(kept(), [20, 0, 80, 100]); // x is 0.6 from the drag: half width 0.4
    fireEvent.pointerUp(frame, { clientX: 120, clientY: 100, pointerId: 1 });
    rerender({ x: 0.8, y: 0.5, zoom: 1 });
    expectBox(kept(), [20, 0, 80, 100]);
  });
});
