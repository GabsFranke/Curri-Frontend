import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { useUser } from "@auth0/nextjs-auth0";
import Navbar from "../Navbar";

jest.mock("@auth0/nextjs-auth0");
jest.mock("@/hooks/useWaitlistEnabled", () => ({ useWaitlistEnabled: () => ({ enabled: false }) }));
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

/** Opens the mobile menu, for queries inside it. */
const openMobileMenu = () => {
  fireEvent.click(screen.getByRole("button", { name: "open mobile menu" }));
  return within(screen.getByRole("menu"));
};

beforeEach(() => {
  mockPathname = "/pricing";
  mockSearch = "";
  mockSearchPending = false;
});

describe("Navbar: the job board link", () => {
  it.each([
    ["a visitor", VISITOR],
    ["a signed-in user", MEMBER],
  ])("links the job board before Pricing for %s, on wide screens and in the mobile menu", (_label, user) => {
    mockUseUser.mockReturnValue(user);

    render(<Navbar />);

    const links = screen.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]);
    const jobs = links.findIndex(([text]) => text === "Jobs");
    expect(links[jobs]).toEqual(["Jobs", "/jobs"]);
    expect(links[jobs + 1]).toEqual(["Pricing", "/pricing"]);

    const menu = openMobileMenu();
    const items = menu.getAllByRole("menuitem").map((item) => [item.textContent, item.getAttribute("href")]);
    expect(items[0]).toEqual(["Jobs", "/jobs"]);
    expect(items[1]).toEqual(["Pricing", "/pricing"]);
  });
});

describe("Navbar: the blog link", () => {
  it.each([
    ["a visitor", VISITOR],
    ["a signed-in user", MEMBER],
  ])("links the blog after Pricing for %s, on wide screens and in the mobile menu", (_label, user) => {
    mockUseUser.mockReturnValue(user);

    render(<Navbar />);

    const links = screen.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]);
    const pricing = links.findIndex(([text]) => text === "Pricing");
    expect(links[pricing + 1]).toEqual(["Blog", "/blog"]);

    const menu = openMobileMenu();
    const items = menu.getAllByRole("menuitem").map((item) => [item.textContent, item.getAttribute("href")]);
    expect(items.slice(0, 3)).toEqual([
      ["Jobs", "/jobs"],
      ["Pricing", "/pricing"],
      ["Blog", "/blog"],
    ]);
  });
});

describe("Navbar: Login", () => {
  it("comes back to the dashboard everywhere but the job board", () => {
    mockUseUser.mockReturnValue(VISITOR);
    mockPathname = "/jobs/fixture/ext-1";
    mockSearch = "q=react";

    render(<Navbar />);

    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/auth/login?returnTo=/dashboard");
    expect(openMobileMenu().getByRole("link", { name: "Login" })).toHaveAttribute(
      "href",
      "/auth/login?returnTo=/dashboard"
    );
  });

  it("carries the job board's search into Jobs For You on the board", () => {
    mockUseUser.mockReturnValue(VISITOR);
    mockPathname = "/jobs";
    mockSearch = "q=react&where=AR&remote=true&page=2";

    render(<Navbar />);

    const href = `/auth/login?returnTo=${encodeURIComponent(
      "/dashboard/jobs-for-you?from=board&q=react&where=AR&remote=true"
    )}`;
    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute("href", href);
    expect(openMobileMenu().getByRole("link", { name: "Login" })).toHaveAttribute("href", href);
  });

  it("carries the bare board into Jobs For You too", () => {
    mockUseUser.mockReturnValue(VISITOR);
    mockPathname = "/jobs";

    render(<Navbar />);

    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute(
      "href",
      `/auth/login?returnTo=${encodeURIComponent("/dashboard/jobs-for-you?from=board")}`
    );
  });

  it("renders the navbar with the default Login while the search params are not known", () => {
    mockUseUser.mockReturnValue(VISITOR);
    mockSearchPending = true;

    render(<Navbar />);

    expect(screen.getByRole("link", { name: "Curri" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "Jobs" })).toHaveAttribute("href", "/jobs");
    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/auth/login?returnTo=/dashboard");
  });
});
