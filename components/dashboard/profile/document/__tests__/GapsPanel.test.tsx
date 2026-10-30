import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useChatContextStore } from "@/store/chatContextStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import GapsPanel from "../GapsPanel";
import type { SavedGap } from "../useSavedGaps";

jest.mock("@/hooks/useActiveModel", () => ({ useActiveModel: () => ({ provider: "openai" }) }));

const gap = (text: string, kind: SavedGap["kind"], count: number): SavedGap => ({
  text,
  kind,
  count,
  jobs: Array.from({ length: count }, (_, index) => ({ postingId: `p-${text}-${index}`, title: `Role ${index + 1}`, company: `Company ${index + 1}` })),
});

const renderPanel = (gaps: SavedGap[], props: Partial<React.ComponentProps<typeof GapsPanel>> = {}) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <GapsPanel gaps={gaps} id="profile-gaps" {...props} />
    </ThemeProvider>
  );

beforeEach(() => {
  useChatContextStore.getState().reset();
  useChatSessionStore.setState({ focusedSessionId: "session-1" });
});

describe("GapsPanel", () => {
  it("lists each missing requirement with how many saved jobs ask for it, in the order given", () => {
    renderPanel([gap("Node.js", "must", 2), gap("Design tokens", "nice", 1)]);

    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Node.js");
    expect(rows[0]).toHaveTextContent("Must-have · 2 saved jobs: Role 1 at Company 1, Role 2 at Company 2");
    expect(rows[1]).toHaveTextContent("Nice to have · 1 saved job: Role 1 at Company 1");
  });

  it("asks Curri to help cover a requirement in a new chat, even while another chat is open", () => {
    const createSession = jest.fn().mockReturnValue({ sessionId: "new" });
    useChatSessionStore.setState({ createSessionWithInitialAction: createSession });
    renderPanel([gap("PostgreSQL", "must", 1)]);

    fireEvent.click(screen.getByRole("button", { name: "Ask Curri about PostgreSQL" }));

    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({ user_message: 'Help me cover this requirement from my saved jobs in my profile: "PostgreSQL"' })
    );
    expect(useChatContextStore.getState().pendingMessage).toBeNull();
  });

  it("says where the gaps come from: the stored scores of the saved jobs", () => {
    renderPanel([gap("Node.js", "must", 1)]);

    expect(screen.getByRole("heading", { name: "Missing in your saved job scores" })).toBeInTheDocument();
  });

  it("shows the first five and the rest on request, saying whether the rest is shown", () => {
    renderPanel(Array.from({ length: 7 }, (_, index) => gap(`Requirement ${index + 1}`, "nice", 1)));

    const list = screen.getByRole("list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(5);
    const toggle = screen.getByRole("button", { name: "Show all 7" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", list.id);
    fireEvent.click(toggle);
    expect(within(list).getAllByRole("listitem")).toHaveLength(7);
    expect(screen.getByRole("button", { name: "Show fewer" })).toHaveAttribute("aria-expanded", "true");
  });

  it("shows a line with Retry when the gaps did not load", () => {
    const onRetry = jest.fn();
    renderPanel([], { error: new Error("Network Error"), onRetry });

    expect(screen.getByRole("alert")).toHaveTextContent("Could not load the gaps: Network Error");
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalled();
  });
});
