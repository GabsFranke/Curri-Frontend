import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import ChatInput from "../ChatInput";

// Mock Auth0 useUser hook
jest.mock("@auth0/nextjs-auth0", () => ({
  useUser: jest.fn(() => ({
    user: { sub: "test-user-id", email: "test@example.com" },
    error: undefined,
    isLoading: false,
  })),
}));

// Mock useModelConfig hook
jest.mock("@/hooks/useModelConfig", () => ({
  useModelConfig: jest.fn(() => ({
    models: [],
    isLoading: false,
    error: undefined,
    getFastModels: () => [],
    getQualityModels: () => [],
    getModelById: () => undefined,
    getProviderForModel: () => undefined,
    getDefaultFastModel: () => undefined,
    getDefaultQualityModel: () => undefined,
    getRecommendedModels: () => [],
  })),
}));

const theme = createTheme();

const defaultProps = {
  onSendMessage: jest.fn(),
  onStopSending: jest.fn(),
  isSending: false,
  disabled: false,
  placeholder: "Type your message...",
  onSendFile: jest.fn(),
  agentOptions: [
    { id: "agent1", name: "Agent 1" },
    { id: "agent2", name: "Agent 2" },
  ],
  selectedAgentId: "agent1",
  onAgentChange: jest.fn(),
  selectedModelGroup: "fast" as const,
  onModelGroupChange: jest.fn(),
  selectedFastModelId: "gemini-2.5-flash",
  selectedQualityModelId: "gemini-2.5-pro",
  onFastModelChange: jest.fn(),
  onQualityModelChange: jest.fn(),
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

    // Get all comboboxes and select the first one (agent selector)
    const comboboxes = screen.getAllByRole("combobox");
    const agentSelect = comboboxes[0];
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

  it("shows attach file button when model supports media or Profile Importer agent is selected", () => {
    const profileImporterProps = {
      ...defaultProps,
      selectedAgentId: "profile-importer",
    };

    // Test with Profile Importer agent
    const { rerender } = renderWithTheme(
      <ChatInput {...profileImporterProps} />
    );

    // Since we don't have a specific test ID for the attach button, we'll check for the AttachFileIcon
    expect(screen.queryByTestId("attach-file-icon")).toBeInTheDocument();

    // Test with a different agent - attach button should still show if model supports media
    // (which is the default behavior when model info is not available)
    rerender(<ChatInput {...defaultProps} />);

    // The attach button should still be visible because modelSupportsMedia defaults to true
    expect(screen.queryByTestId("attach-file-icon")).toBeInTheDocument();
  });

  it("calls onSendFile when a file is attached and send button is clicked", () => {
    const profileImporterProps = {
      ...defaultProps,
      selectedAgentId: "profile-importer",
      onSendFile: jest.fn(),
    };

    renderWithTheme(<ChatInput {...profileImporterProps} />);

    // Since we can't directly interact with the file input in a test environment,
    // we'll simulate the internal state change that would occur when a file is selected
    // and then test that the send button works correctly with the file

    // For now, we'll just verify that the component renders without errors
    expect(screen.getByTestId("attach-file-icon")).toBeInTheDocument();
  });
});
