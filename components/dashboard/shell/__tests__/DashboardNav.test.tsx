import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useBillingStore } from "@/store/billingStore";
import DashboardNav, { NAV_WIDTH } from "../DashboardNav";

let mockPathname = "/dashboard/my-cvs";
jest.mock("next/navigation", () => ({ usePathname: () => mockPathname }));
jest.mock("@/components/common/UserProfileMenu", () => function UserProfileMenu({ menuPlacement }: { menuPlacement?: string }) {
  return <button type="button">{`Account ${menuPlacement}`}</button>;
});

const theme = createAppTheme();
const renderNav = () =>
  render(
    <ThemeProvider theme={theme}>
      <DashboardNav />
    </ThemeProvider>
  );

const mockFetchBalance = jest.fn();

beforeEach(() => {
  mockPathname = "/dashboard/my-cvs";
  useBillingStore.setState({ balanceCents: 482, error: null, fetchBalance: mockFetchBalance });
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
      ["$4.82Credit", "/dashboard/billing"],
    ]);
    expect(within(nav).getByRole("separator")).toBeInTheDocument();
  });

  it("shows every item's label as visible text", () => {
    renderNav();
    const nav = screen.getByRole("navigation", { name: "Main" });

    for (const label of ["New CV", "Jobs", "CVs", "Applications", "Profile", "Templates", "Credit"]) {
      expect(within(nav).getByText(label)).toBeVisible();
    }
  });

  it("marks the current section, including its workspace pages", () => {
    mockPathname = "/dashboard/my-cvs/cv-1";
    renderNav();

    expect(screen.getByRole("link", { name: "CVs" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Jobs" })).not.toHaveAttribute("aria-current");
  });

  it("keeps the class the tutorial's first step points at", () => {
    renderNav();

    expect(screen.getByRole("navigation", { name: "Main" })).toHaveClass("dashboard-sidebar");
  });

  it("has no expand or collapse control", () => {
    renderNav();

    expect(screen.queryByRole("button", { name: /expand|collapse/i })).not.toBeInTheDocument();
    expect(document.querySelector("[data-edge-toggle]")).not.toBeInTheDocument();
  });

  it("shows the credit as a short amount that links to Billing, and loads it", () => {
    renderNav();

    expect(screen.getByTestId("nav-credit")).toHaveTextContent("$4.82");
    expect(screen.getByTestId("nav-credit")).toHaveAttribute("href", "/dashboard/billing");
    expect(mockFetchBalance).toHaveBeenCalled();
  });

  it("shows a short balance that fits the rail, with the full one and Top up in its tooltip", async () => {
    useBillingStore.setState({ balanceCents: 4572 });
    renderNav();

    expect(screen.getByTestId("nav-credit")).toHaveTextContent(/^\$45Credit$/);
    fireEvent.mouseOver(screen.getByTestId("nav-credit"));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Credit balance $45.72. Top up in Billing");
  });

  it("shows a skeleton, not $0.00, while the balance is unknown", async () => {
    useBillingStore.setState({ balanceCents: null });
    renderNav();

    expect(screen.getByTestId("nav-credit-loading")).toBeInTheDocument();
    expect(screen.getByTestId("nav-credit")).toHaveTextContent(/^Credit$/);
    expect(screen.getByTestId("nav-credit")).not.toHaveTextContent("$");
    fireEvent.mouseOver(screen.getByTestId("nav-credit"));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Loading your balance");
  });

  it("shows just Credit, with a way to Billing in its tooltip, when the balance failed to load", async () => {
    useBillingStore.setState({ balanceCents: null, error: "Failed to fetch balance" });
    renderNav();

    expect(screen.queryByTestId("nav-credit-loading")).not.toBeInTheDocument();
    expect(screen.getByTestId("nav-credit")).toHaveTextContent(/^Credit$/);
    fireEvent.mouseOver(screen.getByTestId("nav-credit"));
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Couldn't load your balance. Open Billing to see it.");
  });

  it("keeps the last known balance if a later refresh fails", () => {
    useBillingStore.setState({ balanceCents: 482, error: "Failed to fetch balance" });
    renderNav();

    expect(screen.getByTestId("nav-credit")).toHaveTextContent("$4.82");
  });

  it("names the items by their labels, with no tooltip", async () => {
    renderNav();

    fireEvent.mouseOver(screen.getByRole("link", { name: "Applications" }));

    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("keeps the account avatar (its menu opening to the right) after the credit in the footer, with no theme button", () => {
    renderNav();
    const account = screen.getByRole("button", { name: "Account right" });

    expect(screen.getByTestId("nav-credit").compareDocumentPosition(account) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("button", { name: /theme/i })).not.toBeInTheDocument();
  });

  it("is 72px wide", () => {
    renderNav();

    expect(NAV_WIDTH).toBe(72);
    expect(getComputedStyle(screen.getByRole("navigation", { name: "Main" })).width).toBe("72px");
  });

  it("puts the active fill on the icon's tile, not on the whole button", () => {
    mockPathname = "/dashboard/jobs-for-you";
    renderNav();
    const bg = (el: Element) => getComputedStyle(el).backgroundColor;
    const jobs = screen.getByRole("link", { name: "Jobs" });
    const cvs = screen.getByRole("link", { name: "CVs" });

    expect(bg(jobs.querySelector(".nav-tile") as Element)).not.toBe(bg(cvs.querySelector(".nav-tile") as Element));
    expect(bg(jobs)).toBe(bg(cvs));
  });
});
