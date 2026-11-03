import type { JobSearchFilters } from "@/types/jobs.types";
import {
  FILTER_URL_KEYS,
  MAX_FEED_PAGE,
  parseFeedUrlState,
  serializeFeedUrlState,
  toFeedFilterQuery,
  toFeedQuery,
  type FeedUrlState,
} from "../feedUrlState";

const POSTING_ID = "3f2a9c4e-8b1d-4e6f-9a0b-1c2d3e4f5a6b";

const DEFAULT_STATE: FeedUrlState = {
  tab: "jobs",
  view: "all",
  sort: "found",
  page: 1,
  filters: {},
  job: null,
};

/** Every filter with a URL key (all but the API-only `sources`). */
const EVERY_FILTER: JobSearchFilters = {
  remote: false,
  employmentTypes: ["FULLTIME", "CONTRACTOR"],
  seniorities: ["entry", "mid"],
  maxYearsExperience: 4,
  salaryMin: 2000000,
  salaryCurrency: "ARS",
  salaryPeriod: "month",
  salaryRequired: true,
  datePosted: "2weeks",
  hideStale: true,
  hideViewed: true,
  matchTiers: ["strong", "unscored"],
  titleIncludes: ["Frontend"],
  titleExcludes: ["Senior", "Lead"],
  keywordIncludes: ["React"],
  keywordExcludes: ["c++", ".net"],
  companies: ["Acme, Inc."],
  excludeCompanies: ["Globex"],
  locations: ["Berlin, Germany", "Remote"],
  eligibleCountries: ["AR", "BR"],
  excludeWorldwide: true,
  includeUnknownReach: true,
};

const EVERY_FILTER_QUERY =
  "remote=false&type=FULLTIME,CONTRACTOR&level=entry,mid&maxYears=4&salaryMin=2000000&salaryCur=ARS&salaryPer=month&salary=1&posted=2weeks" +
  "&hideStale=1&hideViewed=1&match=strong,unscored&open=AR,BR&noWorldwide=1&unknownReach=1" +
  "&title=Frontend&notTitle=Senior&notTitle=Lead" +
  "&kw=React&notKw=c%2B%2B&notKw=.net&company=Acme,%20Inc.&notCompany=Globex" +
  "&loc=Berlin,%20Germany&loc=Remote";

const parse = (query: string) => parseFeedUrlState(new URLSearchParams(query));
const roundTrip = (state: FeedUrlState) => parse(serializeFeedUrlState(state));

