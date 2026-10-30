import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useChatContextStore } from "@/store/chatContextStore";
import ChatContextChips from "../ChatContextChips";

const renderChips = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ChatContextChips />
    </ThemeProvider>
  );

beforeEach(() => {
  act(() => useChatContextStore.getState().reset());
});

describe("ChatContextChips", () => {
  it("renders nothing without context", () => {
    renderChips();

    expect(screen.queryByTestId("chat-context-chip")).not.toBeInTheDocument();
  });

  it("shows a CV line with its type, and its CV in the details", () => {
    act(() =>
      useChatContextStore.getState().addLineToContext({
        cvId: "cv-1",
        cvName: "Frontend Developer",
        lineText: "Cut page load time by 40%",
      })
    );
    renderChips();

    expect(screen.getByTestId("chat-context-chip")).toHaveTextContent("CV line");
    expect(screen.getByTestId("chat-context-chip")).toHaveTextContent("Cut page load time by 40%");

    fireEvent.click(screen.getByRole("button", { name: "Show context details" }));
    expect(screen.getByText("From Frontend Developer")).toBeInTheDocument();
  });

  it("removes the context from its chip", () => {
    act(() =>
      useChatContextStore.getState().addJobToContext({ jobTitle: "Designer", jobDescription: "Design things." })
    );
    renderChips();

    fireEvent.click(screen.getByRole("button", { name: "Remove Designer from chat context" }));

    expect(useChatContextStore.getState().activeContext).toBeNull();
    expect(screen.queryByTestId("chat-context-chip")).not.toBeInTheDocument();
  });

  it("shows several items at once, each with its type and its own remove", () => {
    act(() => {
      const store = useChatContextStore.getState();
      store.addToContext({ id: "cv-cv-1", type: "cv", label: "Backend CV", data: { cvId: "cv-1", cvName: "Backend CV" } });
      store.addLineToContext({ cvId: "cv-1", cvName: "Backend CV", lineText: "Led a team" });
      store.addJobToContext({ jobTitle: "Designer", companyName: "Beta", jobDescription: "Design things." });
    });
    renderChips();

    const chips = screen.getAllByTestId("chat-context-chip");
    expect(chips.map((chip) => chip.textContent)).toEqual(["CVBackend CV", "CV lineLed a team", "JobDesigner"]);

    fireEvent.click(screen.getByRole("button", { name: "Remove Led a team from chat context" }));
    expect(screen.getAllByTestId("chat-context-chip")).toHaveLength(2);
    expect(useChatContextStore.getState().items.map((item) => item.type)).toEqual(["cv", "job"]);

    fireEvent.click(screen.getByRole("button", { name: "Show context details" }));
    expect(screen.getByText("CV: Backend CV")).toBeInTheDocument();
    expect(screen.getByText("Job: Designer")).toBeInTheDocument();
  });

  it("points the details button at the details only while they are open", () => {
    act(() => {
      useChatContextStore.getState().addJobToContext({ jobTitle: "Designer", jobDescription: "Design things." });
    });
    renderChips();

    expect(screen.getByRole("button", { name: "Show context details" })).not.toHaveAttribute("aria-controls");
    fireEvent.click(screen.getByRole("button", { name: "Show context details" }));
    const controls = screen.getByRole("button", { name: "Hide context details" }).getAttribute("aria-controls");
    expect(controls && document.getElementById(controls)).toHaveTextContent("Job: Designer");
  });
});
