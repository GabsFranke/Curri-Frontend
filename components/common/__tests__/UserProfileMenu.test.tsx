import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useBillingStore } from "@/store/billingStore";
import UserProfileMenu from "../UserProfileMenu";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));

let mockUser: { name?: string; nickname?: string; email?: string; picture?: string } | undefined;
let mockLoading = false;
jest.mock("@auth0/nextjs-auth0", () => ({ useUser: () => ({ user: mockUser, isLoading: mockLoading }) }));

const mockFetchBalance = jest.fn();
const theme = createAppTheme();
const renderMenu = (props: React.ComponentProps<typeof UserProfileMenu> = {}) =>
  render(
    <ThemeProvider theme={theme}>
      <UserProfileMenu {...props} />
    </ThemeProvider>
  );

beforeEach(() => {
  mockUser = { name: "Maya Patel", email: "maya@curri.demo" };
  mockLoading = false;
  mockPush.mockClear();
  mockFetchBalance.mockClear();
  useBillingStore.setState({ balanceCents: 482, fetchBalance: mockFetchBalance });
});

describe("UserProfileMenu", () => {
  it("opens from the avatar on who is signed in, Settings, Billing with the balance, and Log out", () => {
    renderMenu();

    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));

    const menu = screen.getByRole("menu");
    expect(menu).toHaveTextContent("Maya Patel");
    expect(menu).toHaveTextContent("maya@curri.demo");
    expect(within(menu).getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Settings",
      "Billing$4.82",
      "Log out",
    ]);
    expect(within(menu).getByRole("menuitem", { name: "Settings" })).toHaveAttribute("href", "/dashboard/settings");
    expect(within(menu).getByRole("menuitem", { name: /Billing/ })).toHaveAttribute("href", "/dashboard/billing");
    expect(mockFetchBalance).toHaveBeenCalled();
  });

  it("logs out from its last item", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));

    fireEvent.click(screen.getByRole("menuitem", { name: "Log out" }));

    expect(mockPush).toHaveBeenCalledWith("/auth/logout");
  });

  it("shows the name and email in the row trigger", () => {
    renderMenu({ variant: "row" });

    const trigger = screen.getByRole("button", { name: /Maya Patel/ });
    expect(trigger).toHaveTextContent("maya@curri.demo");
    expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("names an email sign-up (whose name is its email) by its nickname, with the email under it", () => {
    mockUser = { name: "blog-bot@curri.demo", nickname: "blog-bot", email: "blog-bot@curri.demo" };
    renderMenu({ variant: "row" });

    const trigger = screen.getByRole("button", { name: /blog-bot/ });
    expect(trigger).toHaveTextContent(/^Bblog-botblog-bot@curri\.demo$/);
  });

  it("is a Login button when signed out", () => {
    mockUser = undefined;
    renderMenu({ loginHref: "/auth/login?returnTo=/jobs" });

    expect(screen.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/auth/login?returnTo=/jobs");
  });
});
