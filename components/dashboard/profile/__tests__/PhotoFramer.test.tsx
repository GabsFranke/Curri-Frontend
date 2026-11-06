import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import PhotoFramer, { FRAME_SAVE_DELAY, defaultFocusFor, photoPlacement } from "../PhotoFramer";
import type { PhotoFocus } from "@/lib/api/users";
import { usePhotoStore } from "@/store/photoStore";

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
  usePhotoStore.setState({ framePending: false });
  jest.useFakeTimers();
  // jsdom has no layout: the frame is 200px wide.
  jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: FRAME, height: FRAME * 1.25 } as DOMRect);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const theme = createAppTheme();
const ui = (focus: PhotoFocus, onChange: (focus: PhotoFocus) => unknown, disabled = false) => (
  <ThemeProvider theme={theme}>
    <PhotoFramer original="data:image/jpeg;base64,AAAA" focus={focus} onChange={onChange} disabled={disabled} />
  </ThemeProvider>
);

const PORTRAIT = { width: 600, height: 800 };
const LANDSCAPE = { width: 1600, height: 1000 };

/** Renders and loads the photo at the given natural size. */
function setup(size: { width: number; height: number }, focus: PhotoFocus = { x: 0.5, y: 0.5, zoom: 1 }, disabled = false) {
  const onChange = jest.fn();
  const view = render(ui(focus, onChange, disabled));
  const image = screen.getByTestId("photo-sharp");
  Object.defineProperty(image, "naturalWidth", { value: size.width });
  Object.defineProperty(image, "naturalHeight", { value: size.height });
  fireEvent.load(image);
  const frame = screen.getByRole("group", { name: /Your photo/ });
  return { onChange, frame, image, rerender: (next: PhotoFocus) => view.rerender(ui(next, onChange, disabled)), unmount: view.unmount };
}

/** left, top, width and height of the photo in percent of the frame. */
const placed = (image: HTMLElement) => [image.style.left, image.style.top, image.style.width, image.style.height].map((value) => parseFloat(value));
const expectBox = (actual: number[], expected: number[]) => {
  expect(actual).toHaveLength(4);
  actual.forEach((value, index) => expect(value).toBeCloseTo(expected[index], 3));
};
const lastFocus = (onChange: jest.Mock) => onChange.mock.calls[onChange.mock.calls.length - 1][0] as PhotoFocus;
const expectFocus = (actual: PhotoFocus, expected: PhotoFocus) => {
  expect(actual.x).toBeCloseTo(expected.x, 3);
  expect(actual.y).toBeCloseTo(expected.y, 3);
  expect(actual.zoom).toBeCloseTo(expected.zoom, 3);
};

const pointerDown = (frame: HTMLElement, at: [number, number]) =>
  fireEvent.pointerDown(frame, { clientX: at[0], clientY: at[1], button: 0, pointerId: 1 });
const pointerMove = (frame: HTMLElement, at: [number, number]) => fireEvent.pointerMove(frame, { clientX: at[0], clientY: at[1], pointerId: 1 });
const pointerUp = (frame: HTMLElement, at: [number, number]) => fireEvent.pointerUp(frame, { clientX: at[0], clientY: at[1], pointerId: 1 });
const wait = () =>
  act(() => {
    jest.advanceTimersByTime(FRAME_SAVE_DELAY);
  });

