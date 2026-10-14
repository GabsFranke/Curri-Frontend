import { ApiError } from "@/lib/api/client";
import type {
  FeedItem,
  JobListing,
  JobMatchScore,
  MatchRunStatus,
  SearchRunStatus,
} from "@/types/jobs.types";
import {
  MATCH_TIER_THRESHOLDS,
  buildJobPostingJsonLd,
  cleanPastedDescription,
  collapseBlankLines,
  decodeJobIdParam,
  describeMatchExperience,
  formatJobLocation,
  formatPostedDate,
  formatRoleCategory,
  apportion,
  percentShares,
  formatSalaryAmount,
  formatSalaryEstimate,
  formatSalaryFloor,
  formatSalaryRange,
  formatEstimatedCost,
  formatUpdatedAgo,
  formatYears,
  getAgeBucket,
  getApiErrorStatus,
  getDegradedMessage,
  getJobsErrorCode,
  getJobsErrorDetails,
  getJobsErrorMessage,
  getPublicJobPath,
  isConvertedSalary,
  isHttpUrl,
  isJobsErrorCode,
  isMatchRunActive,
  isNoResponse,
  isOutcomeUnknown,
  isSearchRunActive,
  jobKey,
  matchSummary,
  needsFullDescription,
  nothingToScoreMessage,
  parseInsufficientFunds,
  parseJobDescription,
  queryKey,
  scoreNotice,
  serializeJsonLd,
  toMatchTier,
  toSchemaOrgEmploymentType,
} from "../jobUtils";

type ErrorData = ConstructorParameters<typeof ApiError>[2];

/** Builds the error exactly as the axios response interceptor does. */
const toApiError = (status: number, body: Record<string, unknown>) =>
  new ApiError(String(body.message), status, body as ErrorData);

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date("2026-10-07T12:00:00.000Z");
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * DAY_MS).toISOString();

const baseJob: JobListing = {
  id: "abc/def==",
  source: "jsearch",
  title: "Senior Frontend Engineer",
  company: "Acme",
  description: "Build things.",
  url: "https://example.com/apply",
  location: "Berlin, Germany",
  postedDate: "2026-10-01T00:00:00.000Z",
};

describe("formatEstimatedCost", () => {
  it.each<[number, string]>([
    [4.5, "about $0.05"],
    [5.6124, "about $0.06"],
    [97.4, "about $0.98"],
    [100, "about $1.00"],
    [152.3612, "about $1.53"],
    // Estimates carry up to 4 decimals: float noise never rounds a whole cent up.
    [52.00000000001, "about $0.52"],
    [0.3, "less than $0.01"],
    [0.0001, "less than $0.01"],
    [0, "$0.00"],
  ])("writes %p cents as %p", (cents, text) => {
    expect(formatEstimatedCost(cents)).toBe(text);
  });
});

describe("jobKey", () => {
  it("uses id for a listing", () => {
    expect(jobKey(baseJob)).toBe("jsearch:abc/def==");
  });

  it("uses jobId for refs and match scores", () => {
    expect(jobKey({ source: "fixture", jobId: "42" })).toBe("fixture:42");
    const score = { source: "jsearch", jobId: "j-1" } as JobMatchScore;
    expect(jobKey(score)).toBe("jsearch:j-1");
  });

  it("prefers jobId over a row id", () => {
    const row = {
      id: "11111111-2222-3333-4444-555555555555",
      source: "jsearch",
      jobId: "j-9",
    };
    expect(jobKey(row)).toBe("jsearch:j-9");
  });
});

describe("queryKey", () => {
  it("collapses whitespace, trims and lowercases", () => {
    expect(queryKey("  Senior   React\tDeveloper \n")).toBe("senior react developer");
    expect(queryKey("React Developer")).toBe(queryKey("react  developer"));
  });

  it("keeps punctuation", () => {
    expect(queryKey("C++ / .NET")).toBe("c++ / .net");
  });
});

describe("run status", () => {
  it.each<[SearchRunStatus, boolean]>([
    ["queued", true],
    ["running", true],
    ["completed", false],
    ["partial", false],
    ["failed", false],
  ])("search run %s is active: %s", (status, expected) => {
    expect(isSearchRunActive({ status })).toBe(expected);
  });

  it.each<[MatchRunStatus, boolean]>([
    ["queued", true],
    ["running", true],
    ["completed", false],
    ["failed", false],
  ])("match run %s is active: %s", (status, expected) => {
    expect(isMatchRunActive({ status })).toBe(expected);
  });

  it("treats a missing run as inactive", () => {
    expect(isSearchRunActive(null)).toBe(false);
    expect(isSearchRunActive(undefined)).toBe(false);
    expect(isMatchRunActive(null)).toBe(false);
    expect(isMatchRunActive(undefined)).toBe(false);
  });
});

describe("formatUpdatedAgo", () => {
  const secondsAgo = (seconds: number) =>
    new Date(NOW.getTime() - seconds * 1000).toISOString();

  it.each([
    [0, "just now"],
    [59, "just now"],
    [60, "1 minute ago"],
    [5 * 60, "5 minutes ago"],
    [59 * 60 + 59, "59 minutes ago"],
    [60 * 60, "1 hour ago"],
    [23 * 60 * 60, "23 hours ago"],
    [24 * 60 * 60, "1 day ago"],
    [3 * 24 * 60 * 60 + 5, "3 days ago"],
    [45 * 24 * 60 * 60, "45 days ago"],
  ])("formats %i seconds ago as %j", (seconds, expected) => {
    expect(formatUpdatedAgo(secondsAgo(seconds), NOW)).toBe(expected);
  });

  it("treats future times (clock skew) as just now", () => {
    expect(formatUpdatedAgo(secondsAgo(-300), NOW)).toBe("just now");
  });

  it("returns null for a missing or unparseable time", () => {
    expect(formatUpdatedAgo(null, NOW)).toBeNull();
    expect(formatUpdatedAgo(undefined, NOW)).toBeNull();
    expect(formatUpdatedAgo("", NOW)).toBeNull();
    expect(formatUpdatedAgo("yesterday", NOW)).toBeNull();
  });

  it("defaults now to the current time", () => {
    expect(formatUpdatedAgo(new Date().toISOString())).toBe("just now");
  });
});

describe("toMatchTier", () => {
  it.each([
    [0, "weak"],
    [69, "weak"],
    [70, "moderate"],
    [79, "moderate"],
    [80, "strong"],
    [100, "strong"],
  ])("maps %i to %s", (overall, tier) => {
    expect(toMatchTier(overall)).toBe(tier);
  });

  it("exposes the thresholds", () => {
    expect(MATCH_TIER_THRESHOLDS).toEqual({ strong: 80, moderate: 70 });
  });
});

