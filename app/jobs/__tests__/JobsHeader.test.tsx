import React from "react";
import { render, screen } from "@testing-library/react";
import { useUser } from "@auth0/nextjs-auth0";
import JobsHeader from "../JobsHeader";

jest.mock("@auth0/nextjs-auth0");

// Outside the board (a job's page, or no router): no search to carry.
let mockPathname: string | null = null;
let mockSearch: string | null = null;
jest.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
  useSearchParams: () => (mockSearch === null ? null : new URLSearchParams(mockSearch)),
}));

const mockUseUser = useUser as jest.Mock;

beforeEach(() => {
  mockPathname = null;
  mockSearch = null;
});

describe("JobsHeader", () => {
  it("links the title to /jobs and offers log in and sign up to visitors", () => {
    mockUseUser.mockReturnValue({ user: undefined, isLoading: false });

    render(<JobsHeader />);

    expect(screen.getByRole("link", { name: "Jobs" })).toHaveAttribute("href", "/jobs");
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/auth/login?returnTo=/dashboard/jobs-for-you"
    );
    expect(screen.getByRole("link", { name: "Sign up free" })).toHaveAttribute(
      "href",
      "/auth/login?screen_hint=signup&returnTo=/dashboard/jobs-for-you"
    );
  });

  it("carries the board's search into Jobs For You on the board", () => {
    mockUseUser.mockReturnValue({ user: undefined, isLoading: false });
    mockPathname = "/jobs";
    mockSearch = "q=react&where=AR&remote=true&page=2";

    render(<JobsHeader />);

    const returnTo = encodeURIComponent("/dashboard/jobs-for-you?from=board&q=react&where=AR&remote=true");
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", `/auth/login?returnTo=${returnTo}`);
    expect(screen.getByRole("link", { name: "Sign up free" })).toHaveAttribute(
      "href",
      `/auth/login?screen_hint=signup&returnTo=${returnTo}`
    );
  });

  it("sends signed-in users to Jobs For You instead", () => {
    mockUseUser.mockReturnValue({ user: { sub: "auth0|1" }, isLoading: false });

    render(<JobsHeader />);

    expect(screen.getByRole("link", { name: "Open Jobs For You" })).toHaveAttribute(
      "href",
      "/dashboard/jobs-for-you"
    );
    expect(screen.queryByRole("link", { name: "Log in" })).not.toBeInTheDocument();
  });
});
