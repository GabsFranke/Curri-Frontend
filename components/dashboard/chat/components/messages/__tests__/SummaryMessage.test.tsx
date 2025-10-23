import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import SummaryMessage from "../SummaryMessage";
import { ChatMessage } from "../../../types/chat.types";

// Mock the markdown renderer
jest.mock("@/lib/markdown/MarkdownRenderer", () => {
  return function MockMarkdownRenderer({ content }: { content: string }) {
    return <div data-testid="markdown-content">{content}</div>;
  };
});

const theme = createTheme();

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
    expect(screen.queryByTestId("markdown-content")).not.toBeInTheDocument();
  });

  it("expands to show full content when toggle button is clicked", () => {
    render(
      <TestWrapper>
        <SummaryMessage message={mockSummaryMessage} showTimestamp={true} />
      </TestWrapper>
    );

    const toggleButton = screen.getByTitle("Expand Summary");
    fireEvent.click(toggleButton);

    expect(screen.getByTestId("markdown-content")).toBeInTheDocument();
    expect(screen.getByTestId("markdown-content")).toHaveTextContent(
      mockSummaryMessage.content as string
    );
  });

  it("collapses when toggle button is clicked again", () => {
    render(
      <TestWrapper>
        <SummaryMessage message={mockSummaryMessage} showTimestamp={true} />
      </TestWrapper>
    );

    const expandButton = screen.getByTitle("Expand Summary");
    fireEvent.click(expandButton);

    expect(screen.getByTestId("markdown-content")).toBeInTheDocument();

    const collapseButton = screen.getByTitle("Collapse Summary");
    fireEvent.click(collapseButton);

    // Content should be hidden after collapse animation
    expect(screen.queryByTestId("markdown-content")).not.toBeInTheDocument();
  });

  it("shows preview text when content is long and collapsed", () => {
    const longContent = "A".repeat(150);
    const longMessage: ChatMessage = {
      ...mockSummaryMessage,
      content: longContent,
    };

    render(
      <TestWrapper>
        <SummaryMessage message={longMessage} showTimestamp={true} />
      </TestWrapper>
    );

    // Should show preview (first 100 chars + ...)
    expect(screen.getByText(/A{100}\.\.\./)).toBeInTheDocument();
  });

  it("does not show preview when content is short", () => {
    const shortMessage: ChatMessage = {
      ...mockSummaryMessage,
      content: "Short summary",
    };

    render(
      <TestWrapper>
        <SummaryMessage message={shortMessage} showTimestamp={true} />
      </TestWrapper>
    );

    // Should not show preview for short content
    expect(screen.queryByText(/\.\.\./)).not.toBeInTheDocument();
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