describe("score checklist text", () => {
  it.each([
    [1, "1 year"],
    [3, "3 years"],
    [2.46, "2.5 years"],
    [0, "0 years"],
  ])("formatYears(%p) is %s", (years, text) => {
    expect(formatYears(years)).toBe(text);
  });

  it("says the experience, leaving out what the score does not state", () => {
    expect(
      describeMatchExperience({ candidateYears: 3, candidateLevel: "mid", requiredYears: 5, requiredLevel: "senior" })
    ).toBe("You: 3 years, mid. Asks: 5+ years, senior.");
    expect(
      describeMatchExperience({ candidateYears: 1, candidateLevel: null, requiredYears: null, requiredLevel: "junior" })
    ).toBe("You: 1 year. Asks: junior.");
    // Years asked of 0 are not stated.
    expect(
      describeMatchExperience({ candidateYears: 4, candidateLevel: "mid", requiredYears: 0, requiredLevel: null })
    ).toBe("You: 4 years, mid.");
    expect(describeMatchExperience(null)).toBeNull();
  });

  it("names the role categories, and an unknown one from its key", () => {
    expect(formatRoleCategory("frontend")).toBe("Frontend");
    expect(formatRoleCategory("ml_ai")).toBe("Machine learning and AI");
    expect(formatRoleCategory("devops_platform")).toBe("DevOps and platform");
    expect(formatRoleCategory("site_reliability")).toBe("Site reliability");
    expect(formatRoleCategory("")).toBe("Other");
  });
});

describe("matchSummary", () => {
  const match = { overall: 72, summary: "Re-scoring with the new scoring..." } as JobMatchScore;
  const old = { match, scoreOutdated: true, outdatedReason: "scorer" as const };

  it("tells to re-score an older scorer's score that no refresh will update", () => {
    expect(matchSummary({ ...old, scoring: null })).toBe("Scored with the earlier scoring. Re-score to see the details.");
    expect(matchSummary(old, { profile: true, scorer: false })).toBe(
      "Scored with the earlier scoring. Re-score to see the details."
    );
    // A refresh would not select it (it cannot be scored).
    expect(matchSummary({ ...old, scorable: false }, { profile: true, scorer: true })).toBe(
      "Scored with the earlier scoring. Re-score to see the details."
    );
  });

  it("says an older scorer's score is being updated while the free refresh is pending or about to start", () => {
    expect(matchSummary(old, { profile: false, scorer: true })).toBe(
      "Scored with the earlier scoring; updating to the new scoring."
    );
  });

  it("keeps the score's own sentence while a run holds it, and for every other score", () => {
    expect(matchSummary({ ...old, scoring: "queued" })).toBe("Re-scoring with the new scoring...");
    const current = { ...match, summary: "You meet 2 of 3." };
    expect(matchSummary({ match: current, scoreOutdated: true, outdatedReason: "profile" })).toBe("You meet 2 of 3.");
    expect(matchSummary({ match: current, scoreOutdated: false, outdatedReason: null })).toBe("You meet 2 of 3.");
    expect(matchSummary({ match: null, scoreOutdated: false, outdatedReason: null })).toBe("");
  });
});

describe("apportion", () => {
  it.each<[number[], number, number[]]>([
    // The checklist's points: 76.1 shown to one decimal, the score 76.
    [[41.7, 8.3, 16.7, 9.4], 76, [42, 8, 17, 9]],
    // Rounded one by one they would make 78.
    [[40.5, 20.5, 15.5], 76, [40, 20, 16]],
    [[55.8, 7.2], 63, [56, 7]],
    [[10, 0], 10, [10, 0]],
    [[0, 0], 5, [0, 0]],
  ])("splits %p into whole numbers that make %p: %p", (values, total, shares) => {
    expect(apportion(values, total)).toEqual(shares);
    if (values.some((value) => value > 0)) expect(shares.reduce((sum, share) => sum + share, 0)).toBe(total);
  });
});

describe("percentShares", () => {
  it.each<[number[], number[]]>([
    [[0.5, 0.25, 0.25], [50, 25, 25]],
    [[1, 1, 1], [34, 33, 33]],
    [[0.556, 0.167, 0.167, 0.111], [55, 17, 17, 11]],
    [[0.833, 0.167], [83, 17]],
    [[1], [100]],
    [[0, 0], [0, 0]],
  ])("rounds %p to whole percentages %p (they make 100 when there is weight)", (weights, shares) => {
    expect(percentShares(weights)).toEqual(shares);
  });
});

describe("scoreNotice", () => {
  const match = { overall: 80 } as JobMatchScore;
  const item = (extra: Partial<FeedItem> = {}) => ({
    match,
    scoreOutdated: true,
    outdatedReason: null,
    scoring: null,
    ...extra,
  });
  const refreshing = { profile: true, scorer: true };

  it("says Updating while a run holds a scored job, whatever its reason", () => {
    expect(scoreNotice(item({ scoring: "queued", outdatedReason: "profile" }), refreshing)).toBe("updating");
    expect(scoreNotice(item({ scoring: "scoring", scoreOutdated: false }))).toBe("updating");
  });

  it("says nothing for an unscored job or a score that is current", () => {
    expect(scoreNotice(item({ match: null, scoring: "queued" }))).toBeNull();
    expect(scoreNotice(item({ scoreOutdated: false }))).toBeNull();
  });

  it("always flags a changed description, and an outdated score without a reason", () => {
    expect(scoreNotice(item({ outdatedReason: "description" }), refreshing)).toBe("outdated");
    expect(scoreNotice(item({ outdatedReason: null }), refreshing)).toBe("outdated");
  });

  it("leaves profile and scorer reasons to the refresh while it takes care of them", () => {
    expect(scoreNotice(item({ outdatedReason: "profile" }), refreshing)).toBeNull();
    expect(scoreNotice(item({ outdatedReason: "scorer" }), refreshing)).toBeNull();
    // Auto-score off: the profile ones are the user's to re-score; the free scorer refresh still runs.
    expect(scoreNotice(item({ outdatedReason: "profile" }), { profile: false, scorer: true })).toBe("outdated");
    expect(scoreNotice(item({ outdatedReason: "scorer" }), { profile: false, scorer: true })).toBeNull();
    // No refresh (it ended or could not start): every outdated score says so.
    expect(scoreNotice(item({ outdatedReason: "profile" }))).toBe("outdated");
    expect(scoreNotice(item({ outdatedReason: "scorer" }))).toBe("outdated");
  });

  it("flags a job the refresh would not select (it cannot be scored), even while the refresh runs", () => {
    expect(scoreNotice(item({ outdatedReason: "profile", scorable: false }), refreshing)).toBe("outdated");
    expect(scoreNotice(item({ outdatedReason: "scorer", scorable: false }), refreshing)).toBe("outdated");
  });
});

