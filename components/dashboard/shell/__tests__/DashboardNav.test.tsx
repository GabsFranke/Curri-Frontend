import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useBillingStore } from "@/store/billingStore";
import { usePanelStore } from "@/store/panelStore";
import DashboardNav from "../DashboardNav";

let mockPathname = "/dashboard/my-cvs";
jest.mock("next/navigation", () => ({ usePathname: () => mockPathname }));
jest.mock("@/components/common/ThemeSelector", () => function ThemeSelector() {
  return <button type="button">Theme</button>;
});
jest.mock("@/components/common/UserProfileMenu", () => function UserProfileMenu() {
  return <button type="button">Account</button>;
});

const theme = createAppTheme();
const renderNav = (collapsed = false) =>
  render(
    <ThemeProvider theme={theme}>
      <DashboardNav collapsed={collapsed} />
    </ThemeProvider>
  );

const mockFetchBalance = jest.fn();

beforeEach(() => {
  mockPathname = "/dashboard/my-cvs";
  useBillingStore.setState({ balanceCents: 482, fetchBalance: mockFetchBalance });
  usePanelStore.setState({ activePanel: null });
});

describe("DashboardNav", () => {
  it("links every section, in order, with Templates after the divider", () => {
    renderNav();
    const nav = screen.getByRole("navigation", { name: "Main" });
    const links = within(nav)
      .getAllByRole("link")
      .map((link) => [link.getAttribute("aria-label") ?? link.textContent, link.getAttribute("href")]);

    expect(links).toEqual([
      ["Curri home", "/"],
      ["Jobs", "/dashboard/jobs-for-you"],
      ["CVs", "/dashboard/my-cvs"],
      ["Applications", "/dashboard/applications"],
      ["Profile", "/dashboard/profile"],
      ["Templates", "/dashboard/cv-templates"],
      ["Top up", "/dashboard/billing"],
      ["Billing", "/dashboard/billing"],
      ["Settings", "/dashboard/settings"],
    ]);
    expect(within(nav).getByRole("separator")).toBeInTheDocument();
  });

  it("marks the current section, including its workspace pages", () => {
    mockPathname = "/dashboard/my-cvs/cv-1";
    renderNav();

    expect(screen.getByRole("link", { name: "CVs" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Jobs" })).not.toHaveAttribute("aria-current");
  });

  it("shows the credit in dollars and cents with a Top up link, and loads it", () => {
    renderNav();

    expect(screen.getByTestId("nav-credit")).toHaveTextContent("$4.82");
    expect(screen.getByRole("link", { name: "Top up" })).toHaveAttribute("href", "/dashboard/billing");
    expect(mockFetchBalance).toHaveBeenCalled();
  });

  it("opens the CV Generator panel from New CV", () => {
    renderNav();

    fireEvent.click(screen.getByRole("button", { name: "New CV" }));

    expect(usePanelStore.getState().activePanel).toBe("cv-generator");
  });

  it("keeps the theme selector", () => {
    renderNav();

    expect(screen.getByRole("button", { name: "Theme" })).toBeInTheDocument();
  });

  describe("collapsed", () => {
    it("keeps every item named and drops the visible extras", () => {
      renderNav(true);

      for (const name of ["Jobs", "CVs", "Applications", "Profile", "Templates", "Billing", "Settings"]) {
        expect(screen.getByRole("link", { name })).toBeInTheDocument();
      }
      expect(screen.getByRole("button", { name: "New CV" })).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Top up" })).not.toBeInTheDocument();
      expect(screen.getByTestId("nav-credit")).toHaveTextContent("$4.82");
    });

    it("names an icon in a tooltip on hover", async () => {
      renderNav(true);

      fireEvent.mouseOver(screen.getByRole("link", { name: "Applications" }));

      expect(await screen.findByRole("tooltip")).toHaveTextContent("Applications");
    });
  });
});
