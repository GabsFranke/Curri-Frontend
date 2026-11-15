/**
 * The Language setting with two live locales (en, es): both listed by native name, the current one
 * checked; choosing the other saves it, then loads the same page in it, query string kept.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { setLanguagePreference } from "@/lib/api/users";
import { loadPage } from "@/lib/i18n/loadPage";
import messages from "../../../../messages/en";
import LanguageChoice from "../LanguageChoice";

jest.mock("@/i18n/routing", () => ({ routing: jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleRouting }));
jest.mock("@/i18n/navigation", () => jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleNavigation);
jest.mock("next-intl", () => ({ ...jest.requireActual("next-intl"), useLocale: () => mockLocale }));
jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  usePathname: () => mockPathname,
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
}));
jest.mock("@/lib/api/users", () => ({ setLanguagePreference: jest.fn() }));
jest.mock("@/lib/i18n/loadPage", () => ({ loadPage: jest.fn() }));

let mockLocale = "en";
let mockPathname = "/dashboard/settings";

const mockSave = setLanguagePreference as jest.MockedFunction<typeof setLanguagePreference>;

const renderChoice = () =>
  render(
    <ThemeProvider theme={createAppTheme("dark")}>
      <NextIntlClientProvider locale={mockLocale} messages={messages}>
        <LanguageChoice />
      </NextIntlClientProvider>
    </ThemeProvider>
  );

afterEach(() => window.history.replaceState(null, "", "/"));

describe("LanguageChoice with two live locales", () => {
  beforeEach(() => {
    mockLocale = "en";
    mockPathname = "/dashboard/settings";
    mockSave.mockResolvedValue(undefined);
  });

  it("lists both languages by native name with the page's language checked", () => {
    mockLocale = "es";
    renderChoice();

    expect(screen.getByRole("radiogroup", { name: "Language" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Español" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "English" })).not.toBeChecked();
  });

  it("saves the choice, then loads the same page in that language with its query string", async () => {
    window.history.replaceState(null, "", "/dashboard/settings?tab=1");
    renderChoice();

    fireEvent.click(screen.getByRole("radio", { name: "Español" }));

    await waitFor(() => expect(loadPage).toHaveBeenCalledWith("/es/dashboard/settings?tab=1"));
    expect(mockSave).toHaveBeenCalledWith("es");
    expect(mockSave.mock.invocationCallOrder[0]).toBeLessThan((loadPage as jest.Mock).mock.invocationCallOrder[0]);
  });

  it("loads the default language's page without a prefix", async () => {
    mockLocale = "es";
    renderChoice();

    fireEvent.click(screen.getByRole("radio", { name: "English" }));

    await waitFor(() => expect(loadPage).toHaveBeenCalledWith("/dashboard/settings"));
  });

  it("does nothing for the language already shown", () => {
    renderChoice();

    fireEvent.click(screen.getByRole("radio", { name: "English" }));

    expect(mockSave).not.toHaveBeenCalled();
    expect(loadPage).not.toHaveBeenCalled();
  });

  it("stays on the page and says so when the save fails", async () => {
    mockSave.mockRejectedValue(new Error("down"));
    renderChoice();

    fireEvent.click(screen.getByRole("radio", { name: "Español" }));

    expect(await screen.findByText("Could not save your language. Please try again.")).toBeInTheDocument();
    expect(loadPage).not.toHaveBeenCalled();
    expect(screen.getByRole("radio", { name: "Español" })).not.toBeDisabled();
  });
});
