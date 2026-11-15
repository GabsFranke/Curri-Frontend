/**
 * The language menu with two live locales (en, es): the current language on the button (its name in the
 * footer, its code in the top bar), every live language by its native name in the menu, each a link to the
 * page being read in that language, query string kept. The links are plain anchors: the default language's
 * has no prefix. Signed in, a choice is saved as the account's language before the page loads.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { setLanguagePreference } from "@/lib/api/users";
import { loadPage } from "@/lib/i18n/loadPage";
import messages from "../../../messages/en";
import LanguageMenu from "../LanguageMenu";

jest.mock("@/i18n/routing", () => ({ routing: jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleRouting }));
jest.mock("@/i18n/navigation", () => jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleNavigation);
jest.mock("next-intl", () => ({ ...jest.requireActual("next-intl"), useLocale: () => mockLocale }));
jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  usePathname: () => mockPathname,
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
}));
jest.mock("@auth0/nextjs-auth0", () => ({ useUser: () => ({ user: mockUser, isLoading: mockLoading }) }));
jest.mock("@/lib/api/users", () => ({ setLanguagePreference: jest.fn() }));
jest.mock("@/lib/i18n/loadPage", () => ({ loadPage: jest.fn() }));

let mockLocale = "en";
let mockPathname = "/pricing";
let mockUser: { name: string } | undefined;
let mockLoading = false;

const mockSave = setLanguagePreference as jest.MockedFunction<typeof setLanguagePreference>;

const tree = (variant?: "footer" | "bar" | "row") => (
  <ThemeProvider theme={createAppTheme("dark")}>
    <NextIntlClientProvider locale={mockLocale} messages={messages}>
      <LanguageMenu variant={variant} />
    </NextIntlClientProvider>
  </ThemeProvider>
);

const renderMenu = (variant?: "footer" | "bar" | "row") => render(tree(variant));

beforeEach(() => {
  mockLocale = "en";
  mockPathname = "/pricing";
  mockUser = undefined;
  mockLoading = false;
  mockSave.mockReset().mockResolvedValue(undefined);
  (loadPage as jest.Mock).mockReset();
});

afterEach(() => window.history.replaceState(null, "", "/"));

/** Clicks a link and says whether the page let the browser follow it (jsdom cannot, so it is stopped after). */
function followed(link: HTMLElement): boolean {
  let prevented = false;
  const stop = (event: Event) => {
    prevented = event.defaultPrevented;
    event.preventDefault();
  };
  window.addEventListener("click", stop);
  fireEvent.click(link);
  window.removeEventListener("click", stop);
  return !prevented;
}

describe("LanguageMenu with two live locales", () => {
  it("shows the current language on its button and lists both by native name", () => {
    renderMenu();

    fireEvent.click(screen.getByRole("button", { name: "English" }));

    expect(screen.getByRole("menuitem", { name: "English" })).toHaveAttribute("href", "/pricing");
    expect(screen.getByRole("menuitem", { name: "Español" })).toHaveAttribute("href", "/es/pricing");
    expect(screen.getByRole("menuitem", { name: "Español" })).toHaveAttribute("lang", "es");
  });

  it("links from a Spanish page to the same page in English, unprefixed, and keeps the query string", () => {
    mockLocale = "es";
    // The path as the i18n navigation reports it: without the locale prefix.
    mockPathname = "/jobs";
    window.history.replaceState(null, "", "/es/jobs?q=react&remote=true");
    renderMenu();

    fireEvent.click(screen.getByRole("button", { name: "Español" }));

    expect(screen.getByRole("menuitem", { name: "English" })).toHaveAttribute("href", "/jobs?q=react&remote=true");
    // The current language's own link, prefixed.
    expect(screen.getByRole("menuitem", { name: "Español" })).toHaveAttribute("href", "/es/jobs?q=react&remote=true");
  });

  it("shows the code in the top bar, named by the language, with the same links", () => {
    mockLocale = "es";
    renderMenu("bar");

    // The name holds the code it shows.
    const button = screen.getByRole("button", { name: "Language: Español (ES)" });
    expect(button).toHaveTextContent("ES");
    fireEvent.click(button);

    expect(screen.getByRole("menuitem", { name: "English" })).toHaveAttribute("href", "/pricing");
  });

  it("leaves a visitor's choice to its link: nothing is saved", () => {
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "English" }));

    expect(followed(screen.getByRole("menuitem", { name: "Español" }))).toBe(true);
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("saves a signed-in user's choice as the account's language, then loads the page in it", async () => {
    mockUser = { name: "Ada" };
    window.history.replaceState(null, "", "/pricing?plan=pro");
    renderMenu("bar");
    fireEvent.click(screen.getByRole("button", { name: "Language: English (EN)" }));

    expect(followed(screen.getByRole("menuitem", { name: "Español" }))).toBe(false);

    await waitFor(() => expect(loadPage).toHaveBeenCalledWith("/es/pricing?plan=pro"));
    expect(mockSave).toHaveBeenCalledWith("es");
    expect(mockSave.mock.invocationCallOrder[0]).toBeLessThan((loadPage as jest.Mock).mock.invocationCallOrder[0]);
  });

  it("keeps a signed-in user on the page and says so when the save fails", async () => {
    mockUser = { name: "Ada" };
    mockSave.mockRejectedValue(new Error("down"));
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "English" }));

    fireEvent.click(screen.getByRole("menuitem", { name: "Español" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save your language. Please try again.");
    expect(loadPage).not.toHaveBeenCalled();
  });

  it("waits for the session before following a pick made while it loads, then saves a signed-in user's", async () => {
    mockLoading = true;
    const { rerender } = renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "English" }));

    expect(followed(screen.getByRole("menuitem", { name: "Español" }))).toBe(false);
    expect(loadPage).not.toHaveBeenCalled();

    mockLoading = false;
    mockUser = { name: "Ada" };
    rerender(tree());

    await waitFor(() => expect(loadPage).toHaveBeenCalledWith("/es/pricing"));
    expect(mockSave).toHaveBeenCalledWith("es");
    expect(mockSave.mock.invocationCallOrder[0]).toBeLessThan((loadPage as jest.Mock).mock.invocationCallOrder[0]);
  });

  it("loads a visitor's pick made while the session loads once it is known, saving nothing", async () => {
    mockLoading = true;
    const { rerender } = renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    followed(screen.getByRole("menuitem", { name: "Español" }));

    mockLoading = false;
    rerender(tree());

    await waitFor(() => expect(loadPage).toHaveBeenCalledWith("/es/pricing"));
    expect(mockSave).not.toHaveBeenCalled();
  });

  it("drops a failed save's message when the menu opens again", async () => {
    mockUser = { name: "Ada" };
    mockSave.mockRejectedValue(new Error("down"));
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "English" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Español" }));
    await screen.findByRole("alert");

    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "English" }));

    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("only closes for the language already shown", async () => {
    mockUser = { name: "Ada" };
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "English" }));

    expect(followed(screen.getByRole("menuitem", { name: "English" }))).toBe(false);
    expect(mockSave).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  });
});