describe("parseFeedUrlState", () => {
  it("returns the defaults for an empty query string", () => {
    expect(parse("")).toEqual(DEFAULT_STATE);
  });

  it("reads every key", () => {
    expect(parse(`tab=searches&view=saved&sort=match&page=3&${EVERY_FILTER_QUERY}&job=${POSTING_ID}`)).toEqual({
      tab: "searches",
      view: "saved",
      sort: "match",
      page: 3,
      filters: EVERY_FILTER,
      job: POSTING_ID,
    });
  });

  it("reads remote=true, percent-encoded commas and plus-encoded spaces", () => {
    expect(parse("remote=true&type=FULLTIME%2CINTERN&company=Acme%2C+Inc.").filters).toEqual({
      remote: true,
      employmentTypes: ["FULLTIME", "INTERN"],
      companies: ["Acme, Inc."],
    });
  });

  it.each([
    ["tab=archive", "tab"],
    ["view=archived", "view"],
    ["sort=date", "sort"],
    ["sort=FOUND", "sort"],
  ])("ignores the junk value %s", (query, key) => {
    expect(parse(query)[key as keyof FeedUrlState]).toEqual(DEFAULT_STATE[key as keyof FeedUrlState]);
  });

  it.each([
    ["abc", 1],
    ["", 1],
    ["0", 1],
    ["-2", 1],
    ["2.5", 1],
    ["1e2", 1],
    [" 3", 1],
    ["7", 7],
    ["007", 7],
    ["50", 50],
    ["51", MAX_FEED_PAGE],
    ["99999999999999999999999", MAX_FEED_PAGE],
  ])("clamps page=%j to %i", (value, expected) => {
    expect(parse(`page=${encodeURIComponent(value)}`).page).toBe(expected);
  });

  it.each([
    "remote=yes",
    "remote=TRUE",
    "remote=1",
    "type=fulltime",
    "type=TEMP,,",
    "level=junior",
    "level=",
    "maxYears=21",
    "maxYears=-1",
    "maxYears=2.5",
    "maxYears=abc",
    "salaryMin=-5",
    "salaryMin=1e5",
    "salaryMin=abc",
    "salaryMin=12.5",
    "salaryMin=99999999999999999999",
    "salary=true",
    "salary=0",
    "posted=year",
    "posted=Week",
    "hideStale=true",
    "hideViewed=0",
    // Applied jobs always leave All: the old flag means nothing now.
    "hideApplied=1",
    "match=excellent",
    "match=Strong",
    "title=",
    "notTitle=%20%20",
    `kw=${"x".repeat(61)}`,
    // Old v2 keys mean nothing now.
    "age=fresh",
    "tier=strong",
    "sources=jsearch,fixture",
  ])("drops the junk filter %s", (query) => {
    expect(parse(query).filters).toEqual({});
  });

  it("reads the salary currency and period with an amount only, and leaves out the defaults", () => {
    expect(parse("salaryMin=1500000&salaryCur=ars&salaryPer=month").filters).toEqual({
      salaryMin: 1500000,
      salaryCurrency: "ARS",
      salaryPeriod: "month",
    });
    expect(parse("salaryMin=80000&salaryCur=USD&salaryPer=year").filters).toEqual({ salaryMin: 80000 });
    expect(parse("salaryCur=EUR&salaryPer=month").filters).toEqual({});
    expect(parse("salaryMin=80000&salaryCur=euro&salaryPer=hour").filters).toEqual({ salaryMin: 80000 });
    expect(serializeFeedUrlState({ ...DEFAULT_STATE, filters: { salaryMin: 80000, salaryCurrency: "USD" } })).toBe(
      "salaryMin=80000"
    );
  });

  it("keeps salaryMin=0 and maxYears=0", () => {
    expect(parse("salaryMin=0&maxYears=0").filters).toEqual({ salaryMin: 0, maxYearsExperience: 0 });
  });

  it("keeps the valid values of a list, deduplicated in canonical order", () => {
    expect(parse("type=INTERN,TEMP,FULLTIME,INTERN&level=lead,,entry&match=unscored,weak,unscored").filters).toEqual({
      employmentTypes: ["FULLTIME", "INTERN"],
      seniorities: ["entry", "lead"],
      matchTiers: ["weak", "unscored"],
    });
  });

  it("normalizes repeated free-text keys: trimmed, deduplicated case-insensitively, capped at 20", () => {
    expect(parse("notTitle=%20Senior%20%20Staff%20&notTitle=senior%20staff&notTitle=Lead&notTitle=").filters).toEqual({
      titleExcludes: ["Senior Staff", "Lead"],
    });
    const many = Array.from({ length: 25 }, (_, index) => `kw=term${index}`).join("&");
    expect(parse(many).filters.keywordIncludes).toHaveLength(20);
  });

  it("never splits a free-text term on commas", () => {
    expect(parse("company=Acme,%20Inc.&loc=New%20York,%20NY").filters).toEqual({
      companies: ["Acme, Inc."],
      locations: ["New York, NY"],
    });
  });

  it("reads the open countries as uppercase ISO codes, deduplicated and capped at 10, and noWorldwide=1 only", () => {
    expect(parse("open=ar,XX,br,AR,,de&noWorldwide=1").filters).toEqual({
      eligibleCountries: ["AR", "BR", "DE"],
      excludeWorldwide: true,
    });
    expect(parse("open=AR&noWorldwide=true").filters).toEqual({ eligibleCountries: ["AR"] });
    expect(parse("open=AR&unknownReach=1").filters).toEqual({ eligibleCountries: ["AR"], includeUnknownReach: true });
    expect(parse("open=AR&unknownReach=true").filters).toEqual({ eligibleCountries: ["AR"] });
    const many = "AR,BR,CL,CO,MX,PE,UY,PY,BO,EC,VE,CR";
    expect(parse(`open=${many}`).filters.eligibleCountries).toEqual(many.split(",").slice(0, 10));
  });

  it("accepts only a uuid as the drawer job", () => {
    expect(parse(`job=${POSTING_ID.toUpperCase()}`).job).toBe(POSTING_ID.toUpperCase());
    expect(parse("job=not-a-uuid").job).toBeNull();
    expect(parse("job=jsearch:abc%2Fdef%3D%3D").job).toBeNull();
    expect(parse("job=").job).toBeNull();
  });

  it("accepts any object with get and getAll (ReadonlyURLSearchParams)", () => {
    const values: Record<string, string[]> = { view: ["hidden"], page: ["2"], notTitle: ["Senior", "Lead"] };
    const params = {
      get: (key: string) => values[key]?.[0] ?? null,
      getAll: (key: string) => values[key] ?? [],
    };
    expect(parseFeedUrlState(params)).toEqual({
      ...DEFAULT_STATE,
      view: "hidden",
      page: 2,
      filters: { titleExcludes: ["Senior", "Lead"] },
    });
  });
});

