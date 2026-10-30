import React, { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import SidePanel, { SIDE_PANEL_WIDTH, useRememberedOpen, type SidePanelProps } from "../SidePanel";

const theme = createAppTheme();

/** The ResizeObserver callbacks of the page, to report a container width by hand. */
let observers: Array<(width: number) => void> = [];
const originalResizeObserver = global.ResizeObserver;

/** The container is `width` wide from the first measure. */
const stubContainerWidth = (width: number) => {
  global.ResizeObserver = jest.fn().mockImplementation((callback: ResizeObserverCallback) => ({
    observe: () => {
      const report = (next: number) =>
        callback([{ contentRect: { width: next } } as ResizeObserverEntry], {} as ResizeObserver);
      observers.push(report);
      report(width);
    },
    unobserve: jest.fn(),
    disconnect: jest.fn(),
  }));
};

beforeEach(() => {
  observers = [];
  window.localStorage.clear();
});

afterEach(() => {
  global.ResizeObserver = originalResizeObserver;
  jest.restoreAllMocks();
});

type HarnessProps = Partial<Omit<SidePanelProps, "children" | "panel" | "open" | "onOpenChange">> & {
  startOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
};

function Harness({ startOpen = true, onOpenChange, ...props }: HarnessProps) {
  const [open, setOpen] = useState(startOpen);
  return (
    <ThemeProvider theme={theme}>
      <SidePanel
        id="panel"
        label="Side"
        name="side panel"
        dockedMinWidth={900}
        {...props}
        open={open}
        onOpenChange={(next) => {
          onOpenChange?.(next);
          setOpen(next);
        }}
        panel={({ docked }) => (
          <div>
            <button type="button">inside</button>
            <span>{docked ? "docked" : "floating"}</span>
          </div>
        )}
      >
        <p>page</p>
      </SidePanel>
    </ThemeProvider>
  );
}

describe("SidePanel", () => {
  it("docks while its container is at least the minimum width, and floats below it", () => {
    stubContainerWidth(900);
    render(<Harness />);
    expect(screen.getByRole("region", { name: "Side" })).toHaveTextContent("docked");
    expect(screen.getByRole("region", { name: "Side" })).toHaveStyle({ width: `${SIDE_PANEL_WIDTH}px` });

    act(() => observers.forEach((report) => report(899)));
    expect(screen.getByRole("region", { name: "Side" })).toHaveTextContent("floating");
    act(() => observers.forEach((report) => report(1200)));
    expect(screen.getByRole("region", { name: "Side" })).toHaveTextContent("docked");
  });

  it("takes the minimum width as a prop, one per use", () => {
    stubContainerWidth(950);
    const { unmount } = render(<Harness dockedMinWidth={960} />);
    expect(screen.getByRole("region", { name: "Side" })).toHaveTextContent("floating");
    unmount();
    render(<Harness dockedMinWidth={880} />);
    expect(screen.getByRole("region", { name: "Side" })).toHaveTextContent("docked");
  });

  it("floats over the page where the container cannot be measured, with a shadow, and never moves below the page", () => {
    delete (global as { ResizeObserver?: unknown }).ResizeObserver;
    render(<Harness />);
    const region = screen.getByRole("region", { name: "Side" });
    expect(region).toHaveTextContent("floating");
    expect(region).not.toHaveStyle({ boxShadow: "none" });
    // The slot is the row's first box, before the page, and takes no room from it.
    const slot = region.parentElement!.parentElement!.parentElement!;
    expect(slot.parentElement?.firstElementChild).toBe(slot);
    expect(slot).toHaveStyle({ marginRight: `-${SIDE_PANEL_WIDTH + 24}px` });
    expect(region.compareDocumentPosition(screen.getByText("page")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("floats from `floatingTop` down, so what is above stays usable, and is full height when docked", () => {
    stubContainerWidth(500);
    const { unmount } = render(<Harness floatingTop={56} />);
    expect(screen.getByRole("region", { name: "Side" }).parentElement).toHaveStyle({ top: "56px" });
    unmount();

    stubContainerWidth(1200);
    render(<Harness floatingTop={56} />);
    expect(screen.getByRole("region", { name: "Side" }).parentElement).toHaveStyle({ top: "0px" });
  });

  it("docked, takes room from the page, and has no shadow", () => {
    stubContainerWidth(1200);
    render(<Harness />);
    const region = screen.getByRole("region", { name: "Side" });
    expect(region).toHaveStyle({ boxShadow: "none" });
    const slot = region.parentElement!.parentElement!.parentElement!;
    expect(slot).toHaveStyle({ width: `${SIDE_PANEL_WIDTH}px` });
    expect(slot).not.toHaveStyle({ marginRight: `-${SIDE_PANEL_WIDTH}px` });
  });

  it("names the panel and, for an inspector, makes it a complementary landmark", () => {
    stubContainerWidth(1200);
    render(<Harness role="complementary" label="Inspector" />);
    expect(screen.getByRole("complementary", { name: "Inspector" })).toHaveAttribute("id", "panel");
  });

  describe("the edge toggle", () => {
    it("sits on the panel's right edge while it shows, and hides it", () => {
      jest.useFakeTimers();
      try {
        stubContainerWidth(1200);
        const onOpenChange = jest.fn();
        render(<Harness onOpenChange={onOpenChange} />);
        const hide = screen.getByRole("button", { name: "Hide side panel" });
        expect(hide).toHaveAttribute("aria-expanded", "true");
        expect(hide).toHaveAttribute("aria-controls", "panel");
        expect(hide).toHaveStyle({ right: "0px" });

        fireEvent.click(hide);
        expect(onOpenChange).toHaveBeenCalledWith(false);
        act(() => {
          jest.advanceTimersByTime(theme.tokens.motion.slow);
        });
        expect(screen.queryByRole("region", { name: "Side" })).not.toBeInTheDocument();
      } finally {
        jest.useRealTimers();
      }
    });

    it("stays at the page's left edge while the panel is hidden, and shows it again", () => {
      jest.useFakeTimers();
      try {
        stubContainerWidth(1200);
        render(<Harness />);
        fireEvent.click(screen.getByRole("button", { name: "Hide side panel" }));
        act(() => {
          jest.advanceTimersByTime(theme.tokens.motion.slow);
        });

        const show = screen.getByRole("button", { name: "Show side panel" });
        expect(show).toHaveAttribute("aria-expanded", "false");
        // Not controlling anything while there is no panel in the page.
        expect(show).not.toHaveAttribute("aria-controls");
        expect(show).toHaveStyle({ left: "20px" });
        // Still before the page in the DOM, so Tab finds it first.
        expect(show.compareDocumentPosition(screen.getByText("page")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

        fireEvent.click(show);
        expect(screen.getByRole("region", { name: "Side" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Hide side panel" })).toBeInTheDocument();
      } finally {
        jest.useRealTimers();
      }
    });

    it("is the same toggle floating: on the panel's edge, clear of its shadow", () => {
      delete (global as { ResizeObserver?: unknown }).ResizeObserver;
      render(<Harness />);
      expect(screen.getByRole("button", { name: "Hide side panel" })).toHaveStyle({ right: "24px" });
    });

    it("is at the middle of the window, open or hidden, docked or floating, whatever the frame's top", () => {
      jest.useFakeTimers();
      // The frame starts 100px down the window (under a top bar): the middle of a 768px window is 284px into it.
      jest.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top: 100, width: 0, height: 0 } as DOMRect);
      try {
        stubContainerWidth(1200);
        const docked = render(<Harness />);
        expect(screen.getByRole("button", { name: "Hide side panel" })).toHaveStyle({ top: "284px" });
        fireEvent.click(screen.getByRole("button", { name: "Hide side panel" }));
        act(() => {
          jest.advanceTimersByTime(theme.tokens.motion.slow);
        });
        expect(screen.getByRole("button", { name: "Show side panel" })).toHaveStyle({ top: "284px", left: "20px" });
        docked.unmount();

        stubContainerWidth(500);
        render(<Harness />);
        expect(screen.getByRole("button", { name: "Hide side panel" })).toHaveStyle({ top: "284px" });
      } finally {
        jest.useRealTimers();
      }
    });

    it("is left out when the page asks for none", () => {
      stubContainerWidth(1200);
      render(<Harness startOpen={false} toggle={false} />);
      expect(screen.queryByRole("button", { name: /side panel$/ })).not.toBeInTheDocument();
    });

    it("gives focus inside a closing panel to the toggle, which has taken its place", () => {
      jest.useFakeTimers();
      try {
        stubContainerWidth(1200);
        render(<Harness />);
        act(() => screen.getByRole("button", { name: "inside" }).focus());
        fireEvent.click(screen.getByRole("button", { name: "Hide side panel" }));
        expect(screen.getByRole("button", { name: "Show side panel" })).toHaveFocus();
      } finally {
        jest.useRealTimers();
      }
    });
  });

  it("leaves a page with no side panel (a phone) to itself", () => {
    stubContainerWidth(1200);
    render(<Harness enabled={false} />);
    expect(screen.getByText("page")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Side" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /side panel$/ })).not.toBeInTheDocument();
  });

  it("closes on Escape only when asked to, unless something inside took the key", () => {
    stubContainerWidth(1200);
    const onOpenChange = jest.fn();
    const { unmount } = render(<Harness onOpenChange={onOpenChange} />);
    fireEvent.keyDown(screen.getByRole("button", { name: "inside" }), { key: "Escape" });
    expect(onOpenChange).not.toHaveBeenCalled();
    unmount();

    render(<Harness onOpenChange={onOpenChange} closeOnEscape />);
    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    event.preventDefault();
    screen.getByRole("button", { name: "inside" }).dispatchEvent(event);
    expect(onOpenChange).not.toHaveBeenCalled();

    fireEvent.keyDown(screen.getByRole("button", { name: "inside" }), { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("tells when it finished closing", () => {
    jest.useFakeTimers();
    try {
      stubContainerWidth(1200);
      const onExited = jest.fn();
      render(<Harness onExited={onExited} />);
      fireEvent.click(screen.getByRole("button", { name: "Hide side panel" }));
      act(() => {
        jest.advanceTimersByTime(theme.tokens.motion.slow - 1);
      });
      expect(onExited).not.toHaveBeenCalled();
      act(() => {
        jest.advanceTimersByTime(1);
      });
      expect(onExited).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe("useRememberedOpen", () => {
  function Remembered({ storageKey = "panel_open" }: { storageKey?: string }) {
    const [open, setOpen] = useRememberedOpen(storageKey);
    return (
      <button type="button" onClick={() => setOpen(!open)}>
        {open ? "open" : "hidden"}
      </button>
    );
  }

  it("is open until the viewer chooses, then keeps their choice for the next visit", () => {
    const { unmount } = render(<Remembered />);
    expect(screen.getByRole("button")).toHaveTextContent("open");

    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("button")).toHaveTextContent("hidden");
    expect(window.localStorage.getItem("panel_open")).toBe("0");
    unmount();

    const again = render(<Remembered />);
    expect(screen.getByRole("button")).toHaveTextContent("hidden");
    fireEvent.click(screen.getByRole("button"));
    expect(window.localStorage.getItem("panel_open")).toBe("1");
    again.unmount();

    render(<Remembered />);
    expect(screen.getByRole("button")).toHaveTextContent("open");
  });

  it("keeps a choice per key", () => {
    window.localStorage.setItem("other", "0");
    render(<Remembered storageKey="mine" />);
    expect(screen.getByRole("button")).toHaveTextContent("open");
  });

  it("works for this visit when storage is blocked", () => {
    jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<Remembered />);
    expect(screen.getByRole("button")).toHaveTextContent("open");
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("button")).toHaveTextContent("hidden");
  });
});
