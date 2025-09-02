import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import SessionTabs from "../SessionTabs";
import { SessionData } from "@/hooks/useSession";

const theme = createTheme();

const mockSessions: SessionData[] = [
  {
    id: "session1",
    titlePreview: "Test Session 1",
    createdAt: new Date().toISOString(),
    lastActivity: new Date().toISOString(),
  },
  {
    id: "session2",
    titlePreview: "Test Session 2",
    createdAt: new Date().toISOString(),
    lastActivity: new Date().toISOString(),
  },
];

const defaultProps = {
  sessions: mockSessions,
  activeSessionIds: ["session1", "session2"],
  focusedSessionId: "session1",
  activeStreams: {},
  onTabClick: jest.fn(),
  onTabClose: jest.fn(),
  onNewSession: jest.fn(),
  onCloseAllTabs: jest.fn(),
  isLoading: false,
  onHistoryToggle: jest.fn(),
  historyPanelOpen: false,
};

const renderWithTheme = (component: React.ReactElement) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe("SessionTabs", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders session tabs correctly", () => {
    renderWithTheme(<SessionTabs {...defaultProps} />);

    expect(screen.getByText("Test Session 1")).toBeInTheDocument();
    expect(screen.getByText("Test Session 2")).toBeInTheDocument();
  });

  it("calls onTabClick when tab is clicked", () => {
    renderWithTheme(<SessionTabs {...defaultProps} />);

    const tab2 = screen.getByText("Test Session 2");
    fireEvent.click(tab2);

    expect(defaultProps.onTabClick).toHaveBeenCalledWith("session2");
  });

  it("calls onNewSession when new session button is clicked", () => {
    renderWithTheme(<SessionTabs {...defaultProps} />);

    const newSessionButton = screen.getByRole("button", {
      name: /start new chat/i,
    });
    fireEvent.click(newSessionButton);

    expect(defaultProps.onNewSession).toHaveBeenCalled();
  });

  it("calls onHistoryToggle when history button is clicked", () => {
    renderWithTheme(<SessionTabs {...defaultProps} />);

    const historyButton = screen.getByRole("button", { name: /open history/i });
    fireEvent.click(historyButton);

    expect(defaultProps.onHistoryToggle).toHaveBeenCalled();
  });

  it("shows close all tabs button when multiple tabs are open", () => {
    renderWithTheme(<SessionTabs {...defaultProps} />);

    expect(
      screen.getByRole("button", { name: /close all tabs/i })
    ).toBeInTheDocument();
  });

  it("does not show close all tabs button when only one tab is open", () => {
    renderWithTheme(
      <SessionTabs {...defaultProps} activeSessionIds={["session1"]} />
    );

    expect(
      screen.queryByRole("button", { name: /close all tabs/i })
    ).not.toBeInTheDocument();
  });

  it("returns null when no active sessions and not loading", () => {
    const { container } = renderWithTheme(
      <SessionTabs {...defaultProps} activeSessionIds={[]} />
    );

    expect(container.firstChild).toBeNull();
  });
});
