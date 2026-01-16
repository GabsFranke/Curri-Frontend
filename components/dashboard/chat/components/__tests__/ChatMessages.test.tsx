import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import ChatMessages from "../ChatMessages";
import { ChatMessage } from "../../types/chat.types";

// Mock the MessageGroup component
jest.mock("../messages/MessageGroup", () => {
  return function MockMessageGroup({ messages, role, isStreaming }: unknown) {
    return (
      <div data-testid={`message-group-${role}`} data-streaming={isStreaming}>
        {messages.map((msg: ChatMessage, index: number) => (
          <div key={msg.id || index}>
            {typeof msg.content === "string"
              ? msg.content
              : JSON.stringify(msg.content)}
          </div>
        ))}
      </div>
    );
  };
});

// Mock the LoadingMessage component
jest.mock("../messages/LoadingMessage", () => {
  return function MockLoadingMessage() {
    return <div data-testid="loading-message">Loading...</div>;
  };
});

const theme = createTheme();

const renderWithTheme = (component: React.ReactElement) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe("ChatMessages", () => {
  const mockMessages: ChatMessage[] = [
    {
      id: "1",
      role: "USER",
      content: "Hello, how are you?",
      timestamp: "2024-01-01T10:00:00Z",
      agent_type: null,
      metadata: null,
    },
    {
      id: "2",
      role: "AGENT",
      content: "I am doing well, thank you!",
      timestamp: "2024-01-01T10:00:30Z",
      agent_type: "cv-writer",
      metadata: null,
    },
    {
      id: "3",
      role: "AGENT",
      content: "How can I help you today?",
      timestamp: "2024-01-01T10:00:45Z",
      agent_type: "cv-writer",
      metadata: null,
    },
  ];

  it("should render message groups correctly", () => {
    renderWithTheme(
      <ChatMessages messages={mockMessages} isAgentProcessing={false} />
    );

    // Should have USER and AGENT message groups
    expect(screen.getByTestId("message-group-USER")).toBeInTheDocument();
    expect(screen.getByTestId("message-group-AGENT")).toBeInTheDocument();

    // Should render message content
    expect(screen.getByText("Hello, how are you?")).toBeInTheDocument();
    expect(screen.getByText("I am doing well, thank you!")).toBeInTheDocument();
    expect(screen.getByText("How can I help you today?")).toBeInTheDocument();
  });

  it("should show loading message when agent is processing", () => {
    renderWithTheme(
      <ChatMessages messages={mockMessages} isAgentProcessing={true} />
    );

    expect(screen.getByTestId("loading-message")).toBeInTheDocument();
  });

  it("should not show loading message when agent is not processing", () => {
    renderWithTheme(
      <ChatMessages messages={mockMessages} isAgentProcessing={false} />
    );

    expect(screen.queryByTestId("loading-message")).not.toBeInTheDocument();
  });

  it("should handle empty messages array", () => {
    renderWithTheme(<ChatMessages messages={[]} isAgentProcessing={false} />);

    // Should not crash and should not have any message groups
    expect(screen.queryByTestId("message-group-USER")).not.toBeInTheDocument();
  });

  it("should group consecutive messages from same role", () => {
    const consecutiveMessages: ChatMessage[] = [
      {
        id: "1",
        role: "AGENT",
        content: "First message",
        timestamp: "2024-01-01T10:00:00Z",
        agent_type: "cv-writer",
        metadata: null,
      },
      {
        id: "2",
        role: "AGENT",
        content: "Second message",
        timestamp: "2024-01-01T10:00:30Z",
        agent_type: "cv-writer",
        metadata: null,
      },
    ];

    renderWithTheme(
      <ChatMessages messages={consecutiveMessages} isAgentProcessing={false} />
    );

    // Should have only one AGENT group containing both messages
    const agentGroups = screen.getAllByTestId("message-group-AGENT");
    expect(agentGroups).toHaveLength(1);

    // Both messages should be in the same group
    expect(screen.getByText("First message")).toBeInTheDocument();
    expect(screen.getByText("Second message")).toBeInTheDocument();
  });
});
