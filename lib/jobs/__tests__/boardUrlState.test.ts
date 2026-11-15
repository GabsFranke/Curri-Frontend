import {
  MAX_CARRY_OVER_LENGTH,
  boardFeedSearchParams,
  boardHref,
  carryOverPath,
  isBareBoard,
  logInHref,
  parseBoardUrlState,
  signUpHref,
  toBoardFeedQuery,
  withBoardSearch,
  type BoardUrlState,
} from "../boardUrlState";
import { toFeedQuery } from "../feedUrlState";

const parse = (search: string) => parseBoardUrlState(new URLSearchParams(search));
const queryOf = (href: string) => (href.includes("?") ? href.slice(href.indexOf("?") + 1) : "");

describe("parseBoardUrlState and boardHref", () => {
  it("round-trips the words, the Location, the filters, the sort and the page", () => {
    const search =
      "sort=posted&page=3&remote=true&type=FULLTIME,CONTRACTOR&salaryMin=50000&posted=week&hideStale=1&open=AR,BR" +
      "&title=React&notCompany=Acme%2C+Inc.&q=react+developer&q=Node.js&where=AR,BR";
    const state = parse(search);

    expect(state.q).toEqual(["react developer", "Node.js"]);
    expect(state.where).toEqual(["AR", "BR"]);
    expect(state.feed).toMatchObject({ view: "all", sort: "posted", page: 3 });
    expect(state.feed.filters).toMatchObject({
      remote: true,
      employmentTypes: ["FULLTIME", "CONTRACTOR"],
      salaryMin: 50000,
      datePosted: "week",
      hideStale: true,
      eligibleCountries: ["AR", "BR"],
      titleIncludes: ["React"],
      excludeCompanies: ["Acme, Inc."],
    });
    expect(parse(queryOf(boardHref(state)))).toEqual(state);
  });

  it("keeps only what a visitor can have: the All view, no Best match, no filter that needs an account", () => {
    const state = parse("tab=searches&view=saved&sort=match&hideViewed=1&match=strong&remote=false");

    expect(state.feed).toMatchObject({ tab: "jobs", view: "all", sort: "found" });
    expect(state.feed.filters).toEqual({ remote: false });
  });

  it("drops invalid words and countries, repeats and anything past the limits", () => {
    const words = Array.from({ length: 12 }, (_, index) => `q=word${index}`).join("&");
    const state = parse(`${words}&q=x&q=WORD1&where=ar,XX,br,cl,uy&where=AR`);

    expect(state.q).toHaveLength(10);
    expect(state.q).not.toContain("x");
    expect(state.q.filter((word) => word.toLowerCase() === "word1")).toHaveLength(1);
    expect(state.where).toEqual(["AR", "BR", "CL"]);
  });

  it("writes the bare board as /jobs, and q and where after the feed keys", () => {
    expect(boardHref(parse(""))).toBe("/jobs");
    expect(boardHref(parse("where=AR&q=c%23+dev&sort=posted"))).toBe("/jobs?sort=posted&q=c%23%20dev&where=AR");
  });
});

