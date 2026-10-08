import {
  MAX_FEED_PAGE,
  defaultFeedAge,
  parseFeedUrlState,
  serializeFeedUrlState,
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
  age: "default",
  job: null,
};

const parse = (query: string) => parseFeedUrlState(new URLSearchParams(query));
const roundTrip = (state: FeedUrlState) => parse(serializeFeedUrlState(state));

describe("parseFeedUrlState", () => {
  it("returns the defaults for an empty query string", () => {
    expect(parse("")).toEqual(DEFAULT_STATE);
  });

  it("reads every key", () => {
    expect(
      parse(
        `tab=searches&view=saved&sort=match&page=3&remote=false&salaryMin=90000` +
          `&sources=jsearch,fixture&tier=strong&age=fresh&job=${POSTING_ID}`
      )
    ).toEqual({
      tab: "searches",
      view: "saved",
      sort: "match",
      page: 3,
      filters: {
        remote: false,
        salaryMin: 90000,
        sources: ["jsearch", "fixture"],
        matchTier: "strong",
      },
      age: "fresh",
      job: POSTING_ID,
    });
  });

  it("defaults the age per view", () => {
    expect(parse("").age).toBe("default");
    expect(parse("view=saved").age).toBe("all");
    expect(parse("view=applied").age).toBe("all");
    expect(parse("view=hidden").age).toBe("all");
    expect(parse("view=hidden&age=default").age).toBe("default");
  });

  it("reads remote=true and percent-encoded commas", () => {
    expect(parse("remote=true&sources=jsearch%2Cfixture").filters).toEqual({
      remote: true,
      sources: ["jsearch", "fixture"],
    });
  });

  it.each([
    ["tab=archive", "tab"],
    ["view=archived", "view"],
    ["sort=date", "sort"],
    ["sort=FOUND", "sort"],
    ["age=old", "age"],
    ["age=toString", "age"],
  ])("ignores the junk value %s", (query, key) => {
    expect(parse(query)[key as keyof FeedUrlState]).toEqual(
      DEFAULT_STATE[key as keyof FeedUrlState]
    );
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
    "salaryMin=-5",
    "salaryMin=1e5",
    "salaryMin=abc",
    "salaryMin=12.5",
    "salaryMin=99999999999999999999",
    "sources=",
    "sources=,,",
    "sources=JSearch,bad%20source,1abc",
    "tier=excellent",
    "tier=Strong",
  ])("drops the junk filter %s", (query) => {
    expect(parse(query).filters).toEqual({});
  });

  it("keeps salaryMin=0", () => {
    expect(parse("salaryMin=0").filters).toEqual({ salaryMin: 0 });
  });

  it("filters, dedupes and caps sources at 10", () => {
    expect(parse("sources=,JSearch, fixture ,fixture,bad source,a").filters.sources).toEqual([
      "fixture",
      "a",
    ]);
    const many = Array.from({ length: 12 }, (_, i) => `src${i}`);
    expect(parse(`sources=${many.join(",")}`).filters.sources).toEqual(many.slice(0, 10));
  });

  it("accepts only a uuid as the drawer job", () => {
    expect(parse(`job=${POSTING_ID.toUpperCase()}`).job).toBe(POSTING_ID.toUpperCase());
    expect(parse("job=not-a-uuid").job).toBeNull();
    expect(parse("job=jsearch:abc%2Fdef%3D%3D").job).toBeNull();
    expect(parse("job=").job).toBeNull();
  });

  it("accepts any object with get (ReadonlyURLSearchParams)", () => {
    const values: Record<string, string> = { view: "hidden", page: "2" };
    const params = { get: (key: string) => values[key] ?? null };
    expect(parseFeedUrlState(params)).toEqual({
      ...DEFAULT_STATE,
      view: "hidden",
      page: 2,
      age: "all",
    });
  });
});

