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
jest.mock("@/components/common/UserProfileMenu", () => function UserProfileMenu({ variant }: { variant?: string }) {
  return <button type="button">{`Account ${variant}`}</button>;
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
  it("links every section, in order, with Templates after the divider, and leaves Billing and Settings to the account menu", () => {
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

  it("keeps the theme selector, after the account row", () => {
    renderNav();
    const account = screen.getByRole("button", { name: "Account row" });
    const theme = screen.getByRole("button", { name: "Theme" });

    expect(account.compareDocumentPosition(theme) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("puts the toggle outside the nav, which it controls", () => {
    renderNav();
    const nav = screen.getByRole("navigation", { name: "Main" });
    const toggle = screen.getByRole("button", { name: "Collapse sidebar" });

    expect(nav).not.toContainElement(toggle);
    expect(toggle).toHaveAttribute("aria-controls", nav.id);
  });

  it("uses the shared edge toggle: round, on the nav's right edge, with the chevron pointing where the nav goes", () => {
    const { unmount } = renderNav();
    const expanded = screen.getByRole("button", { name: "Collapse sidebar" });
    expect(expanded).toHaveAttribute("data-edge-toggle");
    expect(expanded).toHaveStyle({ right: "0px", width: "24px", height: "24px" });
    expect(expanded.querySelector("[data-testid='ChevronLeftIcon']")).toBeInTheDocument();
    unmount();

    renderNav(true);
    expect(screen.getByRole("button", { name: "Expand sidebar" }).querySelector("[data-testid='ChevronRightIcon']")).toBeInTheDocument();
  });

  describe("collapsed", () => {
    it("keeps every item named and drops the visible extras", () => {
      renderNav(true);

      for (const name of ["Jobs", "CVs", "Applications", "Profile", "Templates"]) {
        expect(screen.getByRole("link", { name })).toBeInTheDocument();
      }
      expect(screen.getByRole("button", { name: "Account avatar" })).toBeInTheDocument();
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
