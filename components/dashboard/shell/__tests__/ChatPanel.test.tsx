import React, { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ChatPanel from "../ChatPanel";
import { CHAT_TOGGLE_ID } from "../DashboardTopBar";

jest.mock("next/dynamic", () => () => {
  function ChatWindowManager() {
    return <input aria-label="Message Curri" />;
  }
  return ChatWindowManager;
});

const theme = createAppTheme();

/** The panel next to a stand-in for the top bar's toggle, with the open state the shell keeps. */
function Harness({ variant, initialOpen = true }: { variant: "side" | "sheet"; initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  return (
    <ThemeProvider theme={theme}>
      <button id={CHAT_TOGGLE_ID} type="button" onClick={() => setOpen(!open)}>
        Toggle
      </button>
      <ChatPanel open={open} onClose={() => setOpen(false)} variant={variant} />
    </ThemeProvider>
  );
}

const toggle = () => document.getElementById(CHAT_TOGGLE_ID) as HTMLElement;

describe("ChatPanel sheet", () => {
  it("is a modal dialog while open", () => {
    render(<Harness variant="sheet" />);

    const dialog = screen.getByRole("dialog", { name: "Curri chat" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
  });

  it("moves focus into the sheet when it opens", () => {
    render(<Harness variant="sheet" initialOpen={false} />);

    fireEvent.click(toggle());

    expect(screen.getByRole("dialog", { name: "Curri chat" })).toContainElement(
      document.activeElement as HTMLElement
    );
  });

  it("keeps focus inside the sheet", () => {
    jest.useFakeTimers();
    render(<Harness variant="sheet" />);
    const dialog = screen.getByRole("dialog", { name: "Curri chat" });

    act(() => toggle().focus());
    act(() => {
      jest.advanceTimersByTime(100);
    });

    expect(dialog).toContainElement(document.activeElement as HTMLElement);
    jest.useRealTimers();
  });

  it("closes on Escape and gives focus back to the toggle", () => {
    render(<Harness variant="sheet" />);
    const dialog = screen.getByRole("dialog", { name: "Curri chat" });
    screen.getByLabelText("Message Curri").focus();

    fireEvent.keyDown(screen.getByLabelText("Message Curri"), { key: "Escape" });

    expect(dialog).not.toBeVisible();
    expect(toggle()).toHaveFocus();
  });

  it("gives focus back to the toggle after the Close button too", () => {
    render(<Harness variant="sheet" />);

    fireEvent.click(screen.getByRole("button", { name: "Close chat" }));

    expect(toggle()).toHaveFocus();
  });

  it("stays mounted while closed, so a running stream survives", () => {
    render(<Harness variant="sheet" />);
    const input = screen.getByLabelText("Message Curri");

    fireEvent.keyDown(input, { key: "Escape" });

    expect(screen.getByLabelText("Message Curri", { selector: "input" })).toBe(input);
  });
});

describe("ChatPanel side column", () => {
  it("is a region, not a modal, and ignores Escape", () => {
    render(<Harness variant="side" />);
    const panel = screen.getByRole("complementary", { name: "Curri chat" });

    expect(panel).not.toHaveAttribute("aria-modal");
    fireEvent.keyDown(screen.getByLabelText("Message Curri"), { key: "Escape" });
    expect(panel).toBeVisible();
  });

  it("gives focus back to the toggle after its Close button", () => {
    render(<Harness variant="side" />);

    fireEvent.click(screen.getByRole("button", { name: "Close chat" }));

    expect(toggle()).toHaveFocus();
  });
});

describe("ChatPanel motion", () => {
  const setReducedMotion = (reduced: boolean) => {
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      matches: reduced && query.includes("reduce"),
      media: query,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }));
  };
  afterEach(() => setReducedMotion(false));

  it("animates the side column's width around content of a fixed width", () => {
    setReducedMotion(false);
    render(<Harness variant="side" />);
    const panel = screen.getByRole("complementary", { name: "Curri chat" });

    expect(panel).toHaveStyle({ width: "400px" });
    expect(getComputedStyle(panel).transition).toMatch(/^width 300ms cubic-bezier\(0\.2, 0, 0, 1\), ?visibility 0ms linear 0ms$/);
    fireEvent.click(screen.getByRole("button", { name: "Close chat" }));
    // It hides once the width has closed.
    expect(panel).toHaveStyle({ width: "0px" });
    expect(getComputedStyle(panel).transition).toMatch(/visibility 0ms linear 300ms$/);
    expect(panel).not.toBeVisible();
    expect(screen.getByTestId("chat-panel-content")).toHaveStyle({ width: "400px" });
  });

  it("stays mounted but inert while closed", () => {
    render(<Harness variant="side" initialOpen={false} />);
    const panel = document.getElementById("curri-chat") as HTMLElement;

    expect(panel).toHaveAttribute("inert");
    expect(panel).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByLabelText("Message Curri", { selector: "input" })).toBeInTheDocument();

    fireEvent.click(toggle());
    expect(panel).not.toHaveAttribute("inert");
  });

  it("slides the phone sheet up and away", () => {
    render(<Harness variant="sheet" />);
    const sheet = screen.getByRole("dialog", { name: "Curri chat" });
    expect(sheet).toHaveStyle({ transform: "none" });

    fireEvent.keyDown(screen.getByLabelText("Message Curri"), { key: "Escape" });
    expect(sheet).toHaveStyle({ transform: "translateY(100%)" });
  });

  it("moves nothing with reduced motion", () => {
    setReducedMotion(true);
    render(<Harness variant="side" />);
    expect(screen.getByRole("complementary", { name: "Curri chat" })).toHaveStyle({ transition: "none" });
  });
});