describe("formatJobLocation", () => {
  it.each<[string, Pick<JobListing, "location" | "isRemote">, string]>([
    ["a remote job whose location does not say it", { location: "Berlin, DE", isRemote: true }, "Berlin, DE (Remote)"],
    ["a remote job without a location", { location: "", isRemote: true }, "Remote"],
    ["a location that already says remote", { location: "Remote: LATAM, Canada", isRemote: true }, "Remote: LATAM, Canada"],
    ["any case of remote", { location: "REMOTE, worldwide", isRemote: true }, "REMOTE, worldwide"],
    ["an on-site job", { location: "Berlin, DE", isRemote: false }, "Berlin, DE"],
    ["a job without remote data", { location: "Berlin, DE" }, "Berlin, DE"],
    ["no location at all", { location: "" }, ""],
  ])("reads %s", (_label, job, location) => {
    expect(formatJobLocation(job)).toBe(location);
  });
});

describe("parseJobDescription", () => {
  it("splits paragraphs on blank lines and keeps single line breaks inside them", () => {
    expect(parseJobDescription("First line.\nStill the first paragraph.\n\n\nSecond paragraph.")).toEqual([
      { type: "paragraph", text: "First line.\nStill the first paragraph." },
      { type: "paragraph", text: "Second paragraph." },
    ]);
  });

  it("turns -, *, • and · lines into one list, also across blank lines", () => {
    expect(parseJobDescription("- React\n* TypeScript\n\n• Node.js\n  ·  GraphQL  \nAfter the list.")).toEqual([
      { type: "list", items: ["React", "TypeScript", "Node.js", "GraphQL"] },
      { type: "paragraph", text: "After the list." },
    ]);
  });

  it("takes \u2022 and \u00b7 bullets with or without a space, and - or * only with one", () => {
    expect(parseJobDescription("\u2022React\n\u00b7TypeScript\n\u2022 Node.js")).toEqual([
      { type: "list", items: ["React", "TypeScript", "Node.js"] },
    ]);
    expect(parseJobDescription("*Remote* first")).toEqual([{ type: "paragraph", text: "*Remote* first" }]);
  });

  it.each([
    ["at the item's own indentation, capitalized", "  - React\n  We offer great benefits.\n  Apply now.", ["React"], "We offer great benefits.\nApply now."],
    ["unindented, starting with a word that is not all lowercase", "- Python\niOS experience is a plus.", ["Python"], "iOS experience is a plus."],
    ["lowercase after an item that ends a sentence", "- Build things.\nthen ship them", ["Build things."], "then ship them"],
  ])("starts a paragraph for a line after an item %s", (_label, text, items, paragraph) => {
    expect(parseJobDescription(text)).toEqual([
      { type: "list", items },
      { type: "paragraph", text: paragraph },
    ]);
  });

  it("forgets a lone bullet at a blank line", () => {
    expect(parseJobDescription("\u2022\n\nNot an item")).toEqual([{ type: "paragraph", text: "Not an item" }]);
  });

  it("continues an item with the indented or lowercase line right after it", () => {
    expect(
      parseJobDescription("- Build fast screens\n  With React and TypeScript\n- Mentor engineers\nthrough reviews\nAfter the list.")
    ).toEqual([
      { type: "list", items: ["Build fast screens With React and TypeScript", "Mentor engineers through reviews"] },
      { type: "paragraph", text: "After the list." },
    ]);
  });

  it("starts a paragraph for an indented line after a blank line", () => {
    expect(parseJobDescription("- One\n\n  indented later")).toEqual([
      { type: "list", items: ["One"] },
      { type: "paragraph", text: "indented later" },
    ]);
  });

  it("makes the line after a lone bullet that bullet's item", () => {
    expect(parseJobDescription("\u2022\nFirst item\n-\nSecond item\nAfter.")).toEqual([
      { type: "list", items: ["First item", "Second item"] },
      { type: "paragraph", text: "After." },
    ]);
  });

  it.each([
    ["a dash and spaces", `-${" ".repeat(11_998)}x`],
    ["spaced words after a bullet", `- ${"a ".repeat(5_999)}`],
    ["bullets only", "\u2022".repeat(12_000)],
    ["a tab ladder", `\u00b7${" \t".repeat(5_999)}y`],
  ])("parses a 12,000 character line of %s fast", (_label, line) => {
    expect(line.length).toBeGreaterThanOrEqual(11_999);
    const start = performance.now();
    parseJobDescription(line);
    expect(performance.now() - start).toBeLessThan(20);
  });

  it("makes short lines ending with a colon, or in capitals, headings without the colon", () => {
    expect(parseJobDescription("ABOUT THE ROLE\nYou build things.\nRequirements:\n- React")).toEqual([
      { type: "heading", text: "ABOUT THE ROLE" },
      { type: "paragraph", text: "You build things." },
      { type: "heading", text: "Requirements" },
      { type: "list", items: ["React"] },
    ]);
  });

  it.each([
    ["a long line ending with a colon", `${"We are looking for someone who enjoys ".repeat(2)}this:`],
    ["a short capital acronym", "AWS"],
    ["a line with lowercase letters", "About the role"],
    ["a dash without a space", "-React"],
    ["a lone colon", ":"],
  ])("keeps %s as a paragraph", (_label, line) => {
    expect(parseJobDescription(line)).toEqual([{ type: "paragraph", text: line }]);
  });

  it.each([
    ["a list of acronyms", "AWS, GCP, SQL\nMore text."],
    ["capitals without a word of two letters", "A B C D E\nMore text."],
    ["a capitals line that ends the text", "Work from anywhere.\nUS ONLY"],
    ["a colon line that ends the text", "Apply now.\nQuestions:"],
  ])("keeps %s in its paragraph", (_label, text) => {
    expect(parseJobDescription(text)).toEqual([{ type: "paragraph", text }]);
  });

  it("still makes a capitals line with content after it a heading", () => {
    expect(parseJobDescription("US ONLY\nRemote within the United States.")).toEqual([
      { type: "heading", text: "US ONLY" },
      { type: "paragraph", text: "Remote within the United States." },
    ]);
  });

  it("keeps markup as text and reads CRLF line ends", () => {
    expect(parseJobDescription("<b>Bold</b> <script>x</script>\r\n\r\n- <i>item</i>")).toEqual([
      { type: "paragraph", text: "<b>Bold</b> <script>x</script>" },
      { type: "list", items: ["<i>item</i>"] },
    ]);
  });

  it("returns nothing for an empty text", () => {
    expect(parseJobDescription("")).toEqual([]);
    expect(parseJobDescription(" \n\n ")).toEqual([]);
  });
});

