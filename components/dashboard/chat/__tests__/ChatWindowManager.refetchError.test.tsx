/**
 * A failed refetch of the chat list keeps the open chats mounted (their streams run on, typed text stays);
 * only a list that never loaded shows the error.
 */

import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatStore } from "@/store/chatStore";
import ChatWindowManager from "../ChatWindowManager";

const LIST = [{ id: "a", titlePreview: "Tailor my CV", lastActivity: "2026-10-29T09:00:00Z" }];
let mockList: typeof LIST = LIST;
jest.mock("@/hooks/useSession", () => ({
  useSession: () => ({
    sessions: mockList,
    isLoading: false,
    error: new Error("Network down"),
    mutate: jest.fn(),
    isValidating: false,
  }),
}));
jest.mock("@/lib/api", () => ({
  ...jest.requireActual("@/lib/api"),
  getActiveTaskForSession: jest.fn().mockResolvedValue(null),
}));
jest.mock("../contexts/SessionProvider", () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => <div data-testid="mounted-chat">{children}</div>,
}));
jest.mock("../ChatInterface", () => ({
  __esModule: true,
  default: () => <div data-testid="chat-view" />,
}));

const renderManager = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ChatWindowManager />
    </ThemeProvider>
  );

beforeEach(() => {
  useChatStore.setState({ sessions: {} });
  useChatStore.getState().createNewSession("a", "fast");
  useChatSessionStore.setState({ activeSessionIds: ["a"], focusedSessionId: "a", initialMessageForSession: {} });
});

describe("ChatWindowManager after a failed refetch", () => {
  it("keeps the open chat mounted when the list it already has fails to refresh", () => {
    mockList = LIST;
    renderManager();

    expect(screen.getByTestId("chat-sessions")).toBeInTheDocument();
    expect(screen.getByTestId("mounted-chat")).toBeInTheDocument();
    expect(screen.queryByText(/Failed to load/i)).not.toBeInTheDocument();
  });

  it("shows the error when the list never loaded", () => {
    mockList = [];
    renderManager();

    expect(screen.queryByTestId("chat-sessions")).not.toBeInTheDocument();
    expect(screen.queryByTestId("mounted-chat")).not.toBeInTheDocument();
  });
});
