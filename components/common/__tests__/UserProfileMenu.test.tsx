import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { setLanguagePreference } from "@/lib/api/users";
import { loadPage } from "@/lib/i18n/loadPage";
import { useBillingStore } from "@/store/billingStore";
import { useUiStore } from "@/store/uiStore";
import messages from "../../../messages/en";
import UserProfileMenu from "../UserProfileMenu";

let mockUser: { name?: string; nickname?: string; email?: string; picture?: string } | undefined;
let mockLoading = false;
jest.mock("@auth0/nextjs-auth0", () => ({ useUser: () => ({ user: mockUser, isLoading: mockLoading }) }));
// Two live locales (en, es), so a language choice loads a real URL of the other one.
jest.mock("@/i18n/routing", () => ({ routing: jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleRouting }));
jest.mock("@/i18n/navigation", () => jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleNavigation);
jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  usePathname: () => "/dashboard/cvs",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
}));
jest.mock("@/lib/api/users", () => ({ ...jest.requireActual("@/lib/api/users"), setLanguagePreference: jest.fn() }));
jest.mock("@/lib/i18n/loadPage", () => ({ loadPage: jest.fn() }));

const mockSave = setLanguagePreference as jest.MockedFunction<typeof setLanguagePreference>;

const mockFetchBalance = jest.fn();
const theme = createAppTheme();
const renderMenu = (props: React.ComponentProps<typeof UserProfileMenu> = {}) =>
  render(
    <ThemeProvider theme={theme}>
      <NextIntlClientProvider locale="en" messages={messages}>
        <UserProfileMenu {...props} />
      </NextIntlClientProvider>
    </ThemeProvider>
  );

beforeEach(() => {
  mockUser = { name: "Maya Patel", email: "maya@curri.demo" };
  mockLoading = false;
  mockFetchBalance.mockClear();
  useUiStore.setState({ theme: "github-dark" });
  useBillingStore.setState({ balanceCents: 482, fetchBalance: mockFetchBalance });
  mockSave.mockReset().mockResolvedValue(undefined);
  (loadPage as jest.Mock).mockReset();
  window.history.replaceState(null, "", "/");
});