describe("photoPlacement", () => {
  const place = (width: number, height: number, x: number, y: number, zoom: number) => photoPlacement(width, height, { x, y, zoom });

  it("covers the canvas at zoom 1 and centres a 600 by 800 photo", () => {
    const r = place(600, 800, 0.5, 0.5, 1);

    expect(r.width).toBeCloseTo(640, 2);
    expect(r.height).toBeCloseTo(853.33, 2);
    expect(r.left).toBeCloseTo(0, 2);
    expect(r.top).toBeCloseTo(-26.67, 2);
  });

  it("places the point at the canvas centre with no clamp: x 0.2 and y 0 are the numbers of the backend's spec", () => {
    expect(place(600, 800, 0.2, 0.5, 1).left).toBeCloseTo(192, 2);
    expect(place(600, 800, 0.5, 0, 1).top).toBeCloseTo(400, 2);
    expect(place(600, 800, 0.5, 1, 1).top).toBeCloseTo(-453.33, 2);
  });

  it("keeps the photo where the focus puts it at zoom 0.5, even against an edge", () => {
    const r = place(600, 800, 0.5, 0.5, 0.5);

    expect(r.width).toBeCloseTo(320, 2);
    expect(r.height).toBeCloseTo(426.67, 2);
    expect(r.left).toBeCloseTo(160, 2);
    expect(r.top).toBeCloseTo(186.67, 2);
    expect(place(600, 800, 0, 0.5, 0.5).left).toBeCloseTo(320, 2);
    expect(place(600, 800, 1, 0.5, 0.5).left).toBeCloseTo(0, 2);
    expect(place(600, 800, 0.5, 0, 0.5).top).toBeCloseTo(400, 2);
    expect(place(600, 800, 0.5, 1, 0.5).top).toBeCloseTo(-26.67, 2);
  });

  it("places a landscape photo with no clamp", () => {
    const centre = place(1600, 1000, 0.5, 0.5, 1);
    expect(centre.width).toBeCloseTo(1280, 2);
    expect(centre.height).toBeCloseTo(800, 2);
    expect(centre.left).toBeCloseTo(-320, 2);
    expect(centre.top).toBeCloseTo(0, 2);
    expect(place(1600, 1000, 0.25, 0.5, 1).left).toBeCloseTo(0, 2);
    expect(place(1600, 1000, 0, 0.5, 1).left).toBeCloseTo(320, 2);
    expect(place(1600, 1000, 1, 0.5, 1).left).toBeCloseTo(-960, 2);
  });

  it("scales a landscape photo at zoom 0.5 about the focus", () => {
    const r = place(1600, 1000, 0.5, 0.5, 0.5);

    expect(r.width).toBeCloseTo(640, 2);
    expect(r.height).toBeCloseTo(400, 2);
    expect(r.left).toBeCloseTo(0, 2);
    expect(r.top).toBeCloseTo(200, 2);
  });
});

describe("defaultFocusFor", () => {
  it("keeps y at 38% of a tall photo inside the range that leaves no gap", () => {
    expect(defaultFocusFor(600, 800)).toEqual({ x: 0.5, y: 0.46875, zoom: 1 });
    expect(defaultFocusFor(400, 1200).y).toBe(0.38);
  });

  it("centres a photo that does not overfill the canvas in height", () => {
    expect(defaultFocusFor(1600, 1000)).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
  });

  it("starts with the canvas covered", () => {
    const placement = photoPlacement(600, 800, defaultFocusFor(600, 800));

    expect(placement.top).toBeCloseTo(0, 6);
  });
});

