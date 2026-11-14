import {
  SITE_URL,
  defaultLocaleAlternates,
  inLanguage,
  isLocalizablePath,
  languageAlternates,
  localePath,
  localizedUrl,
  ogLocale,
  pageAlternates,
  pageOgLocale,
} from "../seo";

// Two live locales, and the real locale-aware navigation (the jest config maps it to an English-only stand-in).
jest.mock("@/i18n/routing", () => ({ routing: jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleRouting }));
jest.mock("@/i18n/navigation", () => jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleNavigation);

describe("isLocalizablePath", () => {
  it.each(["/", "/pricing", "/blog/post", "/jobs?q=auth", "/dashboard/my-cvs"])("localizes %s", (path) => {
    expect(isLocalizablePath(path)).toBe(true);
  });

  it.each([
    "/auth/login?returnTo=/dashboard",
    "/api/v1/x",
    "/images/a.png",
    "/videos/a.mp4",
    "/landing-sample/x",
    "/blog/images/cover",
    "/features/professional-templates/images/a",
    "/og-image.png",
    "/logo.png?v=2",
    "/favicon.ico",
  ])("leaves %s as it is", (path) => {
    expect(isLocalizablePath(path)).toBe(false);
  });
});

describe("localePath", () => {
  it("prefixes a path unless the locale is the default", () => {
    expect(localePath("en", "/dashboard")).toBe("/dashboard");
    expect(localePath("es", "/dashboard")).toBe("/es/dashboard");
    expect(localePath("es", "/")).toBe("/es");
  });
});

describe("localizedUrl", () => {
  it("leaves the default locale unprefixed", () => {
    expect(localizedUrl("en", "/pricing")).toBe(`${SITE_URL}/pricing`);
    expect(localizedUrl("en", "/blog?page=2")).toBe(`${SITE_URL}/blog?page=2`);
  });

  it("prefixes another locale, the home page without a trailing slash", () => {
    expect(localizedUrl("es", "/pricing")).toBe(`${SITE_URL}/es/pricing`);
    expect(localizedUrl("es", "/blog?page=2")).toBe(`${SITE_URL}/es/blog?page=2`);
    expect(localizedUrl("es", "/")).toBe(`${SITE_URL}/es`);
  });

  it("names the default locale's home page as the bare origin", () => {
    expect(localizedUrl("en", "/")).toBe(SITE_URL);
  });

  it("keeps a percent-encoded path as it is", () => {
    expect(localizedUrl("en", "/jobs/jsearch/a%3Db%2Fc")).toBe(`${SITE_URL}/jobs/jsearch/a%3Db%2Fc`);
  });
});

describe("pageAlternates", () => {
  it("gives the page's own canonical and every locale's URL with x-default", () => {
    expect(pageAlternates("/pricing", "es")).toEqual({
      canonical: `${SITE_URL}/es/pricing`,
      languages: {
        en: `${SITE_URL}/pricing`,
        es: `${SITE_URL}/es/pricing`,
        "x-default": `${SITE_URL}/pricing`,
      },
    });
  });

  it("gives the default locale's page the same languages", () => {
    expect(pageAlternates("/", "en")).toEqual({
      canonical: SITE_URL,
      languages: { en: SITE_URL, es: `${SITE_URL}/es`, "x-default": SITE_URL },
    });
  });

  it("names no languages while only one locale has the page", () => {
    expect(pageAlternates("/blog/post", "en", ["en"])).toEqual({ canonical: `${SITE_URL}/blog/post` });
  });

  it("names the default locale's URL as canonical when the page does not exist in the locale", () => {
    expect(pageAlternates("/blog/post", "es", ["en"])).toEqual({ canonical: `${SITE_URL}/blog/post` });
  });
});

describe("languageAlternates", () => {
  it("is empty for fewer than two locales", () => {
    expect(languageAlternates("/pricing", ["en"])).toBeUndefined();
  });

  it("lists only the locales that have the page", () => {
    expect(languageAlternates("/pricing", ["es", "en"])).toEqual({
      es: `${SITE_URL}/es/pricing`,
      en: `${SITE_URL}/pricing`,
      "x-default": `${SITE_URL}/pricing`,
    });
  });
});

describe("defaultLocaleAlternates", () => {
  it("is the default locale's path alone, which Next resolves on the site's origin", () => {
    expect(defaultLocaleAlternates("/terms")).toEqual({ canonical: "/terms" });
  });
});

describe("Open Graph locale and inLanguage", () => {
  it.each([
    ["en", "en_US"],
    ["es", "es_ES"],
    ["pt", "pt_BR"],
    ["fr", "fr_FR"],
    ["de", "de_DE"],
    ["it", "it_IT"],
  ])("maps %s to %s", (locale, expected) => {
    expect(ogLocale(locale)).toBe(expected);
  });

  it("falls back to en_US for an unknown locale", () => {
    expect(ogLocale("xx")).toBe("en_US");
  });

  it("states a page's Open Graph locale and language only outside the default locale", () => {
    expect(pageOgLocale("en")).toEqual({});
    expect(pageOgLocale("es")).toEqual({ locale: "es_ES" });
    expect(inLanguage("en")).toEqual({});
    expect(inLanguage("es")).toEqual({ inLanguage: "es" });
  });
});