describe("formatPostedDate", () => {
  it("formats a posted date, and nothing for an unparseable one", () => {
    expect(formatPostedDate("2026-10-04T12:00:00.000Z")).toBe("Oct 4, 2026");
    expect(formatPostedDate("not a date")).toBeNull();
  });
});

describe("getAgeBucket", () => {
  it.each([
    [0, "success", "Today"],
    [3, "success", "3d ago"],
    [6, "success", "6d ago"],
    [7, "warning", "1w ago"],
    [14, "warning", "2w ago"],
    [20, "warning", "2w ago"],
    [21, "error", "3w ago"],
    [45, "error", "1mo ago"],
  ])("posted %i days ago is %s / %s", (days, color, label) => {
    expect(getAgeBucket(daysAgo(days), NOW)).toEqual({ color, label });
  });

  it("treats a few hours ago as today", () => {
    const fiveHoursAgo = new Date(NOW.getTime() - 5 * 60 * 60 * 1000);
    expect(getAgeBucket(fiveHoursAgo.toISOString(), NOW)).toEqual({
      color: "success",
      label: "Today",
    });
  });

  it("treats future dates (clock skew) as today", () => {
    expect(getAgeBucket(daysAgo(-2), NOW)).toEqual({
      color: "success",
      label: "Today",
    });
  });

  it("returns null for an unparseable date", () => {
    expect(getAgeBucket("not a date", NOW)).toBeNull();
  });
});

/** Intl puts a no-break space between a currency code and its amount ("PLN 120"). */
const plain = (text: string | null) => (text === null ? null : text.replace(/ /g, " "));

describe("formatSalaryRange", () => {
  it("formats a USD range in compact annual notation", () => {
    expect(formatSalaryRange(120000, 150000, "USD")).toBe("$120K - $150K/yr");
  });

  it("defaults to USD and keeps one decimal", () => {
    expect(formatSalaryRange(125500, 1250000)).toBe("$125.5K - $1.3M/yr");
  });

  it("orders reversed bounds and collapses equal bounds", () => {
    expect(formatSalaryRange(150000, 120000, "USD")).toBe("$120K - $150K/yr");
    expect(formatSalaryRange(100000, 100000, "USD")).toBe("$100K/yr");
  });

  it("handles a single bound", () => {
    expect(formatSalaryRange(90000, undefined, "USD")).toBe("From $90K/yr");
    expect(formatSalaryRange(undefined, 150000, "usd")).toBe("Up to $150K/yr");
  });

  it("uses the currency symbol of other ISO codes", () => {
    expect(formatSalaryRange(50000, 60000, "EUR")).toBe("€50K - €60K/yr");
  });

  it("falls back to the raw code for an invalid currency", () => {
    expect(formatSalaryRange(120000, undefined, "DOLLARS")).toBe(
      "From DOLLARS 120K/yr"
    );
  });

  it("returns null without a usable amount", () => {
    expect(formatSalaryRange(undefined, undefined, "USD")).toBeNull();
    expect(formatSalaryRange(0, -5, "USD")).toBeNull();
    expect(formatSalaryRange(Number.NaN, undefined)).toBeNull();
  });

  describe("as posted", () => {
    // Annualized amounts, as stored: hour x2080, day x260, week x52, month x12.
    it.each<[string, number | undefined, number | undefined, string, Parameters<typeof formatSalaryRange>[3], string]>([
      ["PLN per hour (Himalayas)", 249_600, 374_400, "PLN", "hour", "PLN 120 - 180/hour"],
      ["ARS per month", 18_000_000, 24_000_000, "ARS", "month", "ARS 1.5M - 2M/month"],
      ["USD per year", 80_000, 120_000, "USD", "year", "$80K - $120K/yr"],
      ["a null period as yearly", 80_000, 120_000, "USD", null, "$80K - $120K/yr"],
      ["an unknown period as yearly", 80_000, 120_000, "USD", "fortnight" as never, "$80K - $120K/yr"],
      ["USD per hour with cents", 53_560, undefined, "USD", "hour", "From $25.75/hour"],
      ["EUR per day", 104_000, 130_000, "EUR", "day", "€400 - €500/day"],
      ["GBP per week", undefined, 78_000, "GBP", "week", "Up to £1.5K/week"],
      ["BRL per month", 120_000, 120_000, "BRL", "month", "R$10K/month"],
      ["an unknown code per month", 24_000, 36_000, "DOLLARS", "month", "DOLLARS 2K - 3K/month"],
      ["cents on both bounds when either has them", 53_040, 60_008, "USD", "hour", "$25.50 - $28.85/hour"],
      ["a single bound with cents", 53_040, undefined, "USD", "hour", "From $25.50/hour"],
      ["no decimals for yen", 1_769_040, 2_080_000, "JPY", "hour", "¥851 - ¥1K/hour"],
    ])("formats %s", (_label, min, max, currency, period, text) => {
      expect(plain(formatSalaryRange(min, max, currency, period))).toBe(text);
    });
  });
});

describe("salary filter labels", () => {
  it("formats a minimum with its currency and period", () => {
    expect(formatSalaryFloor(50000)).toBe("$50K+/yr");
    expect(plain(formatSalaryFloor(2_000_000, "ARS", "month"))).toBe("ARS 2M+/month");
    expect(formatSalaryFloor(1250000, "usd")).toBe("$1.2M+/yr");
    expect(formatSalaryFloor(0)).toBe("$0+/yr");
    // A minimum never reads higher than it is.
    expect(plain(formatSalaryFloor(2_050_000, "ARS", "month"))).toBe("ARS 2M+/month");
    expect(formatSalaryFloor(1_290_000)).toBe("$1.2M+/yr");
    expect(formatSalaryFloor(99_999)).toBe("$99.9K+/yr");
  });

  it("formats a suggested amount", () => {
    expect(plain(formatSalaryAmount(1_500_000, "ARS"))).toBe("ARS 1.5M");
    expect(formatSalaryAmount(850, "EUR")).toBe("€850");
    expect(formatSalaryAmount(35_000)).toBe("$35K");
  });
});

