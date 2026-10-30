import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { notFound } from "next/navigation";
import { createAppTheme } from "@/styles/theme";
import DevUiPage, { metadata } from "../page";
import DevUiGallery from "../DevUiGallery";

jest.mock("next/navigation", () => ({
  notFound: jest.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

describe("/dev/ui", () => {
  it("is not found outside development", () => {
    expect(process.env.NODE_ENV).toBe("test");
    expect(() => DevUiPage()).toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
  });

  it("is never indexed", () => {
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});

describe("DevUiGallery", () => {
  it("renders every component and pattern, and selecting a card shows the bulk bar", () => {
    render(
      <ThemeProvider theme={createAppTheme()}>
        <DevUiGallery />
      </ThemeProvider>
    );

    expect(screen.getByRole("heading", { level: 1, name: "Curri UI" })).toBeInTheDocument();
    for (const section of ["Tokens", "PageHeader", "Toolbar", "EmptyState", "SettingsSection, SettingRow, InlineConfirm", "SliderRow, SelectRow, FontPicker, ColorPicker, SwatchPicker, SwitchRow", "CollectionLayout", "WorkspaceLayout and Inspector", "DocumentLayout", "FlowLayout"]) {
      expect(screen.getByRole("heading", { name: section })).toBeInTheDocument();
    }
    expect(screen.getAllByRole("img", { name: "86% Strong match" }).length).toBeGreaterThan(0);
    // The public site's primitives.
    expect(screen.getByRole("heading", { level: 2, name: "Pricing Pay for the CVs you make." })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Questions people ask first." })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Estimate · first month" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Your next application, tailored." })).toBeInTheDocument();

    // The DocumentLayout sample's outline follows a link to its section.
    fireEvent.click(within(screen.getByRole("navigation", { name: "Outline" })).getByRole("link", { name: /^Projects/ }));
    expect(document.getElementById("dev-ui-projects")).toHaveFocus();

    // The Toolbar's search clears with its button.
    const search = screen.getByRole("searchbox", { name: "Search CVs" });
    fireEvent.change(search, { target: { value: "react" } });
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(search).toHaveValue("");

    fireEvent.click(screen.getByRole("checkbox", { name: "Select Frontend Developer" }));
    expect(screen.getByRole("region", { name: "Bulk actions" })).toHaveTextContent("1 selected");

    fireEvent.click(screen.getByRole("radio", { name: "Teal" }));
    expect(screen.getByRole("radio", { name: "Teal" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("slider", { name: "Body size" })).toHaveAttribute("aria-valuetext", "11 pt");

    fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));
    expect(screen.getByRole("group", { name: "Delete account" })).toBeInTheDocument();
  });
});
