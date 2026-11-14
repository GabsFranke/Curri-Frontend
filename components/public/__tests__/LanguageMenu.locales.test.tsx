/**
 * The footer's language menu with two live locales (en, es): the current language on the button,
 * every live language by its native name in the menu, each a link to the page being read in that
 * language, query string kept. The links are plain anchors: the default language's has no prefix.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import LanguageMenu from "../LanguageMenu";

jest.mock("@/i18n/routing", () => ({ routing: jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleRouting }));
jest.mock("@/i18n/navigation", () => jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleNavigation);
jest.mock("next-intl", () => ({ ...jest.requireActual("next-intl"), useLocale: () => mockLocale }));
jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  usePathname: () => mockPathname,
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
}));

let mockLocale = "en";
let mockPathname = "/pricing";

const renderMenu = () =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <NextIntlClientProvider locale={mockLocale}>
        <LanguageMenu />
      </NextIntlClientProvider>
    </ThemeProvider>
  );

afterEach(() => window.history.replaceState(null, "", "/"));

describe("LanguageMenu with two live locales", () => {
  it("shows the current language on its button and lists both by native name", () => {
    mockLocale = "en";
    mockPathname = "/pricing";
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
});