describe("short and pasted descriptions", () => {
  const short = { descriptionComplete: false };

  it("asks for the full text of a short description until the user pasted one", () => {
    expect(needsFullDescription({ job: short as JobListing, state: { hasCustomDescription: false } as never })).toBe(true);
    expect(needsFullDescription({ job: short as JobListing, state: { hasCustomDescription: true } as never })).toBe(false);
    expect(needsFullDescription({ job: { descriptionComplete: true } as JobListing, state: {} as never })).toBe(false);
    expect(needsFullDescription({ job: {} as JobListing, state: {} as never })).toBe(false);
  });

  it("cleans a pasted description like the backend: line breaks, control characters, blank runs, trim", () => {
    expect(cleanPastedDescription("  \r\nRole\r\nDetails\rMore\u0000\u0007\u009f\n\n\n\n\tEnd  \n")).toBe(
      "Role\nDetails\nMore\n\n\tEnd"
    );
    expect(cleanPastedDescription("\u0000 \n ")).toBe("");
  });
});

describe("collapseBlankLines", () => {
  it.each([
    ["A\n\n\nB", "A\nB"],
    ["A\n \nB", "A\nB"],
    ["A\n  \n\t\nB", "A\nB"],
    ["A\r\n\r\nB\nC", "A\nB\nC"],
    ["A\r\rB", "A\nB"],
    ["A\n\u200B\n\u200C\u200D \nB", "A\nB"],
    ["A\nB", "A\nB"],
    ["\n\nA\n\n", "A"],
    ["\u200B\nA\n\u200D", "A"],
    ["", ""],
    [" \n\t\n ", ""],
    ["One  line, spaces kept", "One  line, spaces kept"],
  ])("turns %j into %j", (text, expected) => {
    expect(collapseBlankLines(text)).toBe(expected);
  });
});

describe("salaries converted to USD", () => {
  it("estimates a yearly USD range for a converted salary, rounded to 2 significant digits", () => {
    // The Himalayas posting: PLN 120 - 180 per hour, USD 63,808 to 95,713.
    expect(
      formatSalaryEstimate({
        salaryMin: 249_600,
        salaryMax: 374_400,
        salaryCurrency: "PLN",
        salaryPeriod: "hour",
        salaryMinUsd: 63_808,
        salaryMaxUsd: 95_713,
      })
    ).toEqual({ text: "about $64K - $96K USD a year (full-time estimate)", converted: true });
    expect(
      formatSalaryEstimate({
        salaryMin: 24_000_000,
        salaryMax: 30_000_000,
        salaryCurrency: "ARS",
        salaryPeriod: "month",
        salaryMinUsd: 15806,
        salaryMaxUsd: 19757,
      })
    ).toEqual({ text: "about $16K - $20K USD a year", converted: true });
    expect(formatSalaryEstimate({ salaryMin: 60000, salaryCurrency: "eur", salaryMinUsd: 69800, salaryMaxUsd: null })).toEqual({
      text: "from about $70K USD a year",
      converted: true,
    });
    expect(formatSalaryEstimate({ salaryMax: 90000, salaryCurrency: "BRL", salaryMaxUsd: 16400 })?.text).toBe(
      "up to about $16K USD a year"
    );
    expect(
      formatSalaryEstimate({ salaryMin: 1, salaryMax: 2, salaryCurrency: "INR", salaryMinUsd: 50000, salaryMaxUsd: 50000 })?.text
    ).toBe("about $50K USD a year");
  });

  it("estimates USD paid by the hour, day or week without the rates, and leaves yearly USD alone", () => {
    expect(formatSalaryEstimate({ salaryMin: 52_000, salaryMax: 62_400, salaryCurrency: "USD", salaryPeriod: "hour" })).toEqual({
      text: "about $52K - $62K USD a year (full-time estimate)",
      converted: false,
    });
    expect(formatSalaryEstimate({ salaryMin: 60_000, salaryCurrency: "USD", salaryPeriod: "month" })?.text).toBe(
      "from about $60K USD a year"
    );
    expect(formatSalaryEstimate({ salaryMin: 90000, salaryMax: 120000, salaryCurrency: "USD", salaryPeriod: "year" })).toBeNull();
    expect(formatSalaryEstimate({ salaryMin: 90000, salaryCurrency: "USD", salaryPeriod: null })).toBeNull();
  });

  it("is not converted for USD, without USD amounts, or when they equal the listed ones without a currency", () => {
    const usd = { salaryMin: 90000, salaryMax: 120000, salaryCurrency: "USD", salaryMinUsd: 90000, salaryMaxUsd: 120000 };
    expect(isConvertedSalary(usd)).toBe(false);
    expect(formatSalaryEstimate(usd)).toBeNull();
    expect(isConvertedSalary({ salaryMin: 24_000_000, salaryCurrency: "ARS", salaryMinUsd: null, salaryMaxUsd: null })).toBe(false);
    expect(formatSalaryEstimate({ salaryMin: 24_000_000, salaryCurrency: "ARS", salaryPeriod: "month" })).toBeNull();
    expect(isConvertedSalary({ salaryMin: 24_000_000, salaryCurrency: "XYZ" })).toBe(false);
    expect(isConvertedSalary({ salaryMin: 90000, salaryMinUsd: 90000 })).toBe(false);
  });

  it("counts a salary without a currency as converted when its USD amounts differ (provider default currency)", () => {
    expect(isConvertedSalary({ salaryMin: 50000, salaryMinUsd: 58000 })).toBe(true);
    expect(formatSalaryEstimate({ salaryMin: 50000, salaryMinUsd: 58000 })?.text).toBe("from about $58K USD a year");
  });
});

