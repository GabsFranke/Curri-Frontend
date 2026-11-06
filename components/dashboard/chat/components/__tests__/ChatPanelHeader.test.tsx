import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { SWRConfig } from "swr";
import { createAppTheme } from "@/styles/theme";
import { useChatContextStore } from "@/store/chatContextStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatStore } from "@/store/chatStore";
import ChatPanelHeader from "../ChatPanelHeader";

let mockPathname = "/dashboard/jobs-for-you";
jest.mock("next/navigation", () => ({ usePathname: () => mockPathname }));
jest.mock("@/lib/swrFetchers", () => ({
  fetcherCvs: jest.fn().mockResolvedValue([
    { id: "cv-1", cv_name: "Backend CV" },
    { id: "cv-2", cv_name: "Stripe - Frontend Engineer" },
  ]),
}));
jest.mock("@/hooks/useTemplateData", () => ({
  useTemplateData: (id: string | null) => ({ template: id ? { id, name: "Modern" } : null }),
}));

const handlers = { onNewChat: jest.fn(), onHistoryToggle: jest.fn(), onClose: jest.fn() };

const renderHeader = (historyOpen = false) =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <ThemeProvider theme={createAppTheme()}>
        <ChatPanelHeader historyOpen={historyOpen} {...handlers} />
      </ThemeProvider>
    </SWRConfig>
  );

const setSessions = (states: Record<string, "idle" | "streaming" | "reconnecting" | "disconnected" | "error">, focused: string) => {
  useChatSessionStore.setState({ activeSessionIds: Object.keys(states), focusedSessionId: focused });
  for (const [id, streamState] of Object.entries(states)) {
    useChatStore.getState().createNewSession(id, "fast");
    useChatStore.getState().updateSessionState(id, { streamState });
  }
};

beforeEach(() => {
  mockPathname = "/dashboard/jobs-for-you";
  useChatSessionStore.setState({ activeSessionIds: [], focusedSessionId: null });
  useChatStore.setState({ sessions: {} });
  useChatContextStore.getState().reset();
});

describe("ChatPanelHeader", () => {
  it("is one row: the mark, the title, the live dot, New chat, History and Close", () => {
    renderHeader();

    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(/^Curri$/);
    expect(screen.getByRole("status")).toHaveTextContent("Live");
    fireEvent.click(screen.getByRole("button", { name: "New chat" }));
    fireEvent.click(screen.getByRole("button", { name: "Chat history" }));
    fireEvent.click(screen.getByRole("button", { name: "Close chat" }));
    expect(handlers.onNewChat).toHaveBeenCalledTimes(1);
    expect(handlers.onHistoryToggle).toHaveBeenCalledTimes(1);
    expect(handlers.onClose).toHaveBeenCalledTimes(1);
  });

  // The title names the page's CV or template only when the chat has it in its context (a chip here).
  it("titles the chat after the CV or template the page edits", async () => {
    useChatContextStore.getState().addCvToContext({ id: "cv-1", cv_name: "Backend CV" } as never);
    useChatContextStore.getState().addTemplateToContext({ id: "tpl-1", name: "Modern" });
    mockPathname = "/dashboard/my-cvs/cv-1";
    const { unmount } = renderHeader();
    expect(await screen.findByRole("heading", { name: /^Backend CV\s· CV$/ })).toBeInTheDocument();
    unmount();

    mockPathname = "/dashboard/cv-templates/tpl-1";
    renderHeader();
    expect(screen.getByRole("heading", { name: /^Modern\s· template$/ })).toBeInTheDocument();
  });

  it("titles a CV with its name before \" - \", and always shows what it is", async () => {
    useChatContextStore.getState().addCvToContext({ id: "cv-2", cv_name: "Stripe - Frontend Engineer" } as never);
    mockPathname = "/dashboard/my-cvs/cv-2";
    renderHeader();

    const heading = await screen.findByRole("heading", { name: /^Stripe\s· CV$/ });
    const [name, kind] = Array.from(heading.children) as HTMLElement[];
    expect(name).toHaveTextContent("Stripe");
    expect(name).toHaveStyle({ overflow: "hidden" });
    expect(kind).toHaveStyle({ flex: "none" });
  });

  it("says Curri when the page's CV is not in the chat's context", async () => {
    mockPathname = "/dashboard/my-cvs/cv-1";
    renderHeader();
    await act(async () => {});

    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(/^Curri$/);
  });

  it("points History at the history list only while it is open", () => {
    const { unmount } = renderHeader();
    expect(screen.getByRole("button", { name: "Chat history" })).not.toHaveAttribute("aria-controls");
    unmount();

    renderHeader(true);
    expect(screen.getByRole("button", { name: "Chat history" })).toHaveAttribute("aria-controls", "chat-history");
  });

  it.each([
    ["streaming", "Live", "live"],
    ["reconnecting", "Reconnecting", "reconnecting"],
    ["disconnected", "Offline", "offline"],
    ["error", "Failed", "failed"],
  ] as const)("reads a %s stream as %s", (streamState, label, live) => {
    setSessions({ a: streamState }, "a");
    renderHeader();

    expect(screen.getByRole("status")).toHaveTextContent(label);
    expect(screen.getByRole("status")).toHaveAttribute("data-live", live);
  });

  it("reads the browser going offline as offline", () => {
    renderHeader();
    act(() => {
      Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
      window.dispatchEvent(new Event("offline"));
    });
    try {
      expect(screen.getByRole("status")).toHaveTextContent("Offline");
    } finally {
      Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
    }
  });

  it("counts the chats running in the background on History", () => {
    setSessions({ a: "idle", b: "streaming", c: "reconnecting" }, "a");
    renderHeader(true);

    const history = screen.getByRole("button", { name: "Chat history, 2 running in the background" });
    expect(history).toHaveAttribute("aria-expanded", "true");
    expect(history).toHaveTextContent("2");
  });

  it("does not count the chat shown", () => {
    setSessions({ a: "streaming" }, "a");
    renderHeader();
    expect(screen.getByRole("button", { name: "Chat history" })).toBeInTheDocument();
  });
});
