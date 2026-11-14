import { defineRouting } from "next-intl/routing";

// A locale goes in `locales` when its messages file is complete.
export const routing = defineRouting({
  locales: ["en", "es", "pt", "fr", "de", "it"],
  defaultLocale: "en",
  localePrefix: "as-needed",
  localeDetection: false,
  alternateLinks: false,
});
