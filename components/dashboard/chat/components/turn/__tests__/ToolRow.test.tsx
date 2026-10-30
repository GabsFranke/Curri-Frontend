import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import type { ChatMessage } from "../../../types/chat.types";
import ToolRow, { toolRowLabel } from "../ToolRow";

const call = (metadata: Record<string, unknown>, content = "tool"): ChatMessage => ({
  id: "call-1",
  role: "TOOL_CALL",
  content,
  timestamp: "2026-10-29T10:00:00Z",
  agent_type: null,
  metadata: { type: "tool_call", tool_call_id: "c1", ...metadata },
});
const result = (metadata: Record<string, unknown>, content: ChatMessage["content"] = ""): ChatMessage => ({
  id: "result-1",
  role: "TOOL_RESULT",
  content,
  timestamp: "2026-10-29T10:00:01Z",
  agent_type: null,
  metadata: { type: "tool_result", tool_call_id: "c1", ...metadata },
});

const renderRow = (props: React.ComponentProps<typeof ToolRow>) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ToolRow {...props} />
    </ThemeProvider>
  );

describe("toolRowLabel", () => {
  it("marks a step its run left unfinished as stopped", () => {
    expect(toolRowLabel(call({ tool_name: "get_profile", user_facing_msg: "Reading your profile..." }), undefined, "stopped")).toBe("Reading your profile (stopped)");
    renderRow({ toolCall: call({ tool_name: "get_profile", user_facing_msg: "Reading your profile" }), state: "stopped" });
    expect(screen.getByTestId("tool-row")).toHaveTextContent("Reading your profile (stopped)");
  });

  it("says the step's own words", () => {
    expect(toolRowLabel(call({ tool_name: "get_profile", user_facing_msg: "Reading your profile" }), undefined, "loading")).toBe("Reading your profile");
  });

  it("says a failed step's words from its result", () => {
    const failed = result({ tool_output: { user_facing_msg: "Could not read the CV", error: "404" } });
    expect(toolRowLabel(call({ tool_name: "get_cv", user_facing_msg: "Reading your CV" }), failed, "error")).toBe("Could not read the CV");
  });

  it.each([
    [false, "loading", "Writing todo..."],
    [false, "success", "Wrote todo"],
    [false, "error", "Failed to write todo"],
    [true, "loading", "Updating todo..."],
    [true, "success", "Updated todo"],
    [true, "error", "Failed to update todo"],
  ] as const)("names the plan's write (merge %s, %s) as %s", (merge, state, label) => {
    expect(toolRowLabel(call({ tool_name: "write_todo", tool_input: { merge } }), undefined, state)).toBe(label);
  });

  it("puts the tool's name in words otherwise, from its metadata or its text", () => {
    expect(toolRowLabel(call({ tool_name: "get_user_profile" }), undefined, "success")).not.toMatch(/_/);
    expect(toolRowLabel(call({}, "Using tool: list_templates"), undefined, "loading")).not.toMatch(/_/);
  });
});

describe("ToolRow", () => {
  it("is a quiet row without a chevron when it has nothing to show", () => {
    renderRow({ toolCall: call({ tool_name: "save_cv", user_facing_msg: "Saving your CV" }), state: "success" });

    expect(screen.getByTestId("tool-row")).toHaveAttribute("data-state", "success");
    expect(screen.getByText("Saving your CV")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("never opens the plan's own step", () => {
    renderRow({ toolCall: call({ tool_name: "write_todo", tool_input: { merge: false, todos: [] } }), state: "success" });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("opens to the call, its input and its output", () => {
    renderRow({
      toolCall: call({ tool_name: "get_profile", user_facing_msg: "Reading your profile", tool_input: { section: "skills" } }, "get_profile"),
      toolResult: result({ tool_output: { output: "12 skills" } }),
      state: "success",
    });

    const toggle = screen.getByRole("button", { name: "Reading your profile: show details" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    // It points at the details only while they are there.
    expect(toggle).not.toHaveAttribute("aria-controls");
    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById(toggle.getAttribute("aria-controls")!)).toBeInTheDocument();
    expect(screen.getByText("Tool Call")).toBeInTheDocument();
    expect(screen.getByText(/"section": "skills"/)).toBeInTheDocument();
    expect(screen.getByText("Output")).toBeInTheDocument();
  });

  it("opens a failed step to its error instead of its output", () => {
    renderRow({
      toolCall: call({ tool_name: "get_cv", user_facing_msg: "Reading your CV", tool_input: { id: "x" } }),
      toolResult: result({ tool_output: { error: "CV not found" } }),
      state: "error",
    });

    fireEvent.click(screen.getByRole("button", { name: "Reading your CV (failed): show details" }));
    expect(screen.getByText("Error")).toBeInTheDocument();
    expect(screen.getByText("CV not found")).toBeInTheDocument();
    expect(screen.queryByText("Output")).not.toBeInTheDocument();
  });
});
