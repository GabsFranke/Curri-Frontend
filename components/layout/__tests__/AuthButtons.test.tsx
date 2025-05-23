import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import AuthButtons from "../AuthButtons"; // Adjust the import path as necessary
import { useUser } from "@auth0/nextjs-auth0"; // Import useUser
import swr from "swr"; // Import swr

// Mock next/link
jest.mock("next/link", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const MockedLink = ({ children, href }: any) => {
    return <a href={href}>{children}</a>;
  };
  MockedLink.displayName = "MockNextLink"; // Add displayName for react/display-name
  return MockedLink;
});

// Mock SWR
jest.mock("swr", () => jest.fn()); // This mock remains

describe("AuthButtons", () => {
  // useUser is now imported, the eslint-disable and require for it are removed.

  beforeEach(() => {
    // Reset mocks before each test
    (useUser as jest.Mock).mockReset();
    (swr as jest.Mock).mockReset(); // Use imported swr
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
