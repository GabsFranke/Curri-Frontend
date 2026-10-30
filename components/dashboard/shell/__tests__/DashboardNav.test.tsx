import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useBillingStore } from "@/store/billingStore";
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
const renderNav = (collapsed = false, onToggle = jest.fn()) =>
  render(
    <ThemeProvider theme={theme}>
      <DashboardNav collapsed={collapsed} onToggle={onToggle} />
    </ThemeProvider>
  );

const mockFetchBalance = jest.fn();

beforeEach(() => {
  mockPathname = "/dashboard/my-cvs";
  useBillingStore.setState({ balanceCents: 482, fetchBalance: mockFetchBalance });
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
      ["New CV", "/dashboard/my-cvs/new"],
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

  it("links New CV to the New CV page", () => {
    renderNav();

    expect(screen.getByRole("link", { name: "New CV" })).toHaveAttribute("href", "/dashboard/my-cvs/new");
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
      expect(screen.getByRole("link", { name: "New CV" })).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Top up" })).not.toBeInTheDocument();
      expect(screen.getByTestId("nav-credit")).toHaveTextContent("$4.82");
    });

    it("shows a short balance that fits the rail, with the full one in its tooltip", async () => {
      useBillingStore.setState({ balanceCents: 4572 });
      renderNav(true);

      expect(screen.getByTestId("nav-credit")).toHaveTextContent(/^\$45$/);
      fireEvent.mouseOver(screen.getByTestId("nav-credit"));
      expect(await screen.findByRole("tooltip")).toHaveTextContent("Credit balance $45.72");
    });

    it("names an icon in a tooltip on hover", async () => {
      renderNav(true);

      fireEvent.mouseOver(screen.getByRole("link", { name: "Applications" }));

      expect(await screen.findByRole("tooltip")).toHaveTextContent("Applications");
    });
  });

  it.each([
    [false, "Collapse sidebar", "true"],
    [true, "Expand sidebar", "false"],
  ])("has a toggle (collapsed: %s) named %s that controls the nav", (collapsed, name, expanded) => {
    const onToggle = jest.fn();
    renderNav(collapsed, onToggle);
    const toggle = screen.getByRole("button", { name });

    expect(toggle).toHaveAttribute("aria-expanded", expanded);
    expect(toggle).toHaveAttribute("aria-controls", screen.getByRole("navigation", { name: "Main" }).id);
    fireEvent.click(toggle);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
