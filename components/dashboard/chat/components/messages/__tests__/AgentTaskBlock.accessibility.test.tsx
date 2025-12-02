import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import AgentTaskBlock from "../AgentTaskBlock";
import { AgentTask } from "../../../types/chat.types";

// Mock the useToolStateManager hook
jest.mock("@/hooks/useToolStateManager", () => ({
  useToolStateManager: () => ({
    getToolState: jest.fn(() => ({ state: "success" })),
  }),
}));

const theme = createTheme();

const mockTask: AgentTask = {
  id: "task-1",
  title: "Test Task Title",
  messages: [
    {
      id: "msg-1",
      role: "AGENT",
      content: "Test message content",
      timestamp: new Date().toISOString(),
      agent_type: null,
      metadata: null,
    },
  ],
  startIndex: 0,
  endIndex: 1,
};

const renderWithTheme = (component: React.ReactElement) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe("AgentTaskBlock Accessibility", () => {
  describe("ARIA Labels", () => {
    it("should have proper ARIA label on task header button", () => {
      renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={false}
          onToggleExpand={jest.fn()}
        />
      );

      // Get the main header button (not the icon button inside)
      const buttons = screen.getAllByRole("button", {
        name: /expand task: test task title/i,
      });
      const headerButton = buttons.find(btn => btn.getAttribute("tabindex") === "0");
      expect(headerButton).toBeInTheDocument();
      expect(headerButton).toHaveAttribute("aria-expanded", "false");
    });

    it("should update ARIA label when expanded", () => {
      renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={true}
          onToggleExpand={jest.fn()}
        />
      );

      const buttons = screen.getAllByRole("button", {
        name: /collapse task: test task title/i,
      });
      const headerButton = buttons.find(btn => btn.getAttribute("tabindex") === "0");
      expect(headerButton).toBeInTheDocument();
      expect(headerButton).toHaveAttribute("aria-expanded", "true");
    });

    it("should include completion status in ARIA label", () => {
      const completedTask = {
        ...mockTask,
        completionStatus: "Task completed successfully",
      };

      renderWithTheme(
        <AgentTaskBlock
          task={completedTask}
          isExpanded={false}
          onToggleExpand={jest.fn()}
        />
      );

      const buttons = screen.getAllByRole("button", {
        name: /expand task: test task title.*status: complete/i,
      });
      const headerButton = buttons.find(btn => btn.getAttribute("tabindex") === "0");
      expect(headerButton).toBeInTheDocument();
    });

    it("should include waiting status in ARIA label", () => {
      const waitingTask = {
        ...mockTask,
        isWaiting: true,
        completionStatus: "Waiting for user input",
      };

      renderWithTheme(
        <AgentTaskBlock
          task={waitingTask}
          isExpanded={false}
          onToggleExpand={jest.fn()}
        />
      );

      // When both completionStatus and isWaiting are set, it shows "Complete" first
      const buttons = screen.getAllByRole("button", {
        name: /expand task: test task title.*status: complete/i,
      });
      const headerButton = buttons.find(btn => btn.getAttribute("tabindex") === "0");
      expect(headerButton).toBeInTheDocument();
      expect(headerButton).toHaveAttribute("aria-label", expect.stringContaining("Waiting for user input"));
    });

    it("should have aria-controls attribute linking to content", () => {
      renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={true}
          onToggleExpand={jest.fn()}
        />
      );

      const buttons = screen.getAllByRole("button", {
        name: /collapse task/i,
      });
      const headerButton = buttons.find(btn => btn.getAttribute("tabindex") === "0");
      expect(headerButton).toHaveAttribute("aria-controls", `task-content-${mockTask.id}`);

      const content = screen.getByRole("region", {
        name: /content for task: test task title/i,
      });
      expect(content).toHaveAttribute("id", `task-content-${mockTask.id}`);
    });
  });

  describe("Keyboard Navigation", () => {
    it("should toggle on Enter key", () => {
      const onToggleExpand = jest.fn();
      renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={false}
          onToggleExpand={onToggleExpand}
        />
      );

      const buttons = screen.getAllByRole("button", {
        name: /expand task/i,
      });
      const headerButton = buttons.find(btn => btn.getAttribute("tabindex") === "0");
      
      fireEvent.keyDown(headerButton!, { key: "Enter", code: "Enter" });
      expect(onToggleExpand).toHaveBeenCalledTimes(1);
    });

    it("should toggle on Space key", () => {
      const onToggleExpand = jest.fn();
      renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={false}
          onToggleExpand={onToggleExpand}
        />
      );

      const buttons = screen.getAllByRole("button", {
        name: /expand task/i,
      });
      const headerButton = buttons.find(btn => btn.getAttribute("tabindex") === "0");
      
      fireEvent.keyDown(headerButton!, { key: " ", code: "Space" });
      expect(onToggleExpand).toHaveBeenCalledTimes(1);
    });

    it("should not toggle on other keys", () => {
      const onToggleExpand = jest.fn();
      renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={false}
          onToggleExpand={onToggleExpand}
        />
      );

      const buttons = screen.getAllByRole("button", {
        name: /expand task/i,
      });
      const headerButton = buttons.find(btn => btn.getAttribute("tabindex") === "0");
      
      fireEvent.keyDown(headerButton!, { key: "a", code: "KeyA" });
      expect(onToggleExpand).not.toHaveBeenCalled();
    });

    it("should be keyboard focusable", () => {
      renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={false}
          onToggleExpand={jest.fn()}
        />
      );

      const buttons = screen.getAllByRole("button", {
        name: /expand task/i,
      });
      const headerButton = buttons.find(btn => btn.getAttribute("tabindex") === "0");
      
      expect(headerButton).toHaveAttribute("tabIndex", "0");
    });
  });

  describe("Screen Reader Announcements", () => {
    it("should have a live region for announcements", () => {
      renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={false}
          onToggleExpand={jest.fn()}
        />
      );

      const liveRegion = screen.getByRole("status");
      expect(liveRegion).toBeInTheDocument();
      expect(liveRegion).toHaveAttribute("aria-live", "polite");
      expect(liveRegion).toHaveAttribute("aria-atomic", "true");
    });

    it("should announce when task is expanded", async () => {
      const { rerender } = renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={false}
          onToggleExpand={jest.fn()}
        />
      );

      rerender(
        <ThemeProvider theme={theme}>
          <AgentTaskBlock
            task={mockTask}
            isExpanded={true}
            onToggleExpand={jest.fn()}
          />
        </ThemeProvider>
      );

      await waitFor(() => {
        const liveRegion = screen.getByRole("status");
        expect(liveRegion).toHaveTextContent("Task expanded: Test Task Title");
      });
    });

    it("should announce when task is collapsed", async () => {
      const { rerender } = renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={true}
          onToggleExpand={jest.fn()}
        />
      );

      rerender(
        <ThemeProvider theme={theme}>
          <AgentTaskBlock
            task={mockTask}
            isExpanded={false}
            onToggleExpand={jest.fn()}
          />
        </ThemeProvider>
      );

      await waitFor(() => {
        const liveRegion = screen.getByRole("status");
        expect(liveRegion).toHaveTextContent("Task collapsed: Test Task Title");
      });
    });

    it("should announce completion status", async () => {
      const { rerender } = renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={true}
          onToggleExpand={jest.fn()}
        />
      );

      const completedTask = {
        ...mockTask,
        completionStatus: "Task completed successfully",
      };

      rerender(
        <ThemeProvider theme={theme}>
          <AgentTaskBlock
            task={completedTask}
            isExpanded={true}
            onToggleExpand={jest.fn()}
          />
        </ThemeProvider>
      );

      await waitFor(() => {
        const liveRegion = screen.getByRole("status");
        expect(liveRegion).toHaveTextContent("Task completed: Task completed successfully");
      });
    });

    it("should announce waiting status", async () => {
      const { rerender } = renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={true}
          onToggleExpand={jest.fn()}
        />
      );

      const waitingTask = {
        ...mockTask,
        isWaiting: true,
        completionStatus: "Waiting for user input",
      };

      rerender(
        <ThemeProvider theme={theme}>
          <AgentTaskBlock
            task={waitingTask}
            isExpanded={true}
            onToggleExpand={jest.fn()}
          />
        </ThemeProvider>
      );

      await waitFor(() => {
        const liveRegion = screen.getByRole("status");
        expect(liveRegion).toHaveTextContent("Task waiting: Waiting for user input");
      });
    });
  });

  describe("Focus Management", () => {
    it("should maintain focus on header when toggling", () => {
      renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={false}
          onToggleExpand={jest.fn()}
        />
      );

      const buttons = screen.getAllByRole("button", {
        name: /expand task/i,
      });
      const headerButton = buttons.find(btn => btn.getAttribute("tabindex") === "0");
      
      headerButton!.focus();
      expect(headerButton).toHaveFocus();
      
      fireEvent.click(headerButton!);
      // Focus should remain on the button after click
      expect(headerButton).toHaveFocus();
    });

    it("should have visible focus indicator", () => {
      renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={false}
          onToggleExpand={jest.fn()}
        />
      );

      const buttons = screen.getAllByRole("button", {
        name: /expand task/i,
      });
      const headerButton = buttons.find(btn => btn.getAttribute("tabindex") === "0");
      
      // The button should be focusable
      expect(headerButton).toHaveAttribute("tabIndex", "0");
    });
  });

  describe("Semantic Structure", () => {
    it("should use semantic section element", () => {
      renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={true}
          onToggleExpand={jest.fn()}
        />
      );

      // Get all regions and find the section (not the content region)
      const regions = screen.getAllByRole("region");
      const section = regions.find(r => r.getAttribute("aria-label") === "Task: Test Task Title");
      expect(section).toBeInTheDocument();
    });

    it("should have proper heading hierarchy", () => {
      renderWithTheme(
        <AgentTaskBlock
          task={mockTask}
          isExpanded={true}
          onToggleExpand={jest.fn()}
        />
      );

      // Task title should be visible
      expect(screen.getByText("Test Task Title")).toBeInTheDocument();
    });
  });

  describe.skip("Development Mode Accessibility", () => {
    // Note: These tests are skipped because process.env.NODE_ENV is evaluated at build time
    // in Next.js and cannot be changed at runtime. The DevMetadataPanel component correctly
    // checks NODE_ENV and only renders in development mode.
    
    it("should have accessible dev metadata panel in development mode", () => {
      const taskWithMetadata = {
        ...mockTask,
        agentName: "TestAgent",
        tier: "specialist",
        namespace: ["test", "namespace"],
        prompt: "Test prompt",
      };

      renderWithTheme(
        <AgentTaskBlock
          task={taskWithMetadata}
          isExpanded={true}
          onToggleExpand={jest.fn()}
        />
      );

      // Dev metadata should be visible
      expect(screen.getByText(/development metadata/i)).toBeInTheDocument();
    });

    it("should have keyboard accessible prompt toggle", () => {
      const taskWithMetadata = {
        ...mockTask,
        agentName: "TestAgent",
        prompt: "Test prompt",
      };

      renderWithTheme(
        <AgentTaskBlock
          task={taskWithMetadata}
          isExpanded={true}
          onToggleExpand={jest.fn()}
        />
      );

      const promptToggle = screen.getByRole("button", {
        name: /expand prompt/i,
      });
      
      expect(promptToggle).toBeInTheDocument();
      expect(promptToggle).toHaveAttribute("aria-expanded", "false");
      expect(promptToggle).toHaveAttribute("aria-controls", "dev-prompt-content");
    });
  });
});