describe("serializeFeedUrlState", () => {
  it("serializes the default state to an empty string", () => {
    expect(serializeFeedUrlState(DEFAULT_STATE)).toBe("");
  });

  it("writes keys in a stable order with readable commas", () => {
    expect(
      serializeFeedUrlState({
        tab: "searches",
        view: "saved",
        sort: "match",
        page: 3,
        filters: {
          matchTier: "strong",
          sources: ["jsearch", "fixture"],
          salaryMin: 90000,
          remote: false,
        },
        age: "fresh",
        job: POSTING_ID,
      })
    ).toBe(
      `tab=searches&view=saved&sort=match&page=3&remote=false&salaryMin=90000` +
        `&sources=jsearch,fixture&tier=strong&age=fresh&job=${POSTING_ID}`
    );
  });

  it("omits the age only when it is the view's default", () => {
    expect(serializeFeedUrlState({ ...DEFAULT_STATE, age: "all" })).toBe("age=all");
    expect(serializeFeedUrlState({ ...DEFAULT_STATE, view: "saved", age: "all" })).toBe(
      "view=saved"
    );
    expect(serializeFeedUrlState({ ...DEFAULT_STATE, view: "saved", age: "default" })).toBe(
      "view=saved&age=default"
    );
  });

  it("omits empty sources and keeps remote=false and salaryMin=0", () => {
    expect(
      serializeFeedUrlState({ ...DEFAULT_STATE, filters: { sources: [], remote: false, salaryMin: 0 } })
    ).toBe("remote=false&salaryMin=0");
  });

  it.each<[string, FeedUrlState]>([
    ["defaults", DEFAULT_STATE],
    ["a status view", { ...DEFAULT_STATE, view: "applied", age: "all" }],
    ["a status view with the default age", { ...DEFAULT_STATE, view: "hidden", age: "default" }],
    ["all with every age", { ...DEFAULT_STATE, age: "fresh" }],
    ["the searches tab", { ...DEFAULT_STATE, tab: "searches" }],
    [
      "every filter",
      {
        ...DEFAULT_STATE,
        sort: "relevance",
        page: 50,
        filters: { remote: true, salaryMin: 120000, sources: ["fixture"], matchTier: "weak" },
      },
    ],
    ["an open drawer", { ...DEFAULT_STATE, sort: "posted", job: POSTING_ID }],
  ])("round-trips %s", (_label, state) => {
    expect(roundTrip(state)).toEqual(state);
  });

  it("normalizes junk through a round trip", () => {
    const junk = parse("view=nope&sort=date&page=0&remote=maybe&tier=x&job=x&sources=A,b");
    expect(junk).toEqual({ ...DEFAULT_STATE, filters: { sources: ["b"] } });
    expect(serializeFeedUrlState(junk)).toBe("sources=b");
  });
});

describe("defaultFeedAge", () => {
  it("is default for all and all for the status views", () => {
    expect(defaultFeedAge("all")).toBe("default");
    expect(defaultFeedAge("saved")).toBe("all");
    expect(defaultFeedAge("applied")).toBe("all");
    expect(defaultFeedAge("hidden")).toBe("all");
  });
});

describe("toFeedQuery", () => {
  it("always sends view, sort, page and age", () => {
    expect(toFeedQuery(DEFAULT_STATE)).toEqual({
      view: "all",
      sort: "found",
      page: 1,
      age: "default",
    });
  });

  it("converts filters to the wire form and leaves out tab and job", () => {
    const query = toFeedQuery({
      tab: "searches",
      view: "saved",
      sort: "match",
      page: 2,
      filters: { remote: false, salaryMin: 0, sources: ["jsearch", "fixture"], matchTier: "moderate" },
      age: "all",
      job: POSTING_ID,
    });
    expect(query).toStrictEqual({
      view: "saved",
      sort: "match",
      page: 2,
      age: "all",
      remote: "false",
      salaryMin: 0,
      sources: "jsearch,fixture",
      matchTier: "moderate",
    });
  });

  it("sends remote=true and omits empty sources", () => {
    expect(toFeedQuery({ ...DEFAULT_STATE, filters: { remote: true, sources: [] } })).toStrictEqual({
      view: "all",
      sort: "found",
      page: 1,
      age: "default",
      remote: "true",
    });
  });
});
