import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import ConsentModal from "../ConsentModal";

const renderModal = (variant: "light" | "dark") => {
  const theme = createAppTheme(variant);
  render(
    <ThemeProvider theme={theme}>
      <ConsentModal open onAccept={jest.fn(() => Promise.resolve())} />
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

  it("enables Accept and Continue once both policies are accepted", () => {
    renderModal("dark");
    fireEvent.click(screen.getByRole("checkbox", { name: /Terms of Service/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Privacy Policy/ }));
    expect(screen.getByRole("button", { name: "Accept and Continue" })).toBeEnabled();
  });
});
