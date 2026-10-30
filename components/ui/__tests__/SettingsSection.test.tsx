import React from "react";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import SettingsSection, { SettingRow } from "../SettingsSection";

const renderUi = (ui: React.ReactElement) => render(<ThemeProvider theme={createAppTheme()}>{ui}</ThemeProvider>);

describe("SettingsSection", () => {
  it("is a region named by its title, with its sentence, actions and content", () => {
    renderUi(
      <SettingsSection id="balance" title="Balance" description="What you have left." actions={<button>Refresh</button>}>
        <p>$4.82</p>
      </SettingsSection>
    );

    const section = screen.getByRole("region", { name: "Balance" });
    expect(within(section).getByRole("heading", { level: 2, name: "Balance" })).toHaveAttribute("id", "balance-title");
    expect(section).toHaveAttribute("id", "balance");
    expect(within(section).getByText("What you have left.")).toBeInTheDocument();
    expect(within(section).getByRole("button", { name: "Refresh" })).toBeInTheDocument();
    expect(within(section).getByText("$4.82")).toBeInTheDocument();
  });
});

describe("SettingRow", () => {
  it("shows the setting's name, its sentence, its control and what opens under it", () => {
    renderUi(
      <SettingRow title="Advanced mode" description="Shows every model." control={<input type="checkbox" aria-label="Advanced mode" />}>
        <p>Opened under the row</p>
      </SettingRow>
    );

    expect(screen.getByRole("heading", { level: 3, name: "Advanced mode" })).toBeInTheDocument();
    expect(screen.getByText("Shows every model.")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Advanced mode" })).toBeInTheDocument();
    expect(screen.getByText("Opened under the row")).toBeInTheDocument();
  });
});
