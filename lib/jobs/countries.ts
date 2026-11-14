/**
 * Countries for the search "Location" and the "Open to candidates in" filter
 * (location contract 2.2): ISO 3166-1 alpha-2 codes, their English names,
 * search by name and the country suggested by the browser language.
 *
 * Pure (no React); `suggestedCountry` reads `navigator` only when called
 * without arguments, so call it after mount (never during server render).
 */
import { intlLocale } from "@/lib/i18n/format";

/**
 * Every officially assigned ISO 3166-1 alpha-2 code (249) plus `XK` (Kosovo,
 * user-assigned but in wide use, e.g. by Himalayas): the same 250 codes the
 * backend accepts (`ISO_COUNTRY_CODES`).
 */
export const COUNTRY_CODES: readonly string[] = [
  "AD", "AE", "AF", "AG", "AI", "AL", "AM", "AO", "AQ", "AR", "AS", "AT", "AU", "AW", "AX", "AZ",
  "BA", "BB", "BD", "BE", "BF", "BG", "BH", "BI", "BJ", "BL", "BM", "BN", "BO", "BQ", "BR", "BS",
  "BT", "BV", "BW", "BY", "BZ", "CA", "CC", "CD", "CF", "CG", "CH", "CI", "CK", "CL", "CM", "CN",
  "CO", "CR", "CU", "CV", "CW", "CX", "CY", "CZ", "DE", "DJ", "DK", "DM", "DO", "DZ", "EC", "EE",
  "EG", "EH", "ER", "ES", "ET", "FI", "FJ", "FK", "FM", "FO", "FR", "GA", "GB", "GD", "GE", "GF",
  "GG", "GH", "GI", "GL", "GM", "GN", "GP", "GQ", "GR", "GS", "GT", "GU", "GW", "GY", "HK", "HM",
  "HN", "HR", "HT", "HU", "ID", "IE", "IL", "IM", "IN", "IO", "IQ", "IR", "IS", "IT", "JE", "JM",
  "JO", "JP", "KE", "KG", "KH", "KI", "KM", "KN", "KP", "KR", "KW", "KY", "KZ", "LA", "LB", "LC",
  "LI", "LK", "LR", "LS", "LT", "LU", "LV", "LY", "MA", "MC", "MD", "ME", "MF", "MG", "MH", "MK",
  "ML", "MM", "MN", "MO", "MP", "MQ", "MR", "MS", "MT", "MU", "MV", "MW", "MX", "MY", "MZ", "NA",
  "NC", "NE", "NF", "NG", "NI", "NL", "NO", "NP", "NR", "NU", "NZ", "OM", "PA", "PE", "PF", "PG",
  "PH", "PK", "PL", "PM", "PN", "PR", "PS", "PT", "PW", "PY", "QA", "RE", "RO", "RS", "RU", "RW",
  "SA", "SB", "SC", "SD", "SE", "SG", "SH", "SI", "SJ", "SK", "SL", "SM", "SN", "SO", "SR", "SS",
  "ST", "SV", "SX", "SY", "SZ", "TC", "TD", "TF", "TG", "TH", "TJ", "TK", "TL", "TM", "TN", "TO",
  "TR", "TT", "TV", "TW", "TZ", "UA", "UG", "UM", "US", "UY", "UZ", "VA", "VC", "VE", "VG", "VI",
  "VN", "VU", "WF", "WS", "XK", "YE", "YT", "ZA", "ZM", "ZW",
];

const CODE_SET = new Set(COUNTRY_CODES);

/** Other names people type for a country whose English (CLDR) name differs. */
const ALIASES: Readonly<Record<string, string>> = {
  AE: "UAE",
  CD: "Democratic Republic of the Congo DRC",
  CI: "Ivory Coast",
  CV: "Cape Verde",
  CZ: "Czech Republic",
  GB: "UK Great Britain England Scotland Wales",
  KP: "North Korea",
  KR: "Korea",
  MK: "Macedonia",
  MM: "Burma",
  NL: "Holland",
  SZ: "Swaziland",
  TR: "Turkey",
  US: "USA America",
};

/** True for an officially assigned alpha-2 code in uppercase. */
export function isCountryCode(value: unknown): value is string {
  return typeof value === "string" && CODE_SET.has(value);
}

const displayNames = new Map<string, Intl.DisplayNames | null>();

