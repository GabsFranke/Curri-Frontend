import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import ChatInput from "../ChatInput";

const theme = createTheme();

const defaultProps = {
  onSendMessage: jest.fn(),
  onStopSending: jest.fn(),
  isSending: false,
  disabled: false,
  placeholder: "Type your message...",
  agentOptions: [
    { id: "agent1", name: "Agent 1" },
    { id: "agent2", name: "Agent 2" },
  ],
  selectedAgentId: "agent1",
  onAgentChange: jest.fn(),
  selectedModelGroup: "fast" as const,
  onModelGroupChange: jest.fn(),
};

const renderWithTheme = (component: React.ReactElement) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe("ChatInput", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders correctly", () => {
    renderWithTheme(<ChatInput {...defaultProps} />);

    expect(
      screen.getByPlaceholderText("Type your message...")
    ).toBeInTheDocument();
    // Agent selection is rendered as a Chip component with the agent name
    expect(screen.getByText("Agent 1")).toBeInTheDocument();
    // Model selection icons are present
    expect(screen.getByTestId("FlashOnIcon")).toBeInTheDocument();
    expect(screen.getByTestId("PsychologyIcon")).toBeInTheDocument();
  });

  it("calls onSendMessage when send button is clicked", () => {
    renderWithTheme(<ChatInput {...defaultProps} />);

    const input = screen.getByPlaceholderText("Type your message...");

    // Type a message first to enable the send button
    fireEvent.change(input, { target: { value: "Test message" } });

    // Find the send button by its icon (ArrowUpwardIcon is used instead of SendIcon)
    const sendButton = screen.getByTestId("ArrowUpwardIcon").closest("button");
    expect(sendButton).not.toBeNull();
    fireEvent.click(sendButton!);

    expect(defaultProps.onSendMessage).toHaveBeenCalledWith("Test message");
  });

  it("calls onAgentChange when agent is changed", () => {
    renderWithTheme(<ChatInput {...defaultProps} />);

    const agentSelect = screen.getByRole("combobox");
    fireEvent.mouseDown(agentSelect);

    const agent2Option = screen.getByText("Agent 2");
    fireEvent.click(agent2Option);

    expect(defaultProps.onAgentChange).toHaveBeenCalledWith("agent2");
  });

  it("shows stop button when sending", () => {
    renderWithTheme(<ChatInput {...defaultProps} isSending={true} />);

    expect(
      screen.getByRole("button", { name: /stop generating/i })
    ).toBeInTheDocument();
  });

  it("disables input when disabled prop is true", () => {
    renderWithTheme(<ChatInput {...defaultProps} disabled={true} />);

    expect(
      screen.getByPlaceholderText("Select or start a new chat.")
    ).toBeDisabled();
  });
});