describe("UserProfileMenu", () => {
  it("opens from the avatar on who is signed in, Settings, Billing with the balance, Theme, Language and Log out", () => {
    renderMenu();

    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));

    const menu = screen.getByRole("menu");
    expect(menu).toHaveTextContent("Maya Patel");
    expect(menu).toHaveTextContent("maya@curri.demo");
    expect(within(menu).getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Settings",
      "Billing$4.82",
      "ThemeGitHub Dark",
      "LanguageEnglish",
      "Log out",
    ]);
    expect(within(menu).getByRole("menuitem", { name: "Settings" })).toHaveAttribute("href", "/dashboard/settings");
    expect(within(menu).getByRole("menuitem", { name: /Billing/ })).toHaveAttribute("href", "/dashboard/billing");
    expect(mockFetchBalance).toHaveBeenCalled();
  });

  it("puts focus on Settings when it opens, and the arrow keys move between its items", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));
    const menu = within(screen.getByRole("menu"));
    const press = (key: string) => fireEvent.keyDown(document.activeElement as HTMLElement, { key });

    // The "who is signed in" header is not an item: focus starts on Settings.
    expect(menu.getByRole("menuitem", { name: "Settings" })).toHaveFocus();
    press("ArrowDown");
    expect(menu.getByRole("menuitem", { name: /Billing/ })).toHaveFocus();
    press("ArrowDown");
    expect(menu.getByRole("menuitem", { name: /^Theme/ })).toHaveFocus();
    press("ArrowDown");
    expect(menu.getByRole("menuitem", { name: /^Language/ })).toHaveFocus();
    press("ArrowDown");
    expect(menu.getByRole("menuitem", { name: "Log out" })).toHaveFocus();
    press("ArrowDown");
    expect(menu.getByRole("menuitem", { name: "Settings" })).toHaveFocus();
    press("ArrowUp");
    expect(menu.getByRole("menuitem", { name: "Log out" })).toHaveFocus();
  });

  it("lists the themes under a Back row when Theme is chosen, with the current one marked", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));

    fireEvent.click(screen.getByRole("menuitem", { name: /^Theme/ }));

    const menu = screen.getByRole("menu");
    expect(within(menu).getByRole("menuitem", { name: "Back" })).toBeInTheDocument();
    expect(within(menu).queryByRole("menuitem", { name: "Settings" })).not.toBeInTheDocument();
    expect(within(menu).getByRole("menuitemradio", { name: "GitHub Dark" })).toHaveAttribute("aria-checked", "true");
    expect(within(menu).getAllByRole("menuitemradio").filter((item) => item.getAttribute("aria-checked") === "true")).toHaveLength(1);
    // Focus moves into the list, onto the current theme.
    expect(within(menu).getByRole("menuitemradio", { name: "GitHub Dark" })).toHaveFocus();
  });

  it("sets the chosen theme through the store and keeps the list open", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Theme/ }));
    // The current theme's group is the one open; open every group to find a light one.
    for (const heading of screen.getAllByRole("menuitem", { expanded: false })) fireEvent.click(heading);
    const other = screen.getAllByRole("menuitemradio").find((item) => item.getAttribute("aria-checked") === "false") as HTMLElement;

    fireEvent.click(other);

    expect(useUiStore.getState().theme).not.toBe("github-dark");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(other).toHaveAttribute("aria-checked", "true");
  });

  it("keeps a closed group's themes out of focus, the accessibility tree and the arrow keys", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Theme/ }));
    const menu = screen.getByRole("menu");

    // Only the current theme's group (the dark one) is open: the other groups' themes are not announced.
    const announced = within(menu).getAllByRole("menuitemradio");
    expect(announced.length).toBeGreaterThan(0);
    const closed = Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitemradio"][aria-hidden="true"]'));
    expect(closed.length).toBeGreaterThan(0);
    for (const item of closed) {
      expect(announced).not.toContain(item);
      expect(item).toHaveAttribute("aria-disabled", "true");
      expect(item).toHaveAttribute("inert");
    }

    // ArrowDown from the last open theme of the dark group lands on the next heading, not on a hidden theme.
    const lastOpen = announced[announced.length - 1];
    lastOpen.focus();
    fireEvent.keyDown(lastOpen, { key: "ArrowDown" });
    const headings = within(menu).getAllByRole("menuitem", { expanded: false });
    expect(headings).toContain(document.activeElement);

    // Opening that group (the open one closes) announces its themes, and the arrow keys reach them.
    fireEvent.click(document.activeElement as HTMLElement);
    expect(document.activeElement).toHaveAttribute("aria-expanded", "true");
    expect(within(menu).getAllByRole("menuitemradio")).not.toContain(lastOpen);
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowDown" });
    expect(document.activeElement).toHaveAttribute("role", "menuitemradio");
  });

  it("goes back to the account view with Back or Escape, and Escape there closes the menu", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));

    fireEvent.click(screen.getByRole("menuitem", { name: /^Theme/ }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Back" }));
    expect(screen.getByRole("menuitem", { name: "Settings" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /^Theme/ })).toHaveFocus();

    fireEvent.click(screen.getByRole("menuitem", { name: /^Theme/ }));
    fireEvent.keyDown(screen.getByRole("menuitem", { name: "Back" }), { key: "Escape" });
    expect(screen.getByRole("menuitem", { name: "Settings" })).toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole("menuitem", { name: "Settings" }), { key: "Escape" });
    return waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  });

  it("has no Theme item when showTheme is off (the public pages)", () => {
    renderMenu({ showTheme: false });
    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));

    expect(within(screen.getByRole("menu")).getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Settings",
      "Billing$4.82",
      "LanguageEnglish",
      "Log out",
    ]);
  });

  it("logs out from its last item, a plain link so Auth0 gets a full page load", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));

    const logout = screen.getByRole("menuitem", { name: "Log out" });
    expect(logout).toHaveAttribute("href", "/auth/logout");

    fireEvent.click(logout);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  it("removes the stored chat ids and CV filters when logging out, so the next user starts clean", () => {
    for (const key of ["chat-session-storage", "cv-management-storage", "cv-view-storage"]) localStorage.setItem(key, "{}");
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));

    fireEvent.click(screen.getByRole("menuitem", { name: "Log out" }));

    for (const key of ["chat-session-storage", "cv-management-storage", "cv-view-storage"]) {
      expect(localStorage.getItem(key)).toBeNull();
    }
  });

  it("names an email sign-up (whose name is its email) by its nickname, with the email under it", () => {
    mockUser = { name: "blog-bot@curri.demo", nickname: "blog-bot", email: "blog-bot@curri.demo" };
    renderMenu();

    fireEvent.click(screen.getByRole("button", { name: "Account: blog-bot" }));

    expect(screen.getByRole("menu")).toHaveTextContent(/^Bblog-botblog-bot@curri\.demo/);
  });

  it("lists the languages by native name under a Back row when Language is chosen, the current one marked and focused", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));

    fireEvent.click(screen.getByRole("menuitem", { name: /^Language/ }));

    const menu = within(screen.getByRole("menu"));
    expect(menu.getByRole("menuitem", { name: "Back" })).toBeInTheDocument();
    expect(menu.getAllByRole("menuitemradio").map((item) => item.textContent)).toEqual(["English", "Español"]);
    expect(menu.getByRole("menuitemradio", { name: "Español" })).toHaveAttribute("lang", "es");
    expect(menu.getByRole("menuitemradio", { name: "English" })).toHaveAttribute("aria-checked", "true");
    expect(menu.getByRole("menuitemradio", { name: "English" })).toHaveFocus();
  });

  it("saves the chosen language as the account's, then loads the same page in it with its query string", async () => {
    window.history.replaceState(null, "", "/dashboard/cvs?view=list");
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Language/ }));

    fireEvent.click(screen.getByRole("menuitemradio", { name: "Español" }));

    await waitFor(() => expect(loadPage).toHaveBeenCalledWith("/es/dashboard/cvs?view=list"));
    expect(mockSave).toHaveBeenCalledWith("es");
    expect(mockSave.mock.invocationCallOrder[0]).toBeLessThan((loadPage as jest.Mock).mock.invocationCallOrder[0]);
  });

  it("closes without saving or loading for the language already shown", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Language/ }));

    fireEvent.click(screen.getByRole("menuitemradio", { name: "English" }));

    expect(mockSave).not.toHaveBeenCalled();
    expect(loadPage).not.toHaveBeenCalled();
    return waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  });

  it("stays on the page and says so in the list when the save fails", async () => {
    mockSave.mockRejectedValue(new Error("down"));
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Language/ }));

    fireEvent.click(screen.getByRole("menuitemradio", { name: "Español" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save your language. Please try again.");
    expect(loadPage).not.toHaveBeenCalled();
    expect(screen.getByRole("menuitemradio", { name: "English" })).toHaveAttribute("aria-checked", "true");
  });

  it("drops a failed save's message when the languages are shown again", async () => {
    mockSave.mockRejectedValue(new Error("down"));
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Language/ }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Español" }));
    await screen.findByRole("alert");

    fireEvent.click(screen.getByRole("menuitem", { name: "Back" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Language/ }));

    expect(screen.getByRole("menuitemradio", { name: "English" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("goes back from the languages to the account view with focus on Language", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Account: Maya Patel" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /^Language/ }));

    fireEvent.keyDown(screen.getByRole("menuitem", { name: "Back" }), { key: "Escape" });

    expect(screen.getByRole("menuitem", { name: "Settings" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /^Language/ })).toHaveFocus();
  });

  it("is a Log in button when signed out", () => {
    mockUser = undefined;
    renderMenu({ loginHref: "/auth/login?returnTo=/jobs" });

    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/auth/login?returnTo=/jobs");
  });
});
