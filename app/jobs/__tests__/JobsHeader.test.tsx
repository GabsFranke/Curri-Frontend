import React from "react";
import { render, screen } from "@testing-library/react";
import { useUser } from "@auth0/nextjs-auth0";
import JobsHeader from "../JobsHeader";

jest.mock("@auth0/nextjs-auth0");

const mockUseUser = useUser as jest.Mock;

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
