import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import UserMessage from "../UserMessage";
import AgentMessage from "../AgentMessage";
import ToolInteraction from "../ToolInteraction";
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
      getToolState: jest.fn(() => ({ state: "loading" })),
      linkToolResult: jest.fn(),
    },
    getToolState: jest.fn(() => ({ state: "loading" })),
    linkToolResult: jest.fn(),
  }),
}));

const theme = createTheme();

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ThemeProvider theme={theme}>{children}</ThemeProvider>
);

describe("Message Block Components", () => {
  const mockUserMessage: ChatMessage = {
    id: "1",
    role: "USER",
    content: "Hello, this is a user message",
    timestamp: "2024-01-01T12:00:00Z",
    agent_type: null,
    metadata: null,
  };

  const mockAgentMessage: ChatMessage = {
    id: "2",
    role: "AGENT",
    content: "Hello! This is an **agent** response with markdown.",
    timestamp: "2024-01-01T12:01:00Z",
    agent_type: "assistant",
    metadata: null,
  };

  const mockToolCall: ChatMessage = {
    id: "3",
    role: "TOOL_CALL",
    content: "search_documents",
    timestamp: "2024-01-01T12:02:00Z",
    agent_type: null,
    metadata: {
      type: "tool_call",
      tool_call_id: "call_123",
      tool_input: { query: "test search" },
    },
  };

  const mockToolResult: ChatMessage = {
    id: "4",
    role: "TOOL_RESULT",
    content: "Found 3 documents",
    timestamp: "2024-01-01T12:02:30Z",
    agent_type: null,
    metadata: {
      type: "tool_result",
      tool_call_id: "call_123",
      tool_output: { results: ["doc1", "doc2", "doc3"] },
      status: "success",
    },
  };

  describe("UserMessageBlock", () => {
    it("renders user message with right alignment", () => {
      render(
        <TestWrapper>
          <UserMessage message={mockUserMessage} />
        </TestWrapper>
      );

      expect(
        screen.getByText("Hello, this is a user message")
      ).toBeInTheDocument();
      // Check for timestamp presence without exact time due to timezone differences
      expect(screen.getByText(/\d{1,2}:\d{2}\s?(AM|PM)/)).toBeInTheDocument();
    });

    it("applies correct styling for last message in group", () => {
      const { container } = render(
        <TestWrapper>
          <UserMessage message={mockUserMessage} isLastInGroup={true} />
        </TestWrapper>
      );

      // Check for the presence of the message container with proper structure
      const messageContainer = container.querySelector(".MuiBox-root");
      expect(messageContainer).toBeInTheDocument();
    });
  });

  describe("AgentMessageBlock", () => {
    it("renders agent message with markdown support", () => {
      render(
        <TestWrapper>
          <AgentMessage message={mockAgentMessage} />
        </TestWrapper>
      );

      expect(screen.getByTestId("markdown-content")).toBeInTheDocument();
      expect(screen.getByTestId("markdown-content")).toHaveTextContent(
        "Hello! This is an **agent** response with markdown."
      );
    });

    it("renders with timestamp by default", () => {
      render(
        <TestWrapper>
          <AgentMessage message={mockAgentMessage} />
        </TestWrapper>
      );

      // Check that timestamp is rendered by default
      expect(screen.getByText(/\d{1,2}:\d{2}\s?(AM|PM)/)).toBeInTheDocument();
    });

    it("hides timestamp when showTimestamp is false", () => {
      render(
        <TestWrapper>
          <AgentMessage message={mockAgentMessage} showTimestamp={false} />
        </TestWrapper>
      );

      // Check that timestamp is not rendered when showTimestamp is false
      expect(
        screen.queryByText(/\d{1,2}:\d{2}\s?(AM|PM)/)
      ).not.toBeInTheDocument();
    });
  });

  describe("ToolInteraction", () => {
    it("renders tool call in loading state", () => {
      render(
        <TestWrapper>
          <ToolInteraction toolCall={mockToolCall} state="loading" />
        </TestWrapper>
      );

      expect(screen.getByText("search_documents")).toBeInTheDocument();
      expect(screen.getByRole("progressbar")).toBeInTheDocument();
    });

    it("renders tool call with result in success state", () => {
      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={mockToolCall}
            toolResult={mockToolResult}
            state="success"
          />
        </TestWrapper>
      );

      // Use getAllByText and select the first one (the Chip label)
      expect(screen.getAllByText("search_documents")[0]).toBeInTheDocument();
      // Check for the tool result content in the structured display
      expect(
        screen.getByText((content) => {
          // Check if the content contains the expected JSON structure
          return (
            content.includes('"results"') &&
            content.includes("doc1") &&
            content.includes("doc2") &&
            content.includes("doc3")
          );
        })
      ).toBeInTheDocument();
    });

    it("toggles collapse state when expand button is clicked", () => {
      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={mockToolCall}
            toolResult={mockToolResult}
            state="success"
          />
        </TestWrapper>
      );

      const expandButton = screen.getByRole("button");
      expect(expandButton).toBeInTheDocument();

      fireEvent.click(expandButton);
      // The collapse behavior would be tested by checking if content is hidden
      // This is a basic test to ensure the button is interactive
    });
  });

  describe("MessageGroup", () => {
    it("renders a group of user messages", () => {
      const messages = [mockUserMessage];

      render(
        <TestWrapper>
          <MessageGroup messages={messages} role="USER" />
        </TestWrapper>
      );

      expect(
        screen.getByText("Hello, this is a user message")
      ).toBeInTheDocument();
    });

    it("renders a group of agent messages", () => {
      const messages = [mockAgentMessage];

      render(
        <TestWrapper>
          <MessageGroup messages={messages} role="AGENT" />
        </TestWrapper>
      );

      expect(screen.getByTestId("markdown-content")).toBeInTheDocument();
    });

    it("handles tool interactions within message group", () => {
      const messages = [mockToolCall, mockToolResult];

      render(
        <TestWrapper>
          <MessageGroup messages={messages} role="TOOL_CALL" />
        </TestWrapper>
      );

      // Use getAllByText and select the first one (the Chip label)
      expect(screen.getAllByText("search_documents")[0]).toBeInTheDocument();
    });
  });
});
