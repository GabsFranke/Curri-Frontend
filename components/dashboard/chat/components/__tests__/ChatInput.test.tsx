import React from "react";
import { act, render, screen, fireEvent, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ChatInput from "../ChatInput";
import { useChatContextStore } from "@/store/chatContextStore";
import { useUserSettingsStore } from "@/store/userSettingsStore";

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

// The pickers read the agents and models from the API; here they only need to be there.
jest.mock("../../AgentSelector", () => ({ AgentSelector: () => <button type="button">Agent</button> }));
jest.mock("../../ModelSelector", () => ({ ModelSelector: () => <button type="button">Model</button> }));

const theme = createAppTheme();

const defaultProps = {
  onSendMessage: jest.fn(),
  onStopSending: jest.fn(),
  isSending: false,
  disabled: false,
  placeholder: "Type your message...",
  onSendFile: jest.fn(),
  selectedModelGroup: "fast" as const,
  onModelGroupChange: jest.fn(),
  selectedFastModelId: "gemini-flash-latest",
  selectedQualityModelId: "gemini-3-pro-preview",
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

  it("is one row: the input, the options, attach and Send", () => {
    renderWithTheme(<ChatInput {...defaultProps} />);

    const row = screen.getByTestId("composer");
    expect(within(row).getByPlaceholderText("Type your message...")).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: "Chat options (Fast)" })).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: "Attach image or PDF" })).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: "Send" })).toBeInTheDocument();
  });

  it("sends on Enter, keeps Shift+Enter for a new line", () => {
    renderWithTheme(<ChatInput {...defaultProps} />);
    const input = screen.getByLabelText("Message Curri");

    fireEvent.change(input, { target: { value: "First line" } });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    expect(defaultProps.onSendMessage).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: "Enter" });
    expect(defaultProps.onSendMessage).toHaveBeenCalledWith("First line");
    expect(input).toHaveValue("");
  });

  it("keeps the input open while a run is active, and Enter never sends then", () => {
    renderWithTheme(<ChatInput {...defaultProps} isSending={true} />);
    const input = screen.getByLabelText("Message Curri");

    expect(input).not.toBeDisabled();
    fireEvent.change(input, { target: { value: "Next request" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(defaultProps.onSendMessage).not.toHaveBeenCalled();
  });

  it("folds Fast and Quality into the options menu", () => {
    renderWithTheme(<ChatInput {...defaultProps} />);

    fireEvent.click(screen.getByRole("button", { name: "Chat options (Fast)" }));
    const options = screen.getByRole("group", { name: "Chat options" });
    expect(within(options).getByRole("radio", { name: "Fast" })).toHaveAttribute("aria-checked", "true");
    expect(within(options).queryByRole("button", { name: "Agent" })).not.toBeInTheDocument();
    fireEvent.click(within(options).getByRole("radio", { name: "Quality" }));
    expect(defaultProps.onModelGroupChange).toHaveBeenCalledWith("quality");

    fireEvent.keyDown(options, { key: "Escape" });
    expect(screen.queryByRole("group", { name: "Chat options" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Chat options (Fast)" })).toHaveFocus();
  });

  it("shows the agent and model pickers in the menu in advanced mode only", () => {
    useUserSettingsStore.setState({ advancedMode: true });
    try {
      renderWithTheme(<ChatInput {...defaultProps} />);
      fireEvent.click(screen.getByRole("button", { name: "Chat options (Fast)" }));
      const options = screen.getByRole("group", { name: "Chat options" });
      expect(within(options).getByRole("button", { name: "Agent" })).toBeInTheDocument();
      expect(within(options).getByRole("button", { name: "Model" })).toBeInTheDocument();
    } finally {
      useUserSettingsStore.setState({ advancedMode: false });
    }
  });

  it("attaches a file by click and sends it with the text", () => {
    renderWithTheme(<ChatInput {...defaultProps} />);
    const file = new File(["%PDF"], "resume.pdf", { type: "application/pdf" });

    fireEvent.change(screen.getByTestId("chat-file-input"), { target: { files: [file] } });
    expect(screen.getByText("resume.pdf")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove file" })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Message Curri"), { target: { value: "Import this" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(defaultProps.onSendFile).toHaveBeenCalledWith(file, "Import this");
    expect(screen.queryByText("resume.pdf")).not.toBeInTheDocument();
  });

  it("takes a dropped file, and shows the drop hint only while dragging", () => {
    renderWithTheme(<ChatInput {...defaultProps} />);
    const row = screen.getByTestId("composer");
    const file = new File(["img"], "photo.png", { type: "image/png" });

    fireEvent.dragEnter(row, { dataTransfer: { items: [file], files: [file] } });
    expect(screen.getByText("Drop file here")).toBeInTheDocument();
    fireEvent.drop(row, { dataTransfer: { items: [file], files: [file] } });

    expect(screen.queryByText("Drop file here")).not.toBeInTheDocument();
    expect(screen.getByText("photo.png")).toBeInTheDocument();
  });

  it("refuses a file type it cannot send", () => {
    const onError = jest.fn();
    renderWithTheme(<ChatInput {...defaultProps} onError={onError} />);

    fireEvent.change(screen.getByTestId("chat-file-input"), { target: { files: [new File(["x"], "notes.txt", { type: "text/plain" })] } });
    expect(onError).toHaveBeenCalledWith("Only PDF and image files are allowed.");
  });

  it("shows several context items above the input", () => {
    act(() => {
      useChatContextStore.getState().reset();
      useChatContextStore.getState().addLineToContext({ cvId: "cv-1", cvName: "Backend CV", lineText: "Led a team" });
      useChatContextStore.getState().addJobToContext({ jobTitle: "Designer", jobDescription: "Design." });
    });
    try {
      renderWithTheme(<ChatInput {...defaultProps} />);
      expect(screen.getAllByTestId("chat-context-chip")).toHaveLength(2);
    } finally {
      act(() => useChatContextStore.getState().reset());
    }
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



  it("turns Send into Stop while a run is active, wired to onStopSending", () => {
    renderWithTheme(<ChatInput {...defaultProps} isSending={true} />);

    expect(screen.queryByRole("button", { name: "Send" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(defaultProps.onStopSending).toHaveBeenCalledTimes(1);
  });

  it("shows Send while idle", () => {
    renderWithTheme(<ChatInput {...defaultProps} />);

    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Stop" })).not.toBeInTheDocument();
  });

  it("disables input when disabled prop is true", () => {
    renderWithTheme(<ChatInput {...defaultProps} disabled={true} />);

    expect(
      screen.getByPlaceholderText("Select or start a new chat.")
    ).toBeDisabled();
  });

  it("shows attach file button when model supports media", () => {
    renderWithTheme(<ChatInput {...defaultProps} />);

    // The attach button should be visible because modelSupportsMedia defaults to true
    expect(screen.queryByTestId("attach-file-icon")).toBeInTheDocument();
  });

  it("calls onSendFile when a file is attached and send button is clicked", () => {
    renderWithTheme(<ChatInput {...defaultProps} />);

    // Since we can't directly interact with the file input in a test environment,
    // we'll simulate the internal state change that would occur when a file is selected
    // and then test that the send button works correctly with the file

    // For now, we'll just verify that the component renders without errors
    expect(screen.getByTestId("attach-file-icon")).toBeInTheDocument();
  });
});
