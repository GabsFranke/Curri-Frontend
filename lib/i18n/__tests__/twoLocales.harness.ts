// Two live locales for tests of the locale-aware code: the real routing and navigation, on `en` and `es`.
// The jest config maps `@/i18n/navigation` to an English-only stand-in, so a test that needs the real one
// mocks both modules with these:
//   jest.mock("@/i18n/routing", () => ({ routing: jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleRouting }));
//   jest.mock("@/i18n/navigation", () => jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleNavigation);
import { createNavigation } from "next-intl/navigation";
import { defineRouting } from "next-intl/routing";

export const twoLocaleRouting = defineRouting({
  locales: ["en", "es"],
  defaultLocale: "en",
  localePrefix: "as-needed",
  localeDetection: false,
  alternateLinks: false,
});

export const twoLocaleNavigation = createNavigation(twoLocaleRouting);