describe("toBoardFeedQuery", () => {
  it("is the stacked All page with the board's scope and search, in a stable key order", () => {
    const query = toBoardFeedQuery(parse("q=react&where=AR,BR&page=2&remote=true"));

    expect(JSON.stringify(query)).toBe(
      JSON.stringify({
        view: "all",
        sort: "found",
        page: 2,
        remote: "true",
        scope: "board",
        q: ["react"],
        where: "AR,BR",
        stack: true,
      })
    );
  });

  it("gives one key for the same board, whatever the order of the URL's keys", () => {
    const a = toBoardFeedQuery(parse("where=AR&q=react&sort=posted&title=Lead"));
    const b = toBoardFeedQuery(parse("sort=posted&title=Lead&q=react&where=AR"));

    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("is what the list asks for with withBoardSearch, stacked", () => {
    const state = parse("q=react&where=AR&sort=posted");

    expect(JSON.stringify(toBoardFeedQuery(state))).toBe(
      JSON.stringify({ ...withBoardSearch(toFeedQuery(state.feed), state), stack: true })
    );
  });

  it("leaves out an empty search: the latest jobs", () => {
    expect(toBoardFeedQuery(parse(""))).toEqual({ view: "all", sort: "found", page: 1, scope: "board", stack: true });
  });
});

describe("boardFeedSearchParams", () => {
  it("sends only the keys the board takes, the lists as repeated keys", () => {
    const params = boardFeedSearchParams({
      scope: "board",
      view: "all",
      sort: "posted",
      page: 2,
      hideViewed: "true",
      matchTiers: "strong",
      sources: "himalayas",
      companies: ["Acme, Inc.", "Globex"],
      eligibleCountries: "AR,BR",
      excludeWorldwide: "true",
      includeUnknownReach: "true",
      q: ["react", "node"],
      where: "AR,BR",
      stackKey: "acme",
      salaryCurrency: "",
    });

    expect(params.toString()).toBe(
      "sort=posted&page=2&companies=Acme%2C+Inc.&companies=Globex&eligibleCountries=AR%2CBR&excludeWorldwide=true" +
        "&includeUnknownReach=true&stackKey=acme&q=react&q=node&where=AR%2CBR"
    );
  });
});

describe("isBareBoard", () => {
  it.each([
    ["nothing", ""],
    ["a blank word, page 1 and unknown keys", "q=+&page=1&utm_source=news&source=jsearch"],
    ["an invalid view and job", "job=not-a-uuid&view=nope"],
  ])("is bare with %s", (_label, search) => {
    expect(isBareBoard(new URLSearchParams(search))).toBe(true);
  });

  it.each([
    ["words", "q=react"],
    ["a Location", "where=AR"],
    ["a filter", "remote=true"],
    ["a sort", "sort=posted"],
    ["a page", "page=2"],
    ["an open job", "job=0f8e9c1a-2b3c-4d5e-8f90-123456789abc"],
    ["a view", "view=saved"],
  ])("is not bare with %s", (_label, search) => {
    expect(isBareBoard(new URLSearchParams(search))).toBe(false);
  });
});

describe("carryOverPath", () => {
  it("is Jobs For You from the board with the words, the Location, the sort and the filters", () => {
    const path = carryOverPath(parse("q=react+developer&q=node&where=AR,BR&sort=posted&page=3&remote=true&title=Lead"));

    expect(path).toBe(
      "/dashboard/jobs-for-you?from=board&q=react%20developer&q=node&where=AR,BR&sort=posted&remote=true&title=Lead"
    );
  });

  it("is from=board alone for the bare board", () => {
    expect(carryOverPath(parse(""))).toBe("/dashboard/jobs-for-you?from=board");
  });

  it("drops free-text filter terms from the end first, then the last words, never the Location", () => {
    // Words of 150 characters, terms of 60 (their longest).
    const long = (prefix: string, length: number) => `${prefix}${"x".repeat(length - prefix.length)}`;
    const state: BoardUrlState = {
      ...parse("where=AR,BR,CL"),
      q: Array.from({ length: 10 }, (_, index) => long(`word${index}`, 150)),
    };
    state.feed = {
      ...state.feed,
      filters: {
        titleIncludes: [long("title0", 60), long("title1", 60)],
        companies: [long("company0", 60), long("company1", 60)],
      },
    };
    expect(new URLSearchParams(queryOf(carryOverPath({ ...state, q: [] }))).getAll("company")).toHaveLength(2);

    const path = carryOverPath(state);
    const params = new URLSearchParams(queryOf(path));

    expect(path.length).toBeLessThanOrEqual(MAX_CARRY_OVER_LENGTH);
    expect(params.get("where")).toBe("AR,BR,CL");
    // Every term went before the first word did.
    expect(params.getAll("title")).toEqual([]);
    expect(params.getAll("company")).toEqual([]);
    const words = params.getAll("q");
    expect(words.length).toBeGreaterThan(0);
    expect(words).toEqual(state.q.slice(0, words.length));
  });

  it("drops the last terms of the last list first", () => {
    const term = (index: number) => `${index}`.padStart(60, "t");
    const companies = Array.from({ length: 20 }, (_, index) => term(index));
    const state = parse("where=AR");
    state.feed = { ...state.feed, filters: { titleIncludes: [term(100), term(101)], companies } };

    const path = carryOverPath(state);
    const params = new URLSearchParams(queryOf(path));

    expect(path.length).toBeLessThanOrEqual(MAX_CARRY_OVER_LENGTH);
    expect(params.getAll("title")).toEqual([term(100), term(101)]);
    expect(params.getAll("company")).toEqual(companies.slice(0, 19));
  });
});

describe("signUpHref and logInHref", () => {
  it("send the visitor back to the encoded path", () => {
    const path = "/dashboard/jobs-for-you?from=board&q=react";

    expect(signUpHref(path)).toBe(
      "/auth/login?screen_hint=signup&returnTo=%2Fdashboard%2Fjobs-for-you%3Ffrom%3Dboard%26q%3Dreact"
    );
    expect(logInHref(path)).toBe("/auth/login?returnTo=%2Fdashboard%2Fjobs-for-you%3Ffrom%3Dboard%26q%3Dreact");
  });

  it("ask Auth0 for the page's language", () => {
    expect(signUpHref("/es/dashboard", "es")).toBe(
      "/auth/login?screen_hint=signup&returnTo=%2Fes%2Fdashboard&ui_locales=es"
    );
    expect(logInHref("/pt/dashboard", "pt")).toBe("/auth/login?returnTo=%2Fpt%2Fdashboard&ui_locales=pt-BR");
    expect(logInHref("/dashboard", "en")).toBe("/auth/login?returnTo=%2Fdashboard");
  });
});
