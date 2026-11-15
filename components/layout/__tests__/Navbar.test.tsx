/**
 * The public navbar: links, Log in (carrying the job board's search), Start
 * free, the signed-in Dashboard, the phone menu, and nothing in the dashboard.
 */

import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { useUser } from "@auth0/nextjs-auth0";
import Navbar from "../Navbar";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";

const theme = createAppTheme("dark");
/** The Navbar as the app renders it, inside the theme. */
const app = () => (
  <ThemeProvider theme={theme}>
    <Navbar />
  </ThemeProvider>
);

jest.mock("@auth0/nextjs-auth0");
jest.mock("@/components/billing", () => ({ BalanceDisplayContainer: () => null }));

let mockPathname = "/pricing";
let mockSearch = "";
/** Search params not known yet: what a statically prerendered page sees. */
let mockSearchPending = false;
jest.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
  useSearchParams: () => {
    if (mockSearchPending) throw new Promise(() => {});
    return new URLSearchParams(mockSearch);
  },
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));

const mockUseUser = useUser as jest.Mock;

const VISITOR = { user: undefined, isLoading: false };
const MEMBER = { user: { sub: "auth0|1", name: "Ada" }, isLoading: false };
const LOADING = { user: undefined, isLoading: true };

const DEFAULT_LOG_IN = "/auth/login?returnTo=/dashboard";
const START_FREE = "/auth/login?screen_hint=signup&returnTo=/dashboard";
const LINKS = [
  ["Jobs", "/jobs"],
  ["Features", "/features"],
  ["Templates", "/templates"],
  ["Pricing", "/pricing"],
  ["Blog", "/blog"],
];

const menuButton = () => screen.getByRole("button", { name: "Open menu" });
const phoneMenu = () => screen.queryByRole("navigation", { name: "Menu" });
const linksOf = (element: HTMLElement) =>
  within(element)
    .getAllByRole("link")
    .map((link) => [link.textContent, link.getAttribute("href")]);

beforeEach(() => {
  mockPathname = "/pricing";
  mockSearch = "";
  mockSearchPending = false;
  mockUseUser.mockReturnValue(VISITOR);
});

describe("Navbar: links", () => {
  it.each([
    ["a visitor", VISITOR],
    ["a signed-in user", MEMBER],
  ])("links the logo home and Jobs, Features, Templates, Pricing and Blog for %s", (_label, user) => {
    mockUseUser.mockReturnValue(user);

    render(app());

    expect(screen.getByRole("link", { name: "Curri" })).toHaveAttribute("href", "/");
    expect(linksOf(screen.getByRole("navigation", { name: "Main" }))).toEqual(LINKS);
  });

  it("has no theme selector", () => {
    render(app());

    expect(screen.queryByRole("button", { name: /theme/i })).not.toBeInTheDocument();
  });
});

