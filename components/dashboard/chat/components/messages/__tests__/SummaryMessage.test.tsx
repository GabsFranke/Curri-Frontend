import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import SummaryMessage from "../SummaryMessage";
import { ChatMessage } from "../../../types/chat.types";

// Mock the markdown renderer
jest.mock("@/lib/markdown/MarkdownRenderer", () => {
  return function MockMarkdownRenderer({ content }: { content: string }) {
    return <div data-testid="markdown-content">{content}</div>;
  };
});

const theme = createAppTheme();

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ThemeProvider theme={theme}>{children}</ThemeProvider>
);

describe("SummaryMessage", () => {
  const mockSummaryMessage: ChatMessage = {
    id: "summary-1",
    role: "SYSTEM",
    content:
      "This is a summary of the conversation. It contains **markdown** formatting.",
    timestamp: "2024-01-01T12:00:00Z",
    agent_type: "summarizer",
    metadata: null,
  };

  it("renders summary message with collapsed state by default", () => {
    render(
      <TestWrapper>
        <SummaryMessage message={mockSummaryMessage} showTimestamp={true} />
      </TestWrapper>
    );

    expect(screen.getByText("Conversation Summary")).toBeInTheDocument();
    
    // Content should not be visible when collapsed (MUI Collapse keeps it in DOM)
    // Check that the markdown content is not visible by checking the Collapse wrapper
    const collapseWrapper = screen.queryByTestId("markdown-content")?.closest('.MuiCollapse-root');
    expect(collapseWrapper).toHaveClass('MuiCollapse-hidden');
  });

  it("expands to show full content when toggle button is clicked", () => {
    render(
      <TestWrapper>
        <SummaryMessage message={mockSummaryMessage} showTimestamp={true} />
      </TestWrapper>
    );

    const toggleButton = screen.getByTitle("Expand");
    fireEvent.click(toggleButton);

    expect(screen.getByTestId("markdown-content")).toBeInTheDocument();
    expect(screen.getByTestId("markdown-content")).toHaveTextContent(
      mockSummaryMessage.content as string
    );
    expect(
      screen.getByTestId("markdown-content").closest('[data-testid="bounded-area"]')
    ).not.toBeNull();
  });

  it("collapses when toggle button is clicked again", async () => {
    render(
      <TestWrapper>
        <SummaryMessage message={mockSummaryMessage} showTimestamp={true} />
      </TestWrapper>
    );

    const expandButton = screen.getByTitle("Expand");
    fireEvent.click(expandButton);

    expect(screen.getByTestId("markdown-content")).toBeInTheDocument();

    const collapseButton = screen.getByTitle("Collapse");
    fireEvent.click(collapseButton);

    // Wait for the collapse animation to complete
    await waitFor(() => {
      const collapseWrapper = screen.getByTestId("markdown-content").closest('.MuiCollapse-root');
      expect(collapseWrapper).toHaveClass('MuiCollapse-hidden');
    });
  });



  it("displays timestamp when showTimestamp is true", () => {
    render(
      <TestWrapper>
        <SummaryMessage message={mockSummaryMessage} showTimestamp={true} />
      </TestWrapper>
    );

    expect(screen.getByText(/\d{1,2}:\d{2}\s[AP]M/)).toBeInTheDocument();
  });

  it("does not display timestamp when showTimestamp is false", () => {
    render(
      <TestWrapper>
        <SummaryMessage message={mockSummaryMessage} showTimestamp={false} />
      </TestWrapper>
    );

    expect(screen.queryByText(/\d{1,2}:\d{2}\s[AP]M/)).not.toBeInTheDocument();
  });
});
