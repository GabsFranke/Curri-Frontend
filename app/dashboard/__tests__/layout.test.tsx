/**
 * The dashboard stays client-only now that the rest of the site renders on
 * the server: no dashboard markup in the server HTML, all of it after mount.
 */

import React from "react";
import { renderToString } from "react-dom/server";
import { render, screen } from "@testing-library/react";
import DashboardLayout from "../layout";

jest.mock("next/dynamic", () => () => () => null);
jest.mock("@auth0/nextjs-auth0/client", () => ({
  useUser: () => ({ user: undefined, isLoading: true }),
}));
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ getConsentStatus: jest.fn(), acceptConsent: jest.fn() }),
}));
jest.mock(
  "@/components/dashboard/DashboardSidebar",
  () =>
    function DashboardSidebar() {
      return <nav>Sidebar</nav>;
    }
);
jest.mock("@/components/dashboard/MobileBottomNavigation", () => () => null);
jest.mock("@/components/dashboard/DashboardMobileHeader", () => () => null);
jest.mock("@/components/auth/ConsentModal", () => () => null);
jest.mock("@/components/dashboard/panels/PanelContainer", () => () => null);

const layout = (
  <DashboardLayout>
    <p>Dashboard view</p>
  </DashboardLayout>
);

describe("DashboardLayout", () => {
  it("renders nothing on the server", () => {
    expect(renderToString(layout)).toBe("");
  });

  it("renders the dashboard and its view after mount", () => {
    render(layout);

    expect(screen.getByText("Sidebar")).toBeInTheDocument();
    expect(screen.getByText("Dashboard view")).toBeInTheDocument();
  });
});