describe("Navbar: visitors", () => {
  it("offers Log in back to the dashboard and Start free to sign up", () => {
    render(app());

    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", DEFAULT_LOG_IN);
    expect(screen.getByRole("link", { name: "Start free" })).toHaveAttribute("href", START_FREE);
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
  });

  it("keeps Log in back to the dashboard on a job's page", () => {
    mockPathname = "/jobs/fixture/ext-1";
    mockSearch = "q=react";

    render(app());

    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", DEFAULT_LOG_IN);
  });

  it("carries the job board's search into Jobs For You on the board, in the bar and the menu", () => {
    mockPathname = "/jobs";
    mockSearch = "q=react&where=AR&remote=true&page=2";

    render(app());
    fireEvent.click(menuButton());

    const href = `/auth/login?returnTo=${encodeURIComponent(
      "/dashboard/jobs-for-you?from=board&q=react&where=AR&remote=true"
    )}`;
    const logIns = screen.getAllByRole("link", { name: "Log in" });
    expect(logIns).toHaveLength(2);
    for (const link of logIns) expect(link).toHaveAttribute("href", href);
  });

  it("carries the bare board into Jobs For You too", () => {
    mockPathname = "/jobs";

    render(app());

    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      `/auth/login?returnTo=${encodeURIComponent("/dashboard/jobs-for-you?from=board")}`
    );
  });

  it("renders with the default Log in while the search params are not known", () => {
    mockPathname = "/jobs";
    mockSearchPending = true;

    render(app());

    expect(screen.getByRole("link", { name: "Curri" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Jobs" })).toHaveAttribute("href", "/jobs");
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", DEFAULT_LOG_IN);
  });
});

describe("Navbar: signed in", () => {
  it("offers the dashboard and the account menu instead of Log in and Start free", () => {
    mockUseUser.mockReturnValue(MEMBER);

    render(app());

    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/dashboard");
    expect(screen.getByRole("button", { name: "Account: Ada" })).toHaveAttribute("aria-haspopup", "menu");
    expect(screen.queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Start free" })).not.toBeInTheDocument();
  });

  it("keeps the Theme item out of the account menu: public pages always use the default theme", () => {
    mockUseUser.mockReturnValue(MEMBER);

    render(app());
    fireEvent.click(screen.getByRole("button", { name: "Account: Ada" }));

    expect(within(screen.getByRole("menu")).queryByRole("menuitem", { name: /theme/i })).not.toBeInTheDocument();
  });

  it("shows neither Log in nor the dashboard while the session loads", () => {
    mockUseUser.mockReturnValue(LOADING);

    render(app());
    fireEvent.click(menuButton());

    expect(screen.queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Jobs" })).toHaveLength(2);
  });
});

describe("Navbar: the language", () => {
  it("is a button in the bar showing the code, named by the language", () => {
    render(app());

    const button = screen.getByRole("button", { name: "Language: English (EN)" });
    expect(button).toHaveTextContent("EN");
    expect(button).toHaveAttribute("aria-haspopup", "true");
  });

  it("is the phone menu's last row too, by its name (the bar's button is hidden on phones)", () => {
    render(app());
    fireEvent.click(menuButton());

    const rows = within(phoneMenu() as HTMLElement).getAllByRole("button");
    expect(rows[rows.length - 1]).toHaveTextContent("English");
  });

  it("is there for a signed-in user, beside the dashboard", () => {
    mockUseUser.mockReturnValue(MEMBER);

    render(app());

    expect(screen.getByRole("button", { name: "Language: English (EN)" })).toBeInTheDocument();
  });
});

describe("Navbar: the phone menu", () => {
  it("opens below the bar with the five links and Log in, and closes again", () => {
    render(app());
    const button = menuButton();
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(phoneMenu()).not.toBeInTheDocument();

    fireEvent.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");
    const menu = phoneMenu() as HTMLElement;
    expect(button).toHaveAttribute("aria-controls", menu.id);
    expect(linksOf(menu)).toEqual([...LINKS, ["Log in", DEFAULT_LOG_IN]]);

    fireEvent.click(button);
    expect(phoneMenu()).not.toBeInTheDocument();
  });

  it("lists the dashboard for a signed-in user", () => {
    mockUseUser.mockReturnValue(MEMBER);

    render(app());
    fireEvent.click(menuButton());

    expect(linksOf(phoneMenu() as HTMLElement)).toEqual([...LINKS, ["Dashboard", "/dashboard"]]);
  });

  it("closes when a link is chosen", () => {
    render(app());
    fireEvent.click(menuButton());

    fireEvent.click(within(phoneMenu() as HTMLElement).getByRole("link", { name: "Pricing" }));

    expect(phoneMenu()).not.toBeInTheDocument();
    expect(menuButton()).toHaveAttribute("aria-expanded", "false");
  });
});

describe("Navbar: in the dashboard", () => {
  it.each(["/dashboard", "/dashboard/cvs"])("renders nothing on %s", (path) => {
    mockPathname = path;

    const { container } = render(app());

    expect(container).toBeEmptyDOMElement();
  });
});