describe("serializeFeedUrlState", () => {
  it("serializes the default state to an empty string", () => {
    expect(serializeFeedUrlState(DEFAULT_STATE)).toBe("");
  });

  it("writes keys in a stable order with readable commas and repeated free-text keys", () => {
    const { titleExcludes, ...rest } = EVERY_FILTER;
    expect(
      serializeFeedUrlState({
        tab: "searches",
        view: "saved",
        sort: "match",
        page: 3,
        // Key order of the object does not matter.
        filters: { titleExcludes, ...rest },
        job: POSTING_ID,
      })
    ).toBe(`tab=searches&view=saved&sort=match&page=3&${EVERY_FILTER_QUERY}&job=${POSTING_ID}`);
  });

  it("lists every filter key it writes in FILTER_URL_KEYS, in order", () => {
    const keys = serializeFeedUrlState({ ...DEFAULT_STATE, filters: EVERY_FILTER })
      .split("&")
      .map((pair) => pair.split("=")[0]);
    expect(Array.from(new Set(keys))).toEqual([...FILTER_URL_KEYS]);
  });

  it("omits defaults, false flags, empty lists and sources, and keeps remote=false and salaryMin=0", () => {
    expect(
      serializeFeedUrlState({
        ...DEFAULT_STATE,
        filters: { sources: ["fixture"], titleIncludes: [], hideStale: false, salaryRequired: false, remote: false, salaryMin: 0 },
      })
    ).toBe("remote=false&salaryMin=0");
  });

  it.each<[string, FeedUrlState]>([
    ["defaults", DEFAULT_STATE],
    ["a status view", { ...DEFAULT_STATE, view: "applied" }],
    ["the searches tab", { ...DEFAULT_STATE, tab: "searches" }],
    ["every filter", { ...DEFAULT_STATE, sort: "relevance", page: 50, filters: EVERY_FILTER }],
    ["any time", { ...DEFAULT_STATE, view: "hidden", filters: { datePosted: "any", remote: true } }],
    [
      "terms with commas, symbols and accents",
      {
        ...DEFAULT_STATE,
        filters: {
          keywordExcludes: ["c/c++", "c#", "100%", "a_b", "(x)", "back\\slash"],
          titleIncludes: ["Técnico"],
          companies: ["Acme, Inc.", "A&B=C?"],
        },
      },
    ],
    ["an open drawer", { ...DEFAULT_STATE, sort: "posted", job: POSTING_ID }],
    ["a salary per month in EUR", { ...DEFAULT_STATE, filters: { salaryMin: 3000, salaryCurrency: "EUR", salaryPeriod: "month" } }],
    ["a salary per year in PLN", { ...DEFAULT_STATE, filters: { salaryMin: 150000, salaryCurrency: "PLN" } }],
    ["open countries alone", { ...DEFAULT_STATE, filters: { eligibleCountries: ["DE", "AR"] } }],
    ["no worldwide jobs alone", { ...DEFAULT_STATE, filters: { excludeWorldwide: true } }],
    ["unknown reach jobs alone", { ...DEFAULT_STATE, filters: { includeUnknownReach: true } }],
  ])("round-trips %s", (_label, state) => {
    expect(roundTrip(state)).toEqual(state);
  });

  it("normalizes junk through a round trip", () => {
    const junk = parse("view=nope&sort=date&page=0&remote=maybe&type=FULLTIME,X&posted=never&job=x&notTitle=%20a%20");
    expect(junk).toEqual({ ...DEFAULT_STATE, filters: { employmentTypes: ["FULLTIME"], titleExcludes: ["a"] } });
    expect(serializeFeedUrlState(junk)).toBe("type=FULLTIME&notTitle=a");
  });
});