function getDisplayNames(locale: string): Intl.DisplayNames | null {
  let names = displayNames.get(locale);
  if (names === undefined) {
    try {
      names = new Intl.DisplayNames([intlLocale(locale)], { type: "region" });
    } catch {
      names = null;
    }
    displayNames.set(locale, names);
  }
  return names;
}

/** The name of a country code in the site locale (`Intl.DisplayNames`), or the code itself when unknown. */
export function countryNameIn(code: string, locale: string): string {
  try {
    return getDisplayNames(locale)?.of(code) ?? code;
  } catch {
    return code;
  }
}

/** English name of a country code. Takes only the code, so it can be passed to `map` and `getOptionLabel`. */
export function countryName(code: string): string {
  return countryNameIn(code, "en");
}

/** The codes sorted by name in the site locale (English by default). */
export function sortByCountryName(codes: readonly string[], locale = "en"): string[] {
  return [...codes].sort((a, b) => countryNameIn(a, locale).localeCompare(countryNameIn(b, locale), intlLocale(locale)));
}

/**
 * Valid codes of `raw` in their order: uppercased, unknown codes and
 * duplicates dropped, at most `max`.
 */
export function normalizeCountryCodes(raw: unknown, max: number): string[] {
  if (!Array.isArray(raw)) return [];
  const codes: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const code = item.trim().toUpperCase();
    if (!isCountryCode(code) || codes.includes(code)) continue;
    codes.push(code);
    if (codes.length === max) break;
  }
  return codes;
}

/** Lowercase without diacritics or punctuation, so "Côte d’Ivoire" reads as "cote d ivoire". */
function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const searchIndexes = new Map<string, Map<string, string>>();

/** Folded name, aliases (English) and code of every country in the site locale (built once per locale). */
function getSearchIndex(locale: string): Map<string, string> {
  let index = searchIndexes.get(locale);
  if (!index) {
    index = new Map(
      COUNTRY_CODES.map((code) => [code, fold(`${countryNameIn(code, locale)} ${ALIASES[code] ?? ""}`)])
    );
    searchIndexes.set(locale, index);
  }
  return index;
}

/**
 * Countries whose name (accent-insensitive, any case) or common alias
 * matches `query`, or whose code equals it: names starting with the query
 * first, then names with a word starting with it, then any other match, each
 * group by name. A blank query returns every candidate by name.
 * `candidates` defaults to every code.
 */
export function searchCountries(
  query: string,
  candidates: readonly string[] = COUNTRY_CODES,
  locale = "en"
): string[] {
  const needle = fold(query);
  if (!needle) return sortByCountryName(candidates, locale);
  const index = getSearchIndex(locale);
  const ranked: Array<{ code: string; rank: number }> = [];
  for (const code of candidates) {
    const text = index.get(code) ?? fold(countryNameIn(code, locale));
    let rank: number;
    if (text.startsWith(needle) || code.toLowerCase() === needle) rank = 0;
    else if (` ${text}`.includes(` ${needle}`)) rank = 1;
    else if (text.includes(needle)) rank = 2;
    else continue;
    ranked.push({ code, rank });
  }
  return ranked
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        countryNameIn(a.code, locale).localeCompare(countryNameIn(b.code, locale), intlLocale(locale))
    )
    .map((item) => item.code);
}

/** Region subtag of a BCP 47 tag ("es-AR" -> "AR", "zh-Hant-TW" -> "TW"), or null. */
function regionOf(tag: string): string | null {
  try {
    const region = new Intl.Locale(tag).region;
    if (region) return region.toUpperCase();
  } catch {
    // Not a valid tag for Intl.Locale: fall back to the plain pattern below.
  }
  const match = /^[a-z]{2,3}(?:-[a-z]{4})?-([a-z]{2})(?:-|$)/i.exec(tag);
  return match ? match[1].toUpperCase() : null;
}

/**
 * The country of the first browser language with a region subtag
 * (`navigator.languages`, e.g. "es-AR" -> "AR"), or null. A suggestion only:
 * never apply it without the user's click.
 */
export function suggestedCountry(languages?: readonly string[]): string | null {
  let tags = languages;
  if (!tags) {
    if (typeof navigator === "undefined") return null;
    tags = navigator.languages?.length ? navigator.languages : [navigator.language];
  }
  for (const tag of tags) {
    if (typeof tag !== "string") continue;
    const region = regionOf(tag);
    if (region && isCountryCode(region)) return region;
  }
  return null;
}