describe("API error helpers", () => {
  // Exact 402 body from contract 3.2 (InsufficientFundsException via AllExceptionsFilter).
  const insufficientFundsBody = {
    statusCode: 402,
    timestamp: "2026-10-07T12:00:00.000Z",
    path: "/api/v1/dashboard/jobs/match-runs",
    message: {
      statusCode: 402,
      message: "Insufficient funds",
      error: "InsufficientFunds",
      details: { requiredCents: 1.234, availableCents: 0.5, shortfallCents: 0.734 },
    },
  };

  const jobNotFoundBody = {
    statusCode: 404,
    timestamp: "2026-10-07T12:00:00.000Z",
    path: "/api/v1/dashboard/jobs/postings/0f8e9c1a-2b3c-4d5e-8f90-123456789abc/save",
    message: {
      statusCode: 404,
      error: "Not Found",
      code: "JOB_NOT_FOUND",
      message: "Job not found",
    },
  };

  describe("parseInsufficientFunds", () => {
    it("reads details nested under message (contract 3.2 body)", () => {
      const error = toApiError(402, insufficientFundsBody);
      expect(error.message).toBe("[object Object]");
      expect(parseInsufficientFunds(error)).toEqual({
        requiredCents: 1.234,
        availableCents: 0.5,
        shortfallCents: 0.734,
      });
    });

    it("reads flat details and derives a missing shortfall", () => {
      const error = toApiError(402, {
        statusCode: 402,
        message: "Insufficient funds",
        details: { requiredCents: 10, availableCents: 4 },
      });
      expect(parseInsufficientFunds(error)).toEqual({
        requiredCents: 10,
        availableCents: 4,
        shortfallCents: 6,
      });
    });

    it("returns null amounts for a 402 without details", () => {
      const error = toApiError(402, { statusCode: 402, message: "Insufficient funds" });
      expect(parseInsufficientFunds(error)).toEqual({
        requiredCents: null,
        availableCents: null,
        shortfallCents: null,
      });
    });

    it("returns null for other statuses and non-API errors", () => {
      expect(parseInsufficientFunds(toApiError(404, jobNotFoundBody))).toBeNull();
      expect(parseInsufficientFunds(new Error("boom"))).toBeNull();
      expect(parseInsufficientFunds(null)).toBeNull();
      expect(parseInsufficientFunds("402")).toBeNull();
    });
  });

  describe("getJobsErrorCode and getJobsErrorDetails", () => {
    it("reads the nested domain code", () => {
      expect(getJobsErrorCode(toApiError(404, jobNotFoundBody))).toBe("JOB_NOT_FOUND");
    });

    it("reads FREE_MATCH_UNAVAILABLE", () => {
      const error = toApiError(409, {
        statusCode: 409,
        message: {
          statusCode: 409,
          error: "Conflict",
          code: "FREE_MATCH_UNAVAILABLE",
          message: "Free match is not available",
        },
      });
      expect(getJobsErrorCode(error)).toBe("FREE_MATCH_UNAVAILABLE");
    });

    it("reads a flat code and nested details", () => {
      expect(
        getJobsErrorCode(toApiError(409, { statusCode: 409, code: "MATCH_IN_PROGRESS" }))
      ).toBe("MATCH_IN_PROGRESS");

      const limitError = toApiError(400, {
        statusCode: 400,
        message: {
          statusCode: 400,
          error: "Bad Request",
          code: "MATCH_LIMIT_EXCEEDED",
          message: "Too many jobs",
          details: { maxJobs: 25 },
        },
      });
      expect(getJobsErrorCode(limitError)).toBe("MATCH_LIMIT_EXCEEDED");
      expect(getJobsErrorDetails(limitError)).toEqual({ maxJobs: 25 });
    });

    it("returns null for unknown codes and errors without a code", () => {
      expect(
        getJobsErrorCode(toApiError(400, { statusCode: 400, message: { message: "x", code: "NOPE" } }))
      ).toBeNull();
      expect(getJobsErrorCode(toApiError(402, insufficientFundsBody))).toBeNull();
      expect(getJobsErrorCode(undefined)).toBeNull();
      expect(getJobsErrorDetails(new Error("x"))).toBeNull();
    });

    it.each([
      "JOB_NOT_FOUND",
      "UNKNOWN_SOURCE",
      "PROVIDER_UNAVAILABLE",
      "PROVIDER_BUDGET_EXCEEDED",
      "MATCH_LIMIT_EXCEEDED",
      "MATCH_IN_PROGRESS",
      "FREE_MATCH_UNAVAILABLE",
      "SEARCH_IN_PROGRESS",
      "DRAFT_EMPTY",
      "RUN_NOT_FOUND",
      "TAILOR_IN_PROGRESS",
      "SAVED_SEARCHES_LIMIT",
      "SAVED_SEARCH_NOT_FOUND",
      "TAILOR_TARGET_INVALID",
      "TEMPLATE_NOT_FOUND",
      "CV_NOT_FOUND",
      "UNKNOWN_CURRENCY",
      "ACCOUNT_NOT_FOUND",
      "MATCH_QUEUE_FULL",
      "NOTHING_TO_SCORE",
      "ESTIMATE_CHANGED",
      "RUN_NOT_CANCELLABLE",
      "DESCRIPTION_TOO_SHORT",
    ])("isJobsErrorCode accepts the v2 code %s", (code) => {
      expect(isJobsErrorCode(code)).toBe(true);
    });

    it("isJobsErrorCode rejects removed v1 codes and non-codes", () => {
      expect(isJobsErrorCode("SAVED_JOBS_LIMIT")).toBe(false);
      expect(isJobsErrorCode("HIDDEN_JOBS_LIMIT")).toBe(false);
      expect(isJobsErrorCode("toString")).toBe(false);
      expect(isJobsErrorCode(42)).toBe(false);
    });

    it("reads the active run id of SEARCH_IN_PROGRESS", () => {
      const error = toApiError(409, {
        statusCode: 409,
        message: {
          statusCode: 409,
          error: "Conflict",
          code: "SEARCH_IN_PROGRESS",
          message: "A search is already running",
          details: { runId: "run-1" },
        },
      });
      expect(getJobsErrorCode(error)).toBe("SEARCH_IN_PROGRESS");
      expect(getJobsErrorDetails(error)).toEqual({ runId: "run-1" });
    });
  });

  describe("getApiErrorStatus", () => {
    it("reads the status of API errors and returns null otherwise", () => {
      expect(getApiErrorStatus(toApiError(404, jobNotFoundBody))).toBe(404);
      expect(getApiErrorStatus(new ApiError("Network Error: No response received", 503))).toBe(503);
      expect(getApiErrorStatus({ errorData: { statusCode: 500 } })).toBe(500);
      expect(getApiErrorStatus(new Error("socket hang up"))).toBeNull();
      expect(getApiErrorStatus(null)).toBeNull();
    });
  });

  describe("isOutcomeUnknown", () => {
    it("is true for network errors, 5xx without a jobs code and non-API errors", () => {
      expect(isOutcomeUnknown(new ApiError("Network Error: No response received", 503))).toBe(true);
      expect(isOutcomeUnknown(toApiError(500, { statusCode: 500, message: "Internal server error" }))).toBe(true);
      expect(isOutcomeUnknown(new Error("socket hang up"))).toBe(true);
    });

    it("is false for a known answer: a 4xx or a jobs domain code", () => {
      expect(isOutcomeUnknown(toApiError(402, insufficientFundsBody))).toBe(false);
      expect(isOutcomeUnknown(toApiError(404, jobNotFoundBody))).toBe(false);
      const unavailable = toApiError(503, {
        statusCode: 503,
        message: { statusCode: 503, code: "PROVIDER_UNAVAILABLE", message: "Unavailable" },
      });
      expect(isOutcomeUnknown(unavailable)).toBe(false);
    });
  });

  describe("isNoResponse", () => {
    it("is true when no answer came from the server", () => {
      expect(isNoResponse(new ApiError("Network Error: No response received", 503))).toBe(true);
      expect(isNoResponse(Object.assign(new Error("Network Error: No response received"), { statusCode: 503 }))).toBe(
        true
      );
    });

    it("is false for any answer of the API, and for other errors", () => {
      expect(isNoResponse(toApiError(503, { statusCode: 503, message: "Service Unavailable" }))).toBe(false);
      expect(isNoResponse(toApiError(500, { statusCode: 500, message: "Internal server error" }))).toBe(false);
      expect(isNoResponse(new ApiError("Request Setup Error: bad config", 500))).toBe(false);
      expect(isNoResponse(new Error("socket hang up"))).toBe(false);
    });
  });

  describe("nothingToScoreMessage", () => {
    const SHORT =
      "None of these jobs can be scored: their descriptions are too short. Add a job's full description from its card to score it.";
    const WAITING = "All of these jobs are already scored or waiting to be scored.";

    it.each([
      ["only short descriptions are left", 0, 5, SHORT],
      ["some are waiting", 3, 0, WAITING],
      ["some are waiting and the rest are short", 2, 1, WAITING],
      ["nothing was selected", 0, 0, WAITING],
      ["the counts are missing", undefined, undefined, WAITING],
    ])("says why when %s", (_label, alreadyQueued, unscorable, message) => {
      expect(nothingToScoreMessage(alreadyQueued, unscorable)).toBe(message);
    });
  });

  describe("getJobsErrorMessage", () => {
    const FALLBACK = "Could not save the job. Please try again.";

    const domainError = (statusCode: number, code: string, message: string) =>
      toApiError(statusCode, {
        statusCode,
        message: { statusCode, error: "Error", code, message },
      });

    it.each([
      [404, "JOB_NOT_FOUND", "This job is no longer in your list."],
      [404, "SAVED_SEARCH_NOT_FOUND", "This saved search no longer exists."],
      [404, "ACCOUNT_NOT_FOUND", "Your account could not be found. Sign in again."],
      [
        429,
        "PROVIDER_BUDGET_EXCEEDED",
        "You have run a lot of job searches in a short time. Please wait a few minutes and try again.",
      ],
      [400, "MATCH_LIMIT_EXCEEDED", "Your free match is now available. Close this window and score again to use it."],
      [404, "TEMPLATE_NOT_FOUND", "That template is no longer available. Choose another template."],
      [404, "CV_NOT_FOUND", "That CV no longer exists. Choose another CV."],
      [
        409,
        "SEARCH_IN_PROGRESS",
        "A search is already running. Its results will appear here when it finishes.",
      ],
      [400, "DRAFT_EMPTY", "Add at least one search query first."],
      [400, "LOCATION_REQUIRED", "Add the country you can work from under Location, then search."],
      [
        400,
        "UNKNOWN_CURRENCY",
        "Salaries in that currency cannot be compared yet. Choose another currency for the salary filter.",
      ],
      [
        409,
        "TAILOR_IN_PROGRESS",
        "A CV is already being tailored for this job. Please wait a moment and try again.",
      ],
      [409, "MATCH_QUEUE_FULL", "Too many scoring requests are waiting. Try again when some finish."],
      [409, "NOTHING_TO_SCORE", "All of these jobs are already scored or waiting to be scored."],
      [409, "ESTIMATE_CHANGED", "The cost changed. Check the new estimate."],
      [409, "RUN_NOT_CANCELLABLE", "This scoring already started and can no longer be cancelled."],
      [422, "DESCRIPTION_TOO_SHORT", "This job only has a short description. Add its full description to score it."],
    ])("gives a friendly message for a %i %s", (statusCode, code, expected) => {
      expect(getJobsErrorMessage(domainError(statusCode, code, "raw backend text"), FALLBACK)).toBe(expected);
    });

    it("uses the fallback for codes without a message of their own, never the backend text", () => {
      expect(getJobsErrorMessage(domainError(404, "RUN_NOT_FOUND", "Run not found"), FALLBACK)).toBe(FALLBACK);
      expect(
        getJobsErrorMessage(
          domainError(400, "TAILOR_TARGET_INVALID", "Send exactly one of templateId and cvId"),
          FALLBACK
        )
      ).toBe(FALLBACK);
      expect(getJobsErrorMessage(domainError(409, "HIDDEN_JOBS_LIMIT", "raw backend text"), FALLBACK)).toBe(FALLBACK);
    });

    it.each<[string, unknown]>([
      ["a 402 body", toApiError(402, insufficientFundsBody)],
      [
        "a validation array",
        toApiError(400, {
          statusCode: 400,
          message: {
            statusCode: 400,
            error: "Bad Request",
            message: ["each location must be an ISO 3166-1 alpha-2 country code"],
          },
        }),
      ],
      ["a 401 text", toApiError(401, { statusCode: 401, message: "Unauthorized" })],
      ["a raw server error", toApiError(500, { statusCode: 500, message: "Invalid prisma.jobPosting.findMany() invocation" })],
      ["a 503 body", toApiError(503, { statusCode: 503, message: { statusCode: 503, message: "Upstream down" } })],
      ["an id in a message", toApiError(404, { statusCode: 404, message: "CV with ID 123 not found for this user." })],
      ["a request setup error", new ApiError("Request Setup Error: bad config", 500)],
      ["a plain error", new Error("socket hang up")],
      ["an empty nested message", { statusCode: 500, errorData: { message: {} } }],
      ["nothing", null],
    ])("shows the fallback for %s, never its text", (_label, error) => {
      expect(getJobsErrorMessage(error, FALLBACK)).toBe(FALLBACK);
    });

    it("says the server could not be reached for a network error", () => {
      expect(getJobsErrorMessage(new ApiError("Network Error: No response received", 503), FALLBACK)).toBe(
        "Could not reach Curri. Check your connection and try again."
      );
    });

    it("replaces the throttler text on any 429 without the budget code", () => {
      const throttled = toApiError(429, { statusCode: 429, message: "ThrottlerException: Too Many Requests" });
      expect(getJobsErrorMessage(throttled, FALLBACK)).toBe("Too many requests. Please wait a moment and try again.");
      expect(getJobsErrorMessage(toApiError(429, { statusCode: 429, message: { code: "NOPE" } }), FALLBACK)).toBe(
        "Too many requests. Please wait a moment and try again."
      );
    });
  });
});