describe("PhotoFramer", () => {
  it("places the sharp photo on the 4:5 frame by the formula, over a blurred fill", () => {
    const { image } = setup(PORTRAIT, { x: 0.5, y: 0.5, zoom: 1 });

    expectBox(placed(image), [0, -3.3333, 100, 106.6667]);
    expect(screen.getByTestId("photo-fill").style.objectFit).toBe("cover");
  });

  it("shows the whole photo smaller in the middle when zoomed out", () => {
    const { image } = setup(PORTRAIT, { x: 0.5, y: 0.5, zoom: 0.5 });

    expectBox(placed(image), [25, 23.3333, 50, 53.3333]);
  });

  it("moves the photo down with a drag down, so y falls, and sends one change for the whole drag", () => {
    const { frame, image, onChange } = setup(PORTRAIT);

    pointerDown(frame, [100, 100]);
    pointerMove(frame, [100, 105]);
    pointerMove(frame, [100, 110]);
    wait();
    expect(onChange).not.toHaveBeenCalled();
    pointerUp(frame, [100, 110]);
    expect(onChange).not.toHaveBeenCalled();
    wait();

    // 10px down on a photo 266.67px tall: y falls by 0.0375, with no edge to stop it
    expect(onChange).toHaveBeenCalledTimes(1);
    expectFocus(lastFocus(onChange), { x: 0.5, y: 0.4625, zoom: 1 });
    // y is stored to four places, so the top is within 0.01% of the frame
    const [left, top, width, height] = placed(image);
    expect([left, width, height]).toEqual([0, 100, 106.6667]);
    expect(top).toBeCloseTo(0.66, 1);
  });

  it("moves sideways at 100% on a photo that fits the width: x is free even with no spare width", () => {
    const { frame, image, onChange } = setup(PORTRAIT);

    // The photo is 200px wide in the 200px frame: 20px right moves x down by 0.1
    pointerDown(frame, [100, 100]);
    pointerMove(frame, [120, 100]);
    pointerUp(frame, [120, 100]);
    wait();

    expectFocus(lastFocus(onChange), { x: 0.4, y: 0.5, zoom: 1 });
    expectBox(placed(image), [10, -3.3333, 100, 106.6667]);
  });

  it("has no dead zone when dragging back, however far it went", () => {
    const { frame, onChange } = setup(PORTRAIT);

    pointerDown(frame, [100, 100]);
    pointerMove(frame, [100, 900]); // far down: y stops at 0
    pointerMove(frame, [100, 890]); // back up 10px: y is 0.0375, at once
    pointerUp(frame, [100, 890]);
    wait();

    expectFocus(lastFocus(onChange), { x: 0.5, y: 0.0375, zoom: 1 });
  });

  it("stops x and y at 0 and 1", () => {
    const { frame, onChange } = setup(PORTRAIT);

    pointerDown(frame, [100, 100]);
    pointerMove(frame, [-3000, -3000]);
    pointerUp(frame, [-3000, -3000]);
    wait();
    expectFocus(lastFocus(onChange), { x: 1, y: 1, zoom: 1 });

    pointerDown(frame, [100, 100]);
    pointerMove(frame, [6000, 6000]);
    pointerUp(frame, [6000, 6000]);
    wait();
    expectFocus(lastFocus(onChange), { x: 0, y: 0, zoom: 1 });
  });

  it("moves a landscape photo with the pointer on the x axis", () => {
    const { frame, image, onChange } = setup(LANDSCAPE);

    // The photo is 400px wide in the 200px frame: 40px right moves x down by 0.1
    pointerDown(frame, [100, 100]);
    pointerMove(frame, [140, 100]);
    pointerUp(frame, [140, 100]);
    wait();

    expectFocus(lastFocus(onChange), { x: 0.4, y: 0.5, zoom: 1 });
    expectBox(placed(image), [-30, 0, 200, 100]);
  });

  it("sends nothing for a click that does not move", () => {
    const { frame, onChange } = setup(PORTRAIT);

    pointerDown(frame, [10, 10]);
    pointerUp(frame, [10, 10]);
    wait();

    expect(onChange).not.toHaveBeenCalled();
  });

  it("moves the photo with the arrow keys the way it points, Shift for bigger steps", () => {
    const { frame, onChange } = setup(PORTRAIT);

    fireEvent.keyDown(frame, { key: "ArrowUp" });
    wait();
    expectFocus(lastFocus(onChange), { x: 0.5, y: 0.51, zoom: 1 });
    fireEvent.keyDown(frame, { key: "ArrowDown", shiftKey: true });
    wait();
    expectFocus(lastFocus(onChange), { x: 0.5, y: 0.46, zoom: 1 });
  });

  it("moves a landscape photo left and right with the arrow keys", () => {
    const { frame, onChange } = setup(LANDSCAPE);

    fireEvent.keyDown(frame, { key: "ArrowLeft" });
    wait();
    expectFocus(lastFocus(onChange), { x: 0.51, y: 0.5, zoom: 1 });
    fireEvent.keyDown(frame, { key: "ArrowRight", shiftKey: true });
    wait();
    expectFocus(lastFocus(onChange), { x: 0.46, y: 0.5, zoom: 1 });
  });

  it("changes the zoom with plus and minus, from 0.4 to 3", () => {
    const { frame, onChange } = setup(PORTRAIT, { x: 0.5, y: 0.5, zoom: 2.98 });

    fireEvent.keyDown(frame, { key: "+" });
    wait();
    expect(lastFocus(onChange).zoom).toBe(3);
    fireEvent.keyDown(frame, { key: "-" });
    wait();
    expect(lastFocus(onChange).zoom).toBe(2.95);
  });

  it("stops zooming out at 0.4", () => {
    const { frame, onChange } = setup(PORTRAIT, { x: 0.5, y: 0.5, zoom: 0.42 });

    fireEvent.keyDown(frame, { key: "-" });
    wait();
    expect(lastFocus(onChange).zoom).toBe(0.4);
    onChange.mockClear();
    fireEvent.keyDown(frame, { key: "-" });
    wait();

    expect(onChange).not.toHaveBeenCalled();
  });

  it("sets the zoom from the slider, read as a percentage, down to 40", () => {
    const { onChange, image } = setup(PORTRAIT);
    const field = screen.getByRole("spinbutton", { name: "Zoom" });
    expect(field).toHaveValue("100");

    fireEvent.change(field, { target: { value: "40" } });
    fireEvent.keyDown(field, { key: "Enter" });
    wait();

    expect(lastFocus(onChange)).toEqual({ x: 0.5, y: 0.5, zoom: 0.4 });
    expect(parseFloat(image.style.width)).toBeCloseTo(40, 3);
  });

  describe("centring guides", () => {
    const GUIDE_HIDE_DELAY = 800;
    const guides = () => screen.getByTestId("photo-guides");
    const advance = (ms: number) =>
      act(() => {
        jest.advanceTimersByTime(ms);
      });

    it("are hidden at rest, not exposed to assistive tech and do not take the pointer", () => {
      setup(PORTRAIT);

      expect(guides()).toHaveStyle({ opacity: "0", pointerEvents: "none" });
      expect(guides()).toHaveAttribute("aria-hidden", "true");
    });

    it("show during a drag and stay right after pointer up, then fade out 800 ms after the last change", () => {
      const { frame } = setup(PORTRAIT);

      pointerDown(frame, [100, 100]);
      expect(guides()).toHaveStyle({ opacity: "1" });
      advance(5000);
      pointerMove(frame, [100, 105]);
      expect(guides()).toHaveStyle({ opacity: "1" });
      pointerUp(frame, [100, 105]);
      expect(guides()).toHaveStyle({ opacity: "1" });
      advance(GUIDE_HIDE_DELAY - 1);
      expect(guides()).toHaveStyle({ opacity: "1" });
      advance(1);
      expect(guides()).toHaveStyle({ opacity: "0" });
    });

    it("show after a slider change and hide 800 ms later", () => {
      setup(PORTRAIT);
      const field = screen.getByRole("spinbutton", { name: "Zoom" });

      fireEvent.change(field, { target: { value: "50" } });
      fireEvent.keyDown(field, { key: "Enter" });
      expect(guides()).toHaveStyle({ opacity: "1" });
      advance(GUIDE_HIDE_DELAY);
      expect(guides()).toHaveStyle({ opacity: "0" });
    });

    it("show after a key and restart the 800 ms with each key", () => {
      const { frame } = setup(PORTRAIT);

      fireEvent.keyDown(frame, { key: "ArrowUp" });
      expect(guides()).toHaveStyle({ opacity: "1" });
      advance(500);
      fireEvent.keyDown(frame, { key: "+" });
      advance(500);
      expect(guides()).toHaveStyle({ opacity: "1" });
      advance(300);
      expect(guides()).toHaveStyle({ opacity: "0" });
    });

    it("clear their timer when it goes away", () => {
      const { frame, unmount } = setup(PORTRAIT);

      fireEvent.keyDown(frame, { key: "ArrowUp" });
      unmount();

      expect(jest.getTimerCount()).toBe(0);
    });

    it("do not change the one save for a drag", () => {
      const { frame, onChange } = setup(PORTRAIT);

      pointerDown(frame, [100, 100]);
      pointerMove(frame, [100, 105]);
      pointerMove(frame, [100, 110]);
      pointerUp(frame, [100, 110]);
      advance(5000);

      expect(onChange).toHaveBeenCalledTimes(1);
    });
  });

  it("goes back to defaultFocusFor the photo's natural size with Reset", () => {
    const portrait = setup(PORTRAIT, { x: 0.7, y: 0.6, zoom: 2 });

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    wait();

    expectFocus(lastFocus(portrait.onChange), defaultFocusFor(PORTRAIT.width, PORTRAIT.height));
    expect(lastFocus(portrait.onChange).y).toBeCloseTo(0.46875, 3);
    portrait.unmount();

    const tall = setup({ width: 400, height: 1200 }, { x: 0.7, y: 0.6, zoom: 2 });
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    wait();

    expectFocus(lastFocus(tall.onChange), { x: 0.5, y: 0.38, zoom: 1 });
  });

  it("shows the hint and names the keys on the frame", () => {
    const { frame } = setup(PORTRAIT);

    expect(screen.getByText("Drag to position it. Zoom out to show more.")).toBeInTheDocument();
    expect(frame).toHaveAttribute("tabindex", "0");
    expect(frame).toHaveAttribute("aria-label", expect.stringContaining("Drag it"));
    expect(frame).toHaveAttribute("aria-label", expect.stringContaining("arrow keys"));
  });

  it("sends a pending change when it goes away", () => {
    const { frame, onChange, unmount } = setup(PORTRAIT);

    fireEvent.keyDown(frame, { key: "ArrowUp" });
    expect(onChange).not.toHaveBeenCalled();
    unmount();

    expect(onChange).toHaveBeenCalledTimes(1);
    expectFocus(lastFocus(onChange), { x: 0.5, y: 0.51, zoom: 1 });
  });

  it("sends nothing when it goes away with nothing pending", () => {
    const { onChange, unmount } = setup(PORTRAIT);

    unmount();

    expect(onChange).not.toHaveBeenCalled();
  });

  describe("a click is not a drag", () => {
    it("sends nothing for a movement under 3 px, and the photo stays", () => {
      const { frame, image, onChange } = setup(PORTRAIT);
      const before = [image.style.left, image.style.top];

      pointerDown(frame, [10, 10]);
      pointerMove(frame, [12, 11]);
      pointerUp(frame, [12, 11]);
      wait();

      expect(onChange).not.toHaveBeenCalled();
      expect([image.style.left, image.style.top]).toEqual(before);
      expect(usePhotoStore.getState().framePending).toBe(false);
    });

    it("drags from 3 px on, counted from where the pointer went down", () => {
      const { frame, onChange } = setup(PORTRAIT);

      pointerDown(frame, [10, 10]);
      pointerMove(frame, [12, 10]);
      pointerMove(frame, [13, 10]);
      pointerUp(frame, [13, 10]);
      wait();

      // 3px right on a photo 200px wide: x falls by 0.015
      expectFocus(lastFocus(onChange), { x: 0.485, y: 0.5, zoom: 1 });
    });

    it("sends nothing when a drag ends at the framing it began with: against an edge", () => {
      const { frame, onChange } = setup(PORTRAIT, { x: 0, y: 0, zoom: 1 });

      pointerDown(frame, [100, 100]);
      pointerMove(frame, [140, 140]); // x and y stop at 0
      expect(usePhotoStore.getState().framePending).toBe(true);
      pointerUp(frame, [140, 140]);
      wait();

      expect(onChange).not.toHaveBeenCalled();
      expect(usePhotoStore.getState().framePending).toBe(false);
    });

    it("sends nothing when a drag comes back to where it began", () => {
      const { frame, onChange } = setup(PORTRAIT);

      pointerDown(frame, [100, 100]);
      pointerMove(frame, [120, 100]);
      pointerMove(frame, [100, 100]);
      pointerUp(frame, [100, 100]);
      wait();

      expect(onChange).not.toHaveBeenCalled();
    });
  });

  describe("two fingers", () => {
    const down = (frame: HTMLElement, id: number, at: [number, number]) =>
      fireEvent.pointerDown(frame, { clientX: at[0], clientY: at[1], button: 0, pointerId: id });
    const move = (frame: HTMLElement, id: number, at: [number, number]) =>
      fireEvent.pointerMove(frame, { clientX: at[0], clientY: at[1], pointerId: id });
    const up = (frame: HTMLElement, id: number, at: [number, number]) =>
      fireEvent.pointerUp(frame, { clientX: at[0], clientY: at[1], pointerId: id });

    it("keeps the first finger's drag when a second one comes and goes, and ignores the second", () => {
      const { frame, onChange } = setup(PORTRAIT);

      down(frame, 7, [100, 100]);
      down(frame, 8, [150, 150]);
      move(frame, 8, [150, 400]); // the second finger moves a lot: not the drag
      move(frame, 7, [100, 120]);
      up(frame, 8, [150, 400]); // and its lift does not end the drag
      move(frame, 7, [100, 130]);
      up(frame, 7, [100, 130]);
      wait();

      // 30px down on a photo 266.67px tall: y falls by 0.1125
      expect(onChange).toHaveBeenCalledTimes(1);
      expectFocus(lastFocus(onChange), { x: 0.5, y: 0.3875, zoom: 1 });
    });

    it("starts a new drag after the finger lifts", () => {
      const { frame, onChange } = setup(PORTRAIT);

      down(frame, 7, [100, 100]);
      up(frame, 7, [100, 100]);
      down(frame, 9, [100, 100]);
      move(frame, 9, [120, 100]);
      up(frame, 9, [120, 100]);
      wait();

      expectFocus(lastFocus(onChange), { x: 0.4, y: 0.5, zoom: 1 });
    });
  });

  it.each([
    ["Ctrl", { ctrlKey: true }],
    ["Cmd", { metaKey: true }],
    ["Alt", { altKey: true }],
  ])("leaves a key with %s to the browser: Ctrl and minus does not change the photo zoom", (_name, modifier) => {
    const { frame, onChange } = setup(PORTRAIT);

    const notPrevented = fireEvent.keyDown(frame, { key: "-", ...modifier });
    fireEvent.keyDown(frame, { key: "ArrowUp", ...modifier });
    wait();

    expect(notPrevented).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });

  describe("while it is disabled (the CV is being exported)", () => {
    it("moves nothing by pointer or key, and the zoom and Reset are off", () => {
      const { frame, image, onChange } = setup(PORTRAIT, { x: 0.5, y: 0.5, zoom: 1 }, true);
      const before = [image.style.left, image.style.top];

      pointerDown(frame, [100, 100]);
      pointerMove(frame, [100, 150]);
      pointerUp(frame, [100, 150]);
      fireEvent.keyDown(frame, { key: "ArrowUp" });
      wait();

      expect(onChange).not.toHaveBeenCalled();
      expect([image.style.left, image.style.top]).toEqual(before);
      expect(frame).toHaveAttribute("aria-disabled", "true");
      expect(screen.getByRole("button", { name: "Reset" })).toBeDisabled();
      expect(screen.getByRole("spinbutton", { name: "Zoom" }).closest("[inert]")).not.toBeNull();
    });
  });

  describe("Finalize waits for a framing that has not been sent", () => {
    it("from the first key until the framing goes out", () => {
      const { frame, onChange } = setup(PORTRAIT);

      fireEvent.keyDown(frame, { key: "ArrowUp" });
      expect(usePhotoStore.getState().framePending).toBe(true);
      wait();

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(usePhotoStore.getState().framePending).toBe(false);
    });

    it("during a drag, and until the debounce after it", () => {
      const { frame } = setup(PORTRAIT);

      pointerDown(frame, [100, 100]);
      expect(usePhotoStore.getState().framePending).toBe(false);
      pointerMove(frame, [100, 120]);
      expect(usePhotoStore.getState().framePending).toBe(true);
      pointerUp(frame, [100, 120]);
      expect(usePhotoStore.getState().framePending).toBe(true);
      wait();

      expect(usePhotoStore.getState().framePending).toBe(false);
    });

    it("also when the framer goes away with a change pending", () => {
      const { frame, unmount } = setup(PORTRAIT);

      fireEvent.keyDown(frame, { key: "ArrowUp" });
      unmount();

      expect(usePhotoStore.getState().framePending).toBe(false);
    });
  });

  describe("a save on its way", () => {
    const deferred = () => {
      let resolve!: (failure: string | null) => void;
      const promise = new Promise<string | null>((done) => {
        resolve = done;
      });
      return { promise, resolve };
    };
    const settle = async (resolve: () => void) => {
      await act(async () => {
        resolve();
        await Promise.resolve();
      });
    };

    it("does not snap back to the first stored framing while the second is still being saved", async () => {
      const { frame, image, onChange, rerender } = setup(PORTRAIT);
      const first = deferred();
      onChange.mockReturnValueOnce(first.promise).mockReturnValueOnce(Promise.resolve(null));

      fireEvent.keyDown(frame, { key: "ArrowUp" });
      wait();
      fireEvent.keyDown(frame, { key: "ArrowUp" });
      wait();
      const second = [image.style.left, image.style.top];
      expect(onChange).toHaveBeenCalledTimes(2);

      // The first framing is stored and read back while the second is on its way.
      rerender({ x: 0.5, y: 0.51, zoom: 1 });
      expect([image.style.left, image.style.top]).toEqual(second);

      rerender({ x: 0.5, y: 0.52, zoom: 1 });
      await settle(() => first.resolve(null));
      expect([image.style.left, image.style.top]).toEqual(second);
    });

    it("goes back to the stored framing when the save fails", async () => {
      const { frame, image, onChange } = setup(PORTRAIT);
      const save = deferred();
      onChange.mockReturnValueOnce(save.promise);
      const stored = [image.style.left, image.style.top];

      fireEvent.keyDown(frame, { key: "ArrowUp" });
      wait();
      expect([image.style.left, image.style.top]).not.toEqual(stored);

      await settle(() => save.resolve("Could not save the framing. Try again."));

      expect([image.style.left, image.style.top]).toEqual(stored);
    });

    it("keeps a change made after the save while it settles", async () => {
      const { frame, image, onChange } = setup(PORTRAIT);
      const save = deferred();
      onChange.mockReturnValueOnce(save.promise);

      fireEvent.keyDown(frame, { key: "ArrowUp" });
      wait();
      fireEvent.keyDown(frame, { key: "ArrowUp" });
      const typed = [image.style.left, image.style.top];

      await settle(() => save.resolve("Could not save the framing. Try again."));

      expect([image.style.left, image.style.top]).toEqual(typed);
    });
  });

  it("follows a new framing from outside while idle", () => {
    const { rerender, image } = setup(PORTRAIT);

    rerender({ x: 0.5, y: 0.5, zoom: 0.5 });

    expectBox(placed(image), [25, 23.3333, 50, 53.3333]);
  });

  it("ignores a new framing from outside during a drag and while a change is pending", () => {
    const { frame, rerender, image } = setup(LANDSCAPE);

    pointerDown(frame, [100, 100]);
    pointerMove(frame, [140, 100]);
    rerender({ x: 0.9, y: 0.5, zoom: 1 });
    expectBox(placed(image), [-30, 0, 200, 100]);
    pointerUp(frame, [140, 100]);
    rerender({ x: 0.8, y: 0.5, zoom: 1 });
    expectBox(placed(image), [-30, 0, 200, 100]);
  });
});
