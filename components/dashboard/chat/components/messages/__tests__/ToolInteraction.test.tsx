import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import ToolInteraction from "../ToolInteraction";
import { ChatMessage } from "../../../types/chat.types";

const theme = createTheme();

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ThemeProvider theme={theme}>{children}</ThemeProvider>
);

describe("ToolInteraction", () => {
  describe("todo_write handling", () => {
    const todoWriteToolCall: ChatMessage = {
      id: "tool-call-1",
      role: "TOOL_CALL",
      content: "🔧 todo_write",
      timestamp: "2024-01-01T12:00:00Z",
      agent_type: null,
      metadata: {
        type: "tool_call",
        tool_name: "todo_write",
        tool_call_id: "call-123",
        user_facing_msg: "Planning implementation tasks",
        tool_input: {
          merge: false,
          todos: [
            { id: "1", content: "Task 1", status: "pending" },
            { id: "2", content: "Task 2", status: "in_progress" },
          ],
        },
      },
    };

    const todoWriteToolResult: ChatMessage = {
      id: "tool-result-1",
      role: "TOOL_RESULT",
      content: "Success",
      timestamp: "2024-01-01T12:00:01Z",
      agent_type: null,
      metadata: {
        type: "tool_result",
        tool_call_id: "call-123",
        tool_output: {
          success: true,
        },
      },
    };

    it("should display user_facing_msg for todo_write tool call (Requirement 9.1, 9.2)", () => {
      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={todoWriteToolCall}
            toolResult={todoWriteToolResult}
            state="success"
          />
        </TestWrapper>
      );

      // Should show the user_facing_msg instead of the tool name
      expect(screen.getByText("Planning implementation tasks")).toBeInTheDocument();
      
      // Should not show the raw tool name
      expect(screen.queryByText("todo_write")).not.toBeInTheDocument();
    });

    it("should hide collapse button when hasStructuredData is false for todo_write (Requirement 9.2)", () => {
      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={todoWriteToolCall}
            toolResult={todoWriteToolResult}
            state="success"
          />
        </TestWrapper>
      );

      // Collapse button should not be present because todo_write has no structured data to show
      const collapseButton = screen.queryByTitle("Show Details");
      expect(collapseButton).not.toBeInTheDocument();
    });

    it("should display tool chip with appropriate styling (Requirement 9.3)", () => {
      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={todoWriteToolCall}
            toolResult={todoWriteToolResult}
            state="success"
          />
        </TestWrapper>
      );

      // Find the chip by its text content
      const chip = screen.getByText("Planning implementation tasks").closest(".MuiChip-root");
      expect(chip).toBeInTheDocument();
      
      // Verify it has the outlined variant class
      expect(chip).toHaveClass("MuiChip-outlined");
      
      // Verify it has the small size class
      expect(chip).toHaveClass("MuiChip-sizeSmall");
    });

    it("should show checklist icon for todo_write regardless of state", () => {
      const { rerender } = render(
        <TestWrapper>
          <ToolInteraction
            toolCall={todoWriteToolCall}
            toolResult={todoWriteToolResult}
            state="success"
          />
        </TestWrapper>
      );

      // Checklist icon should be present for success
      expect(screen.getByTestId("ChecklistIcon")).toBeInTheDocument();

      // Rerender with loading state
      rerender(
        <TestWrapper>
          <ToolInteraction
            toolCall={todoWriteToolCall}
            state="loading"
          />
        </TestWrapper>
      );

      // Checklist icon should still be present for loading
      expect(screen.getByTestId("ChecklistIcon")).toBeInTheDocument();

      // Rerender with error state
      const errorResult: ChatMessage = {
        ...todoWriteToolResult,
        metadata: {
          ...todoWriteToolResult.metadata,
          tool_output: {
            error: "Failed to write todos",
          },
        },
      };

      rerender(
        <TestWrapper>
          <ToolInteraction
            toolCall={todoWriteToolCall}
            toolResult={errorResult}
            state="error"
          />
        </TestWrapper>
      );

      // Checklist icon should still be present for error
      expect(screen.getByTestId("ChecklistIcon")).toBeInTheDocument();
    });

    it("should display 'Write' operation when merge is false", () => {
      const writeToolCall: ChatMessage = {
        ...todoWriteToolCall,
        metadata: {
          ...todoWriteToolCall.metadata,
          user_facing_msg: "", // Clear user_facing_msg to test fallback
          tool_input: {
            merge: false,
            todos: [{ id: "1", content: "Task 1", status: "pending" }],
          },
        },
      };

      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={writeToolCall}
            toolResult={todoWriteToolResult}
            state="success"
          />
        </TestWrapper>
      );

      // Should show "Wrote todo" for merge=false
      expect(screen.getByText("Wrote todo")).toBeInTheDocument();
    });

    it("should display 'Update' operation when merge is true", () => {
      const updateToolCall: ChatMessage = {
        ...todoWriteToolCall,
        metadata: {
          ...todoWriteToolCall.metadata,
          user_facing_msg: "", // Clear user_facing_msg to test fallback
          tool_input: {
            merge: true,
            todos: [{ id: "1", content: "Task 1", status: "completed" }],
          },
        },
      };

      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={updateToolCall}
            toolResult={todoWriteToolResult}
            state="success"
          />
        </TestWrapper>
      );

      // Should show "Updated todo" for merge=true
      expect(screen.getByText("Updated todo")).toBeInTheDocument();
    });

    it("should display 'Writing' operation when merge is false and loading", () => {
      const writeToolCall: ChatMessage = {
        ...todoWriteToolCall,
        metadata: {
          ...todoWriteToolCall.metadata,
          user_facing_msg: "",
          tool_input: {
            merge: false,
            todos: [{ id: "1", content: "Task 1", status: "pending" }],
          },
        },
      };

      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={writeToolCall}
            state="loading"
          />
        </TestWrapper>
      );

      // Should show "Writing todo..." for merge=false and loading
      expect(screen.getByText("Writing todo...")).toBeInTheDocument();
    });

    it("should display 'Updating' operation when merge is true and loading", () => {
      const updateToolCall: ChatMessage = {
        ...todoWriteToolCall,
        metadata: {
          ...todoWriteToolCall.metadata,
          user_facing_msg: "",
          tool_input: {
            merge: true,
            todos: [{ id: "1", content: "Task 1", status: "completed" }],
          },
        },
      };

      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={updateToolCall}
            state="loading"
          />
        </TestWrapper>
      );

      // Should show "Updating todo..." for merge=true and loading
      expect(screen.getByText("Updating todo...")).toBeInTheDocument();
    });

    it("should display 'Failed to write' when merge is false and error", () => {
      const writeToolCall: ChatMessage = {
        ...todoWriteToolCall,
        metadata: {
          ...todoWriteToolCall.metadata,
          user_facing_msg: "",
          tool_input: {
            merge: false,
            todos: [{ id: "1", content: "Task 1", status: "pending" }],
          },
        },
      };

      const errorResult: ChatMessage = {
        ...todoWriteToolResult,
        metadata: {
          ...todoWriteToolResult.metadata,
          tool_output: { error: "Failed" },
        },
      };

      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={writeToolCall}
            toolResult={errorResult}
            state="error"
          />
        </TestWrapper>
      );

      // Should show "Failed to write todo" for merge=false and error
      expect(screen.getByText("Failed to write todo")).toBeInTheDocument();
    });

    it("should display 'Failed to update' when merge is true and error", () => {
      const updateToolCall: ChatMessage = {
        ...todoWriteToolCall,
        metadata: {
          ...todoWriteToolCall.metadata,
          user_facing_msg: "",
          tool_input: {
            merge: true,
            todos: [{ id: "1", content: "Task 1", status: "completed" }],
          },
        },
      };

      const errorResult: ChatMessage = {
        ...todoWriteToolResult,
        metadata: {
          ...todoWriteToolResult.metadata,
          tool_output: { error: "Failed" },
        },
      };

      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={updateToolCall}
            toolResult={errorResult}
            state="error"
          />
        </TestWrapper>
      );

      // Should show "Failed to update todo" for merge=true and error
      expect(screen.getByText("Failed to update todo")).toBeInTheDocument();
    });
  });

  describe("other tool handling", () => {
    const regularToolCall: ChatMessage = {
      id: "tool-call-2",
      role: "TOOL_CALL",
      content: "🔧 get_user_profile",
      timestamp: "2024-01-01T12:00:00Z",
      agent_type: null,
      metadata: {
        type: "tool_call",
        tool_name: "get_user_profile",
        tool_call_id: "call-456",
        user_facing_msg: "Fetching your profile",
        tool_input: {
          userId: "123",
        },
      },
    };

    const regularToolResult: ChatMessage = {
      id: "tool-result-2",
      role: "TOOL_RESULT",
      content: "Success",
      timestamp: "2024-01-01T12:00:01Z",
      agent_type: null,
      metadata: {
        type: "tool_result",
        tool_call_id: "call-456",
        tool_output: {
          name: "John Doe",
          email: "john@example.com",
        },
      },
    };

    it("should show collapse button for regular tools with structured data", () => {
      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={regularToolCall}
            toolResult={regularToolResult}
            state="success"
          />
        </TestWrapper>
      );

      // Collapse button should be present for regular tools
      const collapseButton = screen.getByTitle("Show Details");
      expect(collapseButton).toBeInTheDocument();
    });

    it("should expand to show structured data when collapse button is clicked", () => {
      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={regularToolCall}
            toolResult={regularToolResult}
            state="success"
          />
        </TestWrapper>
      );

      const collapseButton = screen.getByTitle("Show Details");
      fireEvent.click(collapseButton);

      // Should show the input and output sections
      expect(screen.getByText("Input")).toBeInTheDocument();
      expect(screen.getByText("Output")).toBeInTheDocument();
      
      // Should show the actual data
      expect(screen.getByText(/"userId":/)).toBeInTheDocument();
      expect(screen.getByText(/"name":/)).toBeInTheDocument();
    });

    it("should display user_facing_msg for regular tools when available", () => {
      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={regularToolCall}
            toolResult={regularToolResult}
            state="success"
          />
        </TestWrapper>
      );

      // Should show the user_facing_msg
      expect(screen.getByText("Fetching your profile")).toBeInTheDocument();
    });

    it("should fallback to humanized tool name when user_facing_msg is not available", () => {
      const toolCallWithoutMsg: ChatMessage = {
        ...regularToolCall,
        metadata: {
          ...regularToolCall.metadata,
          user_facing_msg: undefined,
        },
      };

      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={toolCallWithoutMsg}
            toolResult={regularToolResult}
            state="success"
          />
        </TestWrapper>
      );

      // Should show humanized version of tool name (from getToolLabel)
      // The exact text depends on toolLabelUtils implementation
      const chip = screen.getByText(/get_user_profile|Get User Profile/i);
      expect(chip).toBeInTheDocument();
    });
  });

  describe("metadata display", () => {
    const toolCallWithMetadata: ChatMessage = {
      id: "tool-call-3",
      role: "TOOL_CALL",
      content: "🔧 test_tool",
      timestamp: "2024-01-01T12:00:00Z",
      agent_type: null,
      metadata: {
        type: "tool_call",
        tool_name: "test_tool",
        tool_call_id: "call-789",
        user_facing_msg: "Testing",
      },
      elapsed_time: 1.5,
      credits_used: 10,
    };

    it("should display elapsed time when provided", () => {
      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={toolCallWithMetadata}
            state="success"
            elapsedTime={1.5}
          />
        </TestWrapper>
      );

      // MessageMetadata component should display elapsed time (formatElapsedTime expects seconds)
      expect(screen.getByText(/2s/)).toBeInTheDocument();
    });

    it("should display credits used when provided", () => {
      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={toolCallWithMetadata}
            state="success"
            creditsUsed={10}
          />
        </TestWrapper>
      );

      // MessageMetadata component should display credits
      expect(screen.getByText(/10/)).toBeInTheDocument();
    });
  });

  describe("timestamp display", () => {
    const toolCall: ChatMessage = {
      id: "tool-call-4",
      role: "TOOL_CALL",
      content: "🔧 test_tool",
      timestamp: "2024-01-01T12:00:00Z",
      agent_type: null,
      metadata: {
        type: "tool_call",
        tool_name: "test_tool",
        tool_call_id: "call-999",
        user_facing_msg: "Testing",
      },
    };

    it("should display timestamp when showTimestamp is true", () => {
      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={toolCall}
            state="success"
            showTimestamp={true}
          />
        </TestWrapper>
      );

      // Should show formatted timestamp
      expect(screen.getByText(/\d{1,2}:\d{2}\s[AP]M/)).toBeInTheDocument();
    });

    it("should not display timestamp when showTimestamp is false", () => {
      render(
        <TestWrapper>
          <ToolInteraction
            toolCall={toolCall}
            state="success"
            showTimestamp={false}
          />
        </TestWrapper>
      );

      // Should not show timestamp
      expect(screen.queryByText(/\d{1,2}:\d{2}\s[AP]M/)).not.toBeInTheDocument();
    });
  });
});