describe("toFeedQuery", () => {
  it("always sends view, sort and page", () => {
    expect(toFeedQuery(DEFAULT_STATE)).toStrictEqual({ view: "all", sort: "found", page: 1 });
  });

  it("flattens every filter to the wire form and leaves out tab and job", () => {
    expect(
      toFeedQuery({ tab: "searches", view: "all", sort: "match", page: 2, filters: EVERY_FILTER, job: POSTING_ID })
    ).toStrictEqual({
      view: "all",
      sort: "match",
      page: 2,
      remote: "false",
      employmentTypes: "FULLTIME,CONTRACTOR",
      seniorities: "entry,mid",
      maxYearsExperience: 4,
      salaryMin: 2000000,
      salaryCurrency: "ARS",
      salaryPeriod: "month",
      salaryRequired: "true",
      datePosted: "2weeks",
      hideStale: "true",
      hideViewed: "true",
      matchTiers: "strong,unscored",
      titleIncludes: ["Frontend"],
      titleExcludes: ["Senior", "Lead"],
      keywordIncludes: ["React"],
      keywordExcludes: ["c++", ".net"],
      companies: ["Acme, Inc."],
      excludeCompanies: ["Globex"],
      locations: ["Berlin, Germany", "Remote"],
      eligibleCountries: "AR,BR",
      excludeWorldwide: "true",
      includeUnknownReach: "true",
    });
  });

  it.each(["saved", "applied", "hidden"] as const)("sends no filter in the %s view (only All is filtered)", (view) => {
    expect(toFeedQuery({ ...DEFAULT_STATE, view, sort: "posted", filters: EVERY_FILTER })).toStrictEqual({
      view,
      sort: "posted",
      page: 1,
    });
  });

  it("sends remote=true, comma-joins sources and omits unset filters", () => {
    expect(toFeedQuery({ ...DEFAULT_STATE, filters: { remote: true, titleIncludes: [], hideStale: false } })).toStrictEqual({
      view: "all",
      sort: "found",
      page: 1,
      remote: "true",
    });
    expect(toFeedFilterQuery({ sources: ["jsearch", "fixture"], matchTier: "weak" } as JobSearchFilters)).toStrictEqual({
      matchTiers: "weak",
      sources: "jsearch,fixture",
    });
  });

  it("builds the same query (and SWR key) whatever the filter key order", () => {
    const { remote, ...rest } = EVERY_FILTER;
    expect(JSON.stringify(toFeedFilterQuery({ ...rest, remote }))).toBe(JSON.stringify(toFeedFilterQuery(EVERY_FILTER)));
  });
});
