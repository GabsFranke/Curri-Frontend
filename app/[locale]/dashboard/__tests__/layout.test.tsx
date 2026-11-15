/**
 * The dashboard stays client-only now that the rest of the site renders on
 * the server: no dashboard markup in the server HTML, all of it after mount.
 * The shell opens the chat by default in workspaces, keeps it closed on
 * lists, and remembers the user's choice per route. The nav is one fixed
 * rail on every page.
 */

import React from "react";
import { renderToString } from "react-dom/server";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useUiStore } from "@/store/uiStore";
import DashboardLayout from "../layout";

let mockPathname = "/dashboard/jobs-for-you";
jest.mock("next/navigation", () => ({ usePathname: () => mockPathname }));
jest.mock("next/dynamic", () => () => () => null);
jest.mock("@auth0/nextjs-auth0/client", () => ({
  useUser: () => ({ user: undefined, isLoading: true }),
}));
jest.mock("@/hooks/useApiClient", () => ({
  useApiClient: () => ({ getConsentStatus: jest.fn(), acceptConsent: jest.fn() }),
}));
jest.mock(
  "@/components/dashboard/shell/DashboardNav",
  () =>
    function DashboardNav() {
      return <nav aria-label="Main">Nav rail</nav>;
    }
);
jest.mock(
  "@/components/dashboard/shell/DashboardTopBar",
  () =>
    function DashboardTopBar() {
      return <header>Top bar</header>;
    }
);
jest.mock(
  "@/components/dashboard/shell/MobileBottomNav",
  () =>
    function MobileBottomNav() {
      return <nav aria-label="Bottom">Bottom nav</nav>;
    }
);
jest.mock("@/components/auth/ConsentModal", () => () => null);
// A workspace route starts an SWR fetch (the template's); it stays pending so no request is made
// and nothing logs after the test ends.
jest.mock("@/lib/swrFetchers", () => ({ swrFetcher: jest.fn(() => new Promise(() => {})) }));

const theme = createAppTheme();
/** A new element per render, so a rerender after a route change renders the shell again. */
const layout = () => (
  <ThemeProvider theme={theme}>
    <DashboardLayout>
      <p>Dashboard view</p>
    </DashboardLayout>
  </ThemeProvider>
);

/** The chat panel, open (visible) or closed (hidden but still mounted). */
const chat = () => document.getElementById("curri-chat");

beforeEach(() => {
  mockPathname = "/dashboard/jobs-for-you";
  useUiStore.setState({ chatRouteKey: null, chatOpenByRoute: {}, isChatDrawerOpen: false });
  window.localStorage.clear();
});

describe("DashboardLayout", () => {
  it("renders nothing on the server", () => {
    expect(renderToString(layout())).toBe("");
  });

  it("renders the nav, the top bar and the view after mount", () => {
    render(layout());

    expect(screen.getByText("Nav rail")).toBeInTheDocument();
    expect(screen.getByText("Top bar")).toBeInTheDocument();
    expect(screen.getByText("Dashboard view")).toBeInTheDocument();
    expect(screen.queryByText("Bottom nav")).not.toBeInTheDocument();
  });

  it("keeps the chat closed on a list", () => {
    render(layout());

    expect(chat()).not.toBeVisible();
    expect(screen.getByText("Nav rail")).toBeInTheDocument();
  });

  it("opens the chat in a CV workspace and keeps the nav", () => {
    mockPathname = "/dashboard/my-cvs/cv-1";
    render(layout());

    expect(chat()).toBeVisible();
    expect(screen.getByText("Nav rail")).toBeInTheDocument();
  });

  it("remembers the user's choice per route", () => {
    const { rerender } = render(layout());
    act(() => useUiStore.getState().setChatDrawerOpen(true));

    mockPathname = "/dashboard/my-cvs/cv-1";
    rerender(layout());
    fireEvent.click(screen.getByRole("button", { name: "Close chat" }));
    expect(chat()).not.toBeVisible();

    mockPathname = "/dashboard/jobs-for-you";
    rerender(layout());
    expect(chat()).toBeVisible();

    mockPathname = "/dashboard/cv-templates/tpl-1";
    rerender(layout());
    expect(chat()).toBeVisible();

    mockPathname = "/dashboard/my-cvs/cv-2";
    rerender(layout());
    expect(chat()).not.toBeVisible();
  });

  describe("on a phone", () => {
    const originalMatchMedia = window.matchMedia;
    beforeEach(() => {
      window.matchMedia = ((query: string) => ({
        matches: query.includes("max-width"),
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      })) as typeof window.matchMedia;
    });
    afterEach(() => {
      window.matchMedia = originalMatchMedia;
    });

    it("shows the bottom nav instead of the side nav, and the chat closed even in a workspace", () => {
      mockPathname = "/dashboard/my-cvs/cv-1";
      render(layout());

      expect(screen.getByText("Bottom nav")).toBeInTheDocument();
      expect(screen.queryByText("Nav rail")).not.toBeInTheDocument();
      expect(chat()).not.toBeVisible();
    });

    it("keeps the chat open when Curri opens it and then navigates to a workspace", () => {
      const { rerender } = render(layout());
      act(() => useUiStore.getState().setChatDrawerOpen(true));
      expect(chat()).toBeVisible();

      mockPathname = "/dashboard/my-cvs/cv-1";
      rerender(layout());

      expect(chat()).toBeVisible();
      expect(useUiStore.getState().chatOpenByRoute["cvs-workspace"]).toBe(true);
    });
  });
});
