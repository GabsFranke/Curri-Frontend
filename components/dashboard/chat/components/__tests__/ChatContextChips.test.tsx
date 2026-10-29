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
});