describe("getDegradedMessage", () => {
  const failure = (reason: string) =>
    ({ provider: "jsearch", query: "React", reason }) as Parameters<typeof getDegradedMessage>[0][number];

  it.each([
    [
      "timeout",
      "Some job sources took too long to respond, so results may be incomplete. Try searching again in a minute.",
    ],
    [
      "rate_limited",
      "Some job sources are busy right now, so results may be incomplete. Try searching again in a few minutes.",
    ],
    [
      "unavailable",
      "Some job sources are unavailable right now, so results may be incomplete. Try searching again later.",
    ],
  ])("explains a %s failure", (reason, expected) => {
    expect(getDegradedMessage([failure(reason), failure(reason)])).toBe(expected);
  });

  it("uses the generic message for mixed or unknown reasons", () => {
    const generic =
      "Some job sources did not respond, so results may be incomplete. Try searching again in a minute.";
    expect(getDegradedMessage([failure("timeout"), failure("unavailable")])).toBe(generic);
    expect(getDegradedMessage([failure("Request failed with status code 502")])).toBe(generic);
    expect(getDegradedMessage([failure("toString")])).toBe(generic);
  });

  it("ignores sources that are not set up when choosing the message", () => {
    expect(getDegradedMessage([failure("not_configured"), failure("timeout")])).toBe(
      "Some job sources took too long to respond, so results may be incomplete. Try searching again in a minute."
    );
  });

  it("has nothing to say without failures, or with only sources that are not set up", () => {
    expect(getDegradedMessage([])).toBeNull();
    expect(getDegradedMessage([failure("not_configured"), failure("not_configured")])).toBeNull();
  });
});

