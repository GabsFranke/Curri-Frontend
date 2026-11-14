import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useChatContextStore } from "@/store/chatContextStore";
import ChatContextChips from "../ChatContextChips";

const showJob = (jobPostUrl: string) => {
  act(() => {
    useChatContextStore.getState().reset();
    useChatContextStore.getState().addJobToContext({ jobTitle: "Designer", jobDescription: "Design things.", jobPostUrl });
  });
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ChatContextChips />
    </ThemeProvider>
  );
  fireEvent.click(screen.getByRole("button", { name: "Show context details" }));
};

describe("ChatContextDetails job link", () => {
  it("links an https posting", () => {
    showJob("https://example.com/job");

    expect(document.querySelector('a[href="https://example.com/job"]')).toBeInTheDocument();
  });

  it.each(["ftp://x", "javascript:alert(1)"])("shows no link for %s", (url) => {
    showJob(url);

    expect(screen.getByText("Design things.")).toBeInTheDocument();
    expect(document.querySelector("a")).not.toBeInTheDocument();
  });
});
