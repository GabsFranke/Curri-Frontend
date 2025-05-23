import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import AuthButtons from "../AuthButtons"; // Adjust the import path as necessary

// Mock next/link
jest.mock("next/link", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return ({ children, href }: any) => {
    return <a href={href}>{children}</a>;
  };
});

// Mock SWR
jest.mock("swr", () => jest.fn());

describe("AuthButtons", () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { useUser } = require("@auth0/nextjs-auth0");

  beforeEach(() => {
    // Reset mocks before each test
    (useUser as jest.Mock).mockReset();
    (require("swr") as jest.Mock).mockReset();
  });

  it("renders Login button when user is not authenticated", () => {
    (useUser as jest.Mock).mockReturnValue({
      user: undefined,
      isLoading: false,
    });
    render(<AuthButtons />);
    expect(screen.getByRole("link", { name: /login/i })).toBeInTheDocument();
  });

  it("renders Logout button when user is authenticated", () => {
    (useUser as jest.Mock).mockReturnValue({
      user: { name: "Test User" },
      isLoading: false,
    });
    render(<AuthButtons />);
    expect(screen.getByRole("link", { name: /logout/i })).toBeInTheDocument();
  });

  it("renders nothing when loading", () => {
    (useUser as jest.Mock).mockReturnValue({
      user: undefined,
      isLoading: true,
    });
    render(<AuthButtons />);
    expect(screen.getByText(/loading.../i)).toBeInTheDocument();
  });
});