describe("isHttpUrl", () => {
  it("accepts absolute http and https URLs", () => {
    expect(isHttpUrl("https://example.com/jobs/1")).toBe(true);
    expect(isHttpUrl("http://example.com")).toBe(true);
    expect(isHttpUrl("HTTPS://EXAMPLE.COM")).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    " javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "ms-msdt:/id PCWDiagnostic /skip force",
    "data:text/html,<script>alert(1)</script>",
    "file:///etc/passwd",
    "/jobs/apply",
    "example.com/jobs",
    "",
  ])("rejects %j", (url) => {
    expect(isHttpUrl(url)).toBe(false);
  });
});

describe("job URLs", () => {
  it("encodes reserved characters in the public path", () => {
    expect(getPublicJobPath(baseJob)).toBe("/jobs/jsearch/abc%2Fdef%3D%3D");
    expect(getPublicJobPath({ source: "fixture", jobId: "a b?c" })).toBe(
      "/jobs/fixture/a%20b%3Fc"
    );
  });

  it("round-trips ids with = and / through decodeJobIdParam", () => {
    const encoded = encodeURIComponent("abc/def==");
    expect(decodeJobIdParam(encoded)).toBe("abc/def==");
  });

  it("leaves already-decoded and malformed params untouched", () => {
    expect(decodeJobIdParam("abc/def==")).toBe("abc/def==");
    expect(decodeJobIdParam("100%")).toBe("100%");
  });
});

describe("schema.org JSON-LD", () => {
  it.each([
    ["FULLTIME", "FULL_TIME"],
    ["PARTTIME", "PART_TIME"],
    ["CONTRACTOR", "CONTRACTOR"],
    ["INTERN", "INTERN"],
    ["full-time", "FULL_TIME"],
    ["Part Time", "PART_TIME"],
  ])("maps employment type %s to %s", (input, expected) => {
    expect(toSchemaOrgEmploymentType(input)).toBe(expected);
  });

  it("returns undefined for missing or unknown employment types", () => {
    expect(toSchemaOrgEmploymentType(undefined)).toBeUndefined();
    expect(toSchemaOrgEmploymentType("GIG")).toBeUndefined();
  });

  it("builds a JobPosting with all optional fields", () => {
    const job: JobListing = {
      ...baseJob,
      isRemote: true,
      employmentType: "FULLTIME",
      salaryMin: 90000,
      salaryMax: 120000,
      salaryCurrency: "EUR",
    };
    const canonical = "https://curri-ai.com/jobs/jsearch/abc%2Fdef%3D%3D";

    expect(buildJobPostingJsonLd(job, canonical)).toEqual({
      "@context": "https://schema.org",
      "@type": "JobPosting",
      title: "Senior Frontend Engineer",
      description: "Build things.",
      datePosted: "2026-10-01T00:00:00.000Z",
      hiringOrganization: { "@type": "Organization", name: "Acme" },
      employmentType: "FULL_TIME",
      jobLocation: { "@type": "Place", address: "Berlin, Germany" },
      jobLocationType: "TELECOMMUTE",
      baseSalary: {
        "@type": "MonetaryAmount",
        currency: "EUR",
        value: {
          "@type": "QuantitativeValue",
          unitText: "YEAR",
          minValue: 90000,
          maxValue: 120000,
        },
      },
      url: canonical,
    });
  });

  it("omits optional fields that are absent", () => {
    const jsonLd = buildJobPostingJsonLd({ ...baseJob, location: "" }, "https://x.test/j");
    expect(jsonLd).not.toHaveProperty("employmentType");
    expect(jsonLd).not.toHaveProperty("jobLocation");
    expect(jsonLd).not.toHaveProperty("jobLocationType");
    expect(jsonLd).not.toHaveProperty("baseSalary");
    expect(jsonLd.url).toBe("https://x.test/j");
  });

  it("emits a single salary bound without an unknown currency", () => {
    const jsonLd = buildJobPostingJsonLd({ ...baseJob, salaryMax: 70000 }, "https://x.test/j");
    expect(jsonLd.baseSalary).toEqual({
      "@type": "MonetaryAmount",
      value: { "@type": "QuantitativeValue", unitText: "YEAR", maxValue: 70000 },
    });
  });

  it("serializeJsonLd escapes </script> breakouts and round-trips", () => {
    const job: JobListing = {
      ...baseJob,
      title: "</script><script>alert(1)</script>",
      description: "a < b <!-- c",
    };
    const payload = buildJobPostingJsonLd(job, "https://x.test/j");
    const serialized = serializeJsonLd(payload);

    expect(serialized).not.toContain("<");
    expect(serialized).not.toContain("</script>");
    expect(serialized).toContain("\\u003c/script>");
    expect(JSON.parse(serialized)).toEqual(payload);
  });
});
