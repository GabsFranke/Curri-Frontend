import React from "react";
import { render } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import BoardWidget from "../BoardWidget";

const renderThemed = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme("dark")}>{ui}</ThemeProvider>);

describe("BoardWidget", () => {
  it("shows the board's columns with their counts", () => {
    const { container } = renderThemed(<BoardWidget />);

    expect(container).toHaveTextContent("Applied2");
    expect(container).toHaveTextContent("Interview1");
    expect(container).toHaveTextContent("Offer0");
  });
});
