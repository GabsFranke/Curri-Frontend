import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ConsentModal from "../ConsentModal";

const renderModal = (variant: "light" | "dark", onAccept = jest.fn(() => Promise.resolve())) => {
  const theme = createAppTheme(variant);
  render(
    <ThemeProvider theme={theme}>
      <ConsentModal open onAccept={onAccept} />
    </ThemeProvider>
  );
  return theme;
};

describe("ConsentModal", () => {
  it.each(["light", "dark"] as const)(
    "shows a disabled Accept and Continue in the theme's disabled colours (%s)",
    (variant) => {
      const theme = renderModal(variant);
      const accept = screen.getByRole("button", { name: "Accept and Continue" });
      expect(accept).toBeDisabled();
      // No modal override: black 30% text on the dark theme's disabled background was unreadable.
      expect(accept).toHaveStyle({ color: theme.palette.action.disabled });
    }
  );

  it("names the providers production uses: Amazon Bedrock models, storage on Google Cloud", () => {
    renderModal("dark");
    const note = screen.getByText(/^By accepting, you acknowledge/);

    expect(note).toHaveTextContent("Amazon Web Services (Amazon Bedrock)");
    expect(note).toHaveTextContent("Anthropic (Claude) and Z.ai (GLM)");
    expect(note).toHaveTextContent("stored on Google Cloud");
    expect(note).not.toHaveTextContent(/OpenAI|Gemini|Azure/);
  });

  it("enables Accept and Continue once both policies are accepted", () => {
    renderModal("dark");
    fireEvent.click(screen.getByRole("checkbox", { name: /Terms of Service/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Privacy Policy/ }));
    expect(screen.getByRole("button", { name: "Accept and Continue" })).toBeEnabled();
  });

  it("saves the consent when Accept and Continue is pressed", () => {
    const onAccept = jest.fn(() => Promise.resolve());
    renderModal("light", onAccept);
    fireEvent.click(screen.getByRole("checkbox", { name: /Terms of Service/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Privacy Policy/ }));
    fireEvent.click(screen.getByRole("button", { name: "Accept and Continue" }));
    expect(onAccept).toHaveBeenCalledTimes(1);
  });

  it("cannot be dismissed without a choice: no Close button, Escape and the backdrop do nothing", () => {
    renderModal("light");
    expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    fireEvent.click(document.querySelector(".MuiBackdrop-root") as HTMLElement);

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("names the dialog and keeps the terms and privacy links", () => {
    renderModal("light");
    expect(screen.getByRole("dialog", { name: "Welcome to Curri!" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Terms of Service" })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
  });
});
