/**
 * The dashboard follows the saved language, with two live locales (en, es): it loads the same page in a
 * live saved language that differs from the page's, saves the page's language once when none is saved,
 * and leaves a saved language that is not live alone.
 */

import type { ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { getLanguagePreference, setLanguagePreference } from "@/lib/api/users";
import { loadPage } from "@/lib/i18n/loadPage";
import { useLanguagePreference } from "../useLanguagePreference";

jest.mock("@/i18n/routing", () => ({ routing: jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleRouting }));
jest.mock("@/i18n/navigation", () => jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleNavigation);
jest.mock("next-intl", () => ({ ...jest.requireActual("next-intl"), useLocale: () => mockLocale }));
jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  usePathname: () => mockPathname,
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
}));
jest.mock("@/lib/api/users", () => ({ getLanguagePreference: jest.fn(), setLanguagePreference: jest.fn() }));
jest.mock("@/lib/i18n/loadPage", () => ({ loadPage: jest.fn() }));
jest.mock("@/lib/logger");

let mockLocale = "en";
let mockPathname = "/dashboard/my-cvs";

const mockGet = getLanguagePreference as jest.MockedFunction<typeof getLanguagePreference>;
const mockSet = setLanguagePreference as jest.MockedFunction<typeof setLanguagePreference>;

const wrapper = ({ children }: { children: ReactNode }) => (
  <NextIntlClientProvider locale={mockLocale}>{children}</NextIntlClientProvider>
);

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("useLanguagePreference", () => {
  beforeEach(() => {
    mockLocale = "en";
    mockPathname = "/dashboard/my-cvs";
    mockSet.mockResolvedValue(undefined);
  });
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("replaces the page with the same page in a live saved language, query string kept", async () => {
    mockGet.mockResolvedValue("es");
    window.history.replaceState(null, "", "/dashboard/my-cvs?sort=new");

    renderHook(() => useLanguagePreference(true), { wrapper });

    await waitFor(() => expect(loadPage).toHaveBeenCalledWith("/es/dashboard/my-cvs?sort=new", true));
    expect(mockSet).not.toHaveBeenCalled();
  });

  it("goes back to the default language's unprefixed page", async () => {
    mockLocale = "es";
    mockGet.mockResolvedValue("en");

    renderHook(() => useLanguagePreference(true), { wrapper });

    await waitFor(() => expect(loadPage).toHaveBeenCalledWith("/dashboard/my-cvs", true));
  });

  it("does nothing when the saved language is the page's", async () => {
    mockLocale = "es";
    mockGet.mockResolvedValue("es");

    renderHook(() => useLanguagePreference(true), { wrapper });
    await settle();

    expect(loadPage).not.toHaveBeenCalled();
    expect(mockSet).not.toHaveBeenCalled();
  });

  it("ignores a saved language that is not live, and keeps it", async () => {
    mockGet.mockResolvedValue("fr");

    renderHook(() => useLanguagePreference(true), { wrapper });
    await settle();

    expect(loadPage).not.toHaveBeenCalled();
    expect(mockSet).not.toHaveBeenCalled();
  });

  it("saves the page's language once when none is saved", async () => {
    mockLocale = "es";
    mockGet.mockResolvedValue(undefined);

    const { rerender } = renderHook(() => useLanguagePreference(true), { wrapper });
    await waitFor(() => expect(mockSet).toHaveBeenCalledWith("es"));
    rerender();
    await settle();

    expect(mockSet).toHaveBeenCalledTimes(1);
    expect(loadPage).not.toHaveBeenCalled();
  });

  it("waits until the user is known, and asks once", async () => {
    mockGet.mockResolvedValue("en");

    const { rerender } = renderHook(({ known }) => useLanguagePreference(known), { initialProps: { known: false }, wrapper });
    await settle();
    expect(mockGet).not.toHaveBeenCalled();

    rerender({ known: true });
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(1));
    rerender({ known: true });
    await settle();
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it("leaves the page alone when the preference cannot be read", async () => {
    mockGet.mockRejectedValue(new Error("down"));

    renderHook(() => useLanguagePreference(true), { wrapper });
    await settle();

    expect(loadPage).not.toHaveBeenCalled();
    expect(mockSet).not.toHaveBeenCalled();
  });
});
