import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import HeroField from "../HeroField";

let mockCanvasLoaded = false;
jest.mock("../HeroFieldCanvas", () => {
  mockCanvasLoaded = true;
  return { __esModule: true, default: () => null };
});
jest.mock("three", () => {
  throw new Error("three must not load without WebGL");
});

describe("HeroField", () => {
  it("shows the static fallback without WebGL and never loads the canvas module or three", async () => {
    render(
      <ThemeProvider theme={createAppTheme("dark")}>
        <HeroField jobs={368000} pointer={{ current: { x: 0, y: 0 } }} />
      </ThemeProvider>
    );

    expect(await screen.findByTestId("hero-field-fallback")).toBeInTheDocument();
    expect(mockCanvasLoaded).toBe(false);
  });
});
