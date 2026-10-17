import {
  COUNTRY_CODES,
  countryName,
  formatCountryList,
  isCountryCode,
  normalizeCountryCodes,
  searchCountries,
  sortByCountryName,
  suggestedCountry,
} from "../countries";

describe("COUNTRY_CODES", () => {
  it("lists the 249 officially assigned alpha-2 codes plus Kosovo, uppercase and unique, like the backend", () => {
    expect(COUNTRY_CODES).toHaveLength(250);
    expect(new Set(COUNTRY_CODES).size).toBe(250);
    expect(COUNTRY_CODES.every((code) => /^[A-Z]{2}$/.test(code))).toBe(true);
    expect(COUNTRY_CODES).toEqual(expect.arrayContaining(["AR", "BR", "US", "GB", "SS", "AX", "XK"]));
  });

  it("accepts only listed uppercase codes", () => {
    expect(isCountryCode("AR")).toBe(true);
    expect(isCountryCode("XK")).toBe(true);
    expect(isCountryCode("ar")).toBe(false);
    expect(isCountryCode("XX")).toBe(false);
    expect(isCountryCode("UK")).toBe(false);
    expect(isCountryCode(undefined)).toBe(false);
  });
});

describe("countryName", () => {
  it("returns the English name", () => {
    expect(countryName("AR")).toBe("Argentina");
    expect(countryName("DE")).toBe("Germany");
    expect(countryName("US")).toBe("United States");
    expect(countryName("XK")).toBe("Kosovo");
  });

  it("falls back to the code for anything Intl cannot name", () => {
    expect(countryName("XX")).toBe("XX");
    expect(countryName("not a code")).toBe("not a code");
  });

  it("names every listed code", () => {
    for (const code of COUNTRY_CODES) {
      expect(countryName(code)).not.toBe(code);
    }
  });

  it("formats and sorts lists by name", () => {
    expect(formatCountryList(["BR", "AR"])).toBe("Brazil, Argentina");
    expect(sortByCountryName(["DE", "AR", "BR"])).toEqual(["AR", "BR", "DE"]);
  });
});

describe("normalizeCountryCodes", () => {
  it("uppercases, drops unknown codes and duplicates, keeps the order and caps the list", () => {
    expect(normalizeCountryCodes(["br", " ar ", "XX", "BR", 3, null, "cl"], 3)).toEqual(["BR", "AR", "CL"]);
    expect(normalizeCountryCodes(["AR", "BR", "CL", "UY"], 3)).toEqual(["AR", "BR", "CL"]);
  });

  it("reads anything that is not an array as no codes", () => {
    expect(normalizeCountryCodes("AR", 3)).toEqual([]);
    expect(normalizeCountryCodes(undefined, 3)).toEqual([]);
  });
});

describe("searchCountries", () => {
  it("matches names in any case and without accents, names starting with the query first", () => {
    expect(searchCountries("ARGEN")).toEqual(["AR"]);
    const cote = searchCountries("cote")[0];
    expect(countryName(cote)).toMatch(/^C[oô]te d/);
    // "Åland Islands" starts with it; "New Zealand" only contains it.
    expect(searchCountries("aland")).toEqual(["AX", "NZ"]);
    expect(searchCountries("Åland")).toEqual(["AX", "NZ"]);
    const united = searchCountries("united");
    expect(united.slice(0, 3)).toEqual(["AE", "GB", "US"]);
  });

  it("ranks word starts before other matches", () => {
    // "Guinea" and "Guinea-Bissau" start with it; "Equatorial Guinea" and "Papua New Guinea" have it as a later word.
    const results = searchCountries("guinea");
    expect(results[0]).toBe("GN");
    expect(results).toEqual(expect.arrayContaining(["GQ", "GW", "PG"]));
  });

  it("matches a code and common other names", () => {
    expect(searchCountries("ar")[0]).toBe("AR");
    expect(searchCountries("turkey")).toEqual(["TR"]);
    expect(searchCountries("czech republic")).toEqual(["CZ"]);
    expect(searchCountries("usa")).toEqual(["US"]);
  });

  it("searches only the given candidates and lists them by name for a blank query", () => {
    expect(searchCountries("", ["DE", "AR"])).toEqual(["AR", "DE"]);
    expect(searchCountries("bra", ["AR", "BR"])).toEqual(["BR"]);
    expect(searchCountries("zzz")).toEqual([]);
  });
});

describe("suggestedCountry", () => {
  it("takes the region of the first browser language that has one", () => {
    expect(suggestedCountry(["es-AR", "es", "en"])).toBe("AR");
    expect(suggestedCountry(["en", "pt-BR"])).toBe("BR");
    expect(suggestedCountry(["zh-Hant-TW"])).toBe("TW");
  });

  it("skips numeric and unknown regions and returns null without a region", () => {
    expect(suggestedCountry(["es-419", "es-MX"])).toBe("MX");
    expect(suggestedCountry(["en", "fr"])).toBeNull();
    expect(suggestedCountry([])).toBeNull();
    expect(suggestedCountry(["not a tag"])).toBeNull();
  });

  it("reads navigator.languages, else navigator.language, by default", () => {
    const languages = jest.spyOn(window.navigator, "languages", "get").mockReturnValue(["de-DE", "en-US"]);
    const language = jest.spyOn(window.navigator, "language", "get").mockReturnValue("en-GB");
    try {
      expect(suggestedCountry()).toBe("DE");
      languages.mockReturnValue([]);
      expect(suggestedCountry()).toBe("GB");
    } finally {
      languages.mockRestore();
      language.mockRestore();
    }
  });
});
