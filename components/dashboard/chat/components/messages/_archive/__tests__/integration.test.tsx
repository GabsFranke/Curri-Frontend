import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import MessageGroup from "../MessageGroup";
import { ChatMessage } from "../../../types/chat.types";

// Mock Auth0 useUser hook
jest.mock("@auth0/nextjs-auth0", () => ({
  useUser: jest.fn(() => ({
    user: { sub: "test-user-id", email: "test@example.com" },
    error: undefined,
    isLoading: false,
  })),
}));

// Mock the markdown renderer
jest.mock("@/lib/markdown/MarkdownRenderer", () => {
  return function MockMarkdownRenderer({ content }: { content: string }) {
    return <div data-testid="markdown-content">{content}</div>;
  };
});

// Mock the tool state manager
jest.mock("@/hooks/useToolStateManager", () => ({
  useToolStateManager: () => ({
    manager: {
      processMessages: jest.fn(),
      getToolState: jest.fn(() => ({ state: "success" })),
      linkToolResult: jest.fn(),
    },
    getToolState: jest.fn(() => ({ state: "success" })),
    linkToolResult: jest.fn(),
  }),
}));

const theme = createTheme();

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ThemeProvider theme={theme}>{children}</ThemeProvider>
);

describe("Message Components Integration", () => {
  it("renders a complete conversation flow with all message types", () => {
    const conversationMessages: ChatMessage[] = [
      {
        id: "1",
        role: "USER",
        content: "Can you help me create a CV?",
        timestamp: "2024-01-01T12:00:00Z",
        agent_type: null,
        metadata: null,
      },
      {
        id: "2",
        role: "AGENT",
        content:
          "I'd be happy to help! Let me search for the best CV templates.",
        timestamp: "2024-01-01T12:01:00Z",
        agent_type: "assistant",
        metadata: null,
      },
      {
        id: "3",
        role: "TOOL_CALL",
        content: "search_cv_templates",
        timestamp: "2024-01-01T12:01:30Z",
        agent_type: null,
        metadata: {
          type: "tool_call",
          tool_call_id: "call_123",
          tool_input: { styles: ["modern"], industry: "tech" },
        },
      },
      {
        id: "4",
        role: "TOOL_RESULT",
        content: "Found 5 professional CV templates",
        timestamp: "2024-01-01T12:02:00Z",
        agent_type: null,
        metadata: {
          type: "tool_result",
          tool_call_id: "call_123",
          tool_output: {
            templates: [
              "Modern",
              "Minimalist",
              "Classic",
              "Creative",
              "Professional",
            ],
          },
          status: "success",
        },
      },
      {
        id: "5",
        role: "AGENT",
        content:
          "Great! I found several templates. Here are your options:\n\n- **Modern**: Clean and contemporary designs\n- **Minimalist**: Simple designs with essential elements\n- **Classic**: Traditional and elegant designs",
        timestamp: "2024-01-01T12:02:30Z",
        agent_type: "assistant",
        metadata: null,
      },
    ];

    render(
      <TestWrapper>
        <MessageGroup messages={conversationMessages} role="USER" />
      </TestWrapper>
    );

    // Check that all message types are rendered
    expect(
      screen.getByText("Can you help me create a CV?")
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "I'd be happy to help! Let me search for the best CV templates."
      )
    ).toBeInTheDocument();
    // Use getAllByText and select the first one (the Chip label)
    expect(screen.getAllByText("search_cv_templates")[0]).toBeInTheDocument();
    // Check for tool result content - it should be rendered in the structured display
    // The tool result content is rendered in the StructuredDataDisplay component
    // Use getAllByText and select the first one (the Chip label)
    expect(screen.getAllByText("search_cv_templates")[0]).toBeInTheDocument();
    // Check for the tool output in the structured display
    expect(
      screen.getByText((content) => {
        return (
          content.includes('"templates"') &&
          content.includes("Modern") &&
          content.includes("Minimalist") &&
          content.includes("Classic") &&
          content.includes("Creative") &&
          content.includes("Professional")
        );
      })
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Great! I found several templates/)
    ).toBeInTheDocument();

    // Check that markdown is rendered for agent messages
    const markdownElements = screen.getAllByTestId("markdown-content");
    expect(markdownElements).toHaveLength(2); // Two agent messages

    // Check that tool interaction is properly rendered
    // Use getAllByText and select the first one (the Chip label)
    expect(screen.getAllByText("search_cv_templates")[0]).toBeInTheDocument();
    // Check for the tool output in the structured display
    expect(
      screen.getByText((content) => {
        return (
          content.includes('"templates"') &&
          content.includes("Modern") &&
          content.includes("Minimalist") &&
          content.includes("Classic") &&
          content.includes("Creative") &&
          content.includes("Professional")
        );
      })
    ).toBeInTheDocument();
  });

  it("handles mixed message groups correctly", () => {
    const mixedMessages: ChatMessage[] = [
      {
        id: "1",
        role: "USER",
        content: "First user message",
        timestamp: "2024-01-01T12:00:00Z",
        agent_type: null,
        metadata: null,
      },
      {
        id: "2",
        role: "USER",
        content: "Second user message",
        timestamp: "2024-01-01T12:00:30Z",
        agent_type: null,
        metadata: null,
      },
      {
        id: "3",
        role: "AGENT",
        content: "Agent response",
        timestamp: "2024-01-01T12:01:00Z",
        agent_type: "assistant",
        metadata: null,
      },
    ];

    render(
      <TestWrapper>
        <MessageGroup messages={mixedMessages} role="USER" />
      </TestWrapper>
    );

    expect(screen.getByText("First user message")).toBeInTheDocument();
    expect(screen.getByText("Second user message")).toBeInTheDocument();
    expect(screen.getByText("Agent response")).toBeInTheDocument();
  });

  it("handles error states in tool interactions", () => {
    const errorMessages: ChatMessage[] = [
      {
        id: "1",
        role: "TOOL_CALL",
        content: "failing_operation",
        timestamp: "2024-01-01T12:00:00Z",
        agent_type: null,
        metadata: {
          type: "tool_call",
          tool_call_id: "call_error",
          tool_input: { param: "value" },
        },
      },
      {
        id: "2",
        role: "TOOL_RESULT",
        content: "Operation failed",
        timestamp: "2024-01-01T12:00:30Z",
        agent_type: null,
        metadata: {
          type: "tool_result",
          tool_call_id: "call_error",
          tool_output: { error: "Network timeout" },
          status: "error",
        },
      },
    ];

    render(
      <TestWrapper>
        <MessageGroup messages={errorMessages} role="TOOL_CALL" />
      </TestWrapper>
    );

    // Use getAllByText and select the first one (the Chip label)
    expect(screen.getAllByText("failing_operation")[0]).toBeInTheDocument();
    // Check for the "failed" text in the chip label
    expect(screen.getByText("failing Operation")).toBeInTheDocument();
  });
});
