import React from "react";
import { act, fireEvent, render as rtlRender, screen } from "@testing-library/react";
import { Button } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import Toast, { TOAST_DURATION_MS, TOAST_PROBLEM_DURATION_MS, ToastViewport } from "../Toast";

/** The app theme (its tokens) around every render, as in the app. */
const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

describe("Toast", () => {
  // jsdom's document has focus only once an element was focused: the window is in front here.
  let hasFocus: jest.SpyInstance;
  beforeEach(() => {
    jest.useFakeTimers();
    hasFocus = jest.spyOn(document, "hasFocus").mockReturnValue(true);
  });
  afterEach(() => {
    hasFocus.mockRestore();
    jest.useRealTimers();
  });

  const advance = (ms: number) => act(() => jest.advanceTimersByTime(ms));

  it("closes by itself after its time, longer for a warning or an error", () => {
    const onInfoClose = jest.fn();
    const onWarningClose = jest.fn();
    render(
      <>
        <Toast severity="info" onClose={onInfoClose}>
          Added.
        </Toast>
        <Toast severity="warning" onClose={onWarningClose}>
          Not saved yet.
        </Toast>
      </>
    );
    advance(TOAST_DURATION_MS - 1);
    expect(onInfoClose).not.toHaveBeenCalled();
    advance(1);
    expect(onInfoClose).toHaveBeenCalledWith("timeout");
    expect(onWarningClose).not.toHaveBeenCalled();
    advance(TOAST_PROBLEM_DURATION_MS - TOAST_DURATION_MS);
    expect(onWarningClose).toHaveBeenCalledWith("timeout");
  });

  it("stays while it has buttons, and closes from its Close", () => {
    const onClose = jest.fn();
    render(
      <Toast severity="error" onClose={onClose} action={<Button>Try again</Button>}>
        Could not build.
      </Toast>
    );
    advance(10 * TOAST_PROBLEM_DURATION_MS);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalledWith("close");
  });

  it("waits while hovered, then gets its full time again", () => {
    const onClose = jest.fn();
    render(
      <Toast severity="success" onClose={onClose}>
        Scored 3 jobs.
      </Toast>
    );
    advance(TOAST_DURATION_MS - 100);
    fireEvent.mouseEnter(screen.getByRole("alert").parentElement as HTMLElement);
    advance(2 * TOAST_DURATION_MS);
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.mouseLeave(screen.getByRole("alert").parentElement as HTMLElement);
    advance(TOAST_DURATION_MS - 1);
    expect(onClose).not.toHaveBeenCalled();
    advance(1);
    expect(onClose).toHaveBeenCalledWith("timeout");
  });

  it("waits while the window is in the background", () => {
    const onClose = jest.fn();
    render(
      <Toast severity="info" onClose={onClose}>
        Search finished.
      </Toast>
    );
    act(() => {
      window.dispatchEvent(new Event("blur"));
    });
    advance(2 * TOAST_DURATION_MS);
    expect(onClose).not.toHaveBeenCalled();

    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    advance(TOAST_DURATION_MS);
    expect(onClose).toHaveBeenCalledWith("timeout");
  });

  it("waits when it appears while the window is not in front, until the window comes back", () => {
    hasFocus.mockReturnValue(false);
    const onClose = jest.fn();
    render(
      <Toast severity="success" onClose={onClose}>
        Scored 3 jobs.
      </Toast>
    );
    advance(5 * TOAST_DURATION_MS);
    expect(onClose).not.toHaveBeenCalled();

    hasFocus.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    advance(TOAST_DURATION_MS);
    expect(onClose).toHaveBeenCalledWith("timeout");
  });

  it("moves focus to Close when the focused button in it goes away, and runs its time again once focus leaves", () => {
    const onClose = jest.fn();
    const view = (withAction: boolean) => (
      <Toast severity="warning" onClose={onClose} action={withAction ? <Button>Try again</Button> : undefined}>
        Could not update the list.
      </Toast>
    );
    const { rerender } = render(view(true));
    act(() => screen.getByRole("button", { name: "Try again" }).focus());

    // The retry is no longer offered: focus stays on the toast, not the page, and the toast waits while it has it.
    rerender(view(false));
    const close = screen.getByRole("button", { name: "Close" });
    expect(close).toHaveFocus();
    advance(2 * TOAST_PROBLEM_DURATION_MS);
    expect(onClose).not.toHaveBeenCalled();

    // Focus leaves: the toast closes by itself after all.
    act(() => close.blur());
    advance(TOAST_PROBLEM_DURATION_MS);
    expect(onClose).toHaveBeenCalledWith("timeout");
  });

  it("leaves focus where it is when a button goes away that did not have it", () => {
    const view = (withAction: boolean) => (
      <>
        <button type="button">Elsewhere</button>
        <Toast severity="success" onClose={jest.fn()} action={withAction ? <Button>Undo</Button> : undefined}>
          Your search is ready.
        </Toast>
      </>
    );
    const { rerender } = render(view(true));
    act(() => screen.getByRole("button", { name: "Elsewhere" }).focus());

    rerender(view(false));
    expect(screen.getByRole("button", { name: "Elsewhere" })).toHaveFocus();
  });

  it("takes a tap for a tap, not a hover that keeps it", () => {
    const onClose = jest.fn();
    render(
      <Toast severity="info" onClose={onClose}>
        Added.
      </Toast>
    );
    const box = screen.getByRole("alert").parentElement as HTMLElement;
    // A tap: the touch, then the mouse events the browser emulates (no mouseleave).
    fireEvent.touchStart(box);
    fireEvent.mouseEnter(box);
    advance(TOAST_DURATION_MS);
    expect(onClose).toHaveBeenCalledWith("timeout");
  });

  it("shows in the viewport's stack, out of the page's layout, page notices under the top layer", () => {
    render(
      <ToastViewport>
        <div data-testid="page">
          <Toast severity="info" onClose={jest.fn()}>
            Added.
          </Toast>
          <Toast layer="top" severity="success" onClose={jest.fn()}>
            Search saved
          </Toast>
        </div>
      </ToastViewport>
    );
    const [added, saved] = screen.getAllByRole("alert");
    expect(added).toHaveTextContent("Added.");
    expect(saved).toHaveTextContent("Search saved");
    expect(screen.getByTestId("page")).not.toContainElement(added);
    expect(screen.getByTestId("page")).not.toContainElement(saved);

    const region = screen.getByRole("region", { name: "Notifications" });
    const [pageLayer, topLayer] = Array.from(region.children);
    expect(pageLayer).toContainElement(added);
    expect(topLayer).toContainElement(saved);
  });

  it("has the plain snackbar look without a severity", () => {
    render(
      <Toast onClose={jest.fn()} action={<Button>Undo</Button>}>
        Hidden &quot;Frontend engineer&quot;
      </Toast>
    );
    expect(screen.getByRole("alert")).toHaveClass("MuiSnackbarContent-root");
    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
  });
});
