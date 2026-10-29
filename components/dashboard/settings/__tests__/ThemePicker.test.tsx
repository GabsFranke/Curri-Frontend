import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { themeRegistry } from "@/styles/themes";
import { useUiStore } from "@/store/uiStore";
import ThemePicker from "../ThemePicker";

const renderPicker = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <ThemePicker />
    </ThemeProvider>
  );

describe("ThemePicker", () => {
  beforeEach(() => {
    useUiStore.setState({ theme: "dark", explicitTheme: false });
  });

  it("shows every theme in the registry as a radio, grouped dark, light and accessible", () => {
    renderPicker();

    expect(screen.getAllByRole("radio")).toHaveLength(themeRegistry.length);
    const dark = screen.getByRole("radiogroup", { name: "Dark" });
    const light = screen.getByRole("radiogroup", { name: "Light" });
    const accessible = screen.getByRole("radiogroup", { name: "Accessible" });
    expect(within(dark).getByRole("radio", { name: /GitHub Dark/ })).toBeInTheDocument();
    expect(within(light).getByRole("radio", { name: /GitHub Light/ })).toBeInTheDocument();
    expect(within(accessible).getByRole("radio", { name: /High Contrast Dark/ })).toBeInTheDocument();
  });

  it("checks Curri dark by default and marks it as the default", () => {
    renderPicker();

    const curriDark = within(screen.getByRole("radiogroup", { name: "Dark" })).getByRole("radio", { name: /Curri/ });
    expect(curriDark).toBeChecked();
    expect(curriDark).toHaveAccessibleName("Curri Default");
    expect(within(screen.getByRole("radiogroup", { name: "Light" })).getByRole("radio", { name: "Curri" })).not.toBeChecked();
    expect(screen.getAllByRole("radio").filter((radio) => (radio as HTMLInputElement).checked)).toHaveLength(1);
  });

  it("applies and remembers the theme picked", () => {
    renderPicker();

    fireEvent.click(screen.getByRole("radio", { name: "Dracula" }));

    expect(useUiStore.getState().theme).toBe("dracula");
    expect(useUiStore.getState().explicitTheme).toBe(true);
    expect(screen.getByRole("radio", { name: "Dracula" })).toBeChecked();
    expect(within(screen.getByRole("radiogroup", { name: "Dark" })).getByRole("radio", { name: /Curri/ })).not.toBeChecked();
  });
});
