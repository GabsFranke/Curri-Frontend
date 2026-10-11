import type { JobSearchFilters } from "@/types/jobs.types";
import {
  FILTER_CATEGORIES,
  FILTER_GROUPS,
  MAX_FILTER_TERMS,
  activeCategories,
  clearCategory,
  clearFiltersInView,
  countActiveValues,
  countCategoryValues,
  describeExperience,
  describeRequiredExperience,
  describeFilters,
  describeFiltersInView,
  filtersEqual,
  formatEmploymentType,
  formatExperienceChip,
  formatMaxYears,
  formatTimeZones,
  formatUtcOffset,
  getEligibility,
  getFilterCategory,
  groupFilterChips,
  normalizeFilters,
  removeFilterChip,
  removeFilterField,
  normalizeTerms,
  searchFilterCategories,
  toEmploymentType,
} from "../jobFilters";

/** One value of every filter key, in category order. */
const EVERY_FILTER: JobSearchFilters = {
  datePosted: "week",
  hideStale: true,
  hideViewed: true,
  hideApplied: true,
  matchTiers: ["strong", "unscored"],
  titleIncludes: ["Frontend"],
  titleExcludes: ["Senior", "Lead"],
  keywordIncludes: ["React"],
  keywordExcludes: ["PHP"],
  seniorities: ["entry", "mid"],
  maxYearsExperience: 3,
  employmentTypes: ["FULLTIME", "CONTRACTOR"],
  remote: true,
  eligibleCountries: ["AR", "BR"],
  excludeWorldwide: true,
  locations: ["Berlin, Germany"],
  salaryMin: 2000000,
  salaryCurrency: "ARS",
  salaryPeriod: "month",
  salaryRequired: true,
  companies: ["Acme, Inc."],
  excludeCompanies: ["Globex"],
};

describe("normalizeTerms", () => {
  it("trims, collapses whitespace and drops empty, too long and case-insensitive duplicates", () => {
    expect(
      normalizeTerms(["  Senior  ", "senior", "Staff   Engineer", "", "   ", "x".repeat(61), "x".repeat(60), 7, null])
    ).toEqual(["Senior", "Staff Engineer", "x".repeat(60)]);
  });

  it("keeps the first spelling and caps the list at 20", () => {
    const many = Array.from({ length: 25 }, (_, index) => `term${index}`);
    expect(normalizeTerms(["Java", "JAVA", ...many])).toHaveLength(MAX_FILTER_TERMS);
    expect(normalizeTerms(["Java", "JAVA"])).toEqual(["Java"]);
  });

  it("reads anything that is not an array as no terms", () => {
    expect(normalizeTerms("Senior")).toEqual([]);
    expect(normalizeTerms(undefined)).toEqual([]);
  });
});

describe("normalizeFilters", () => {
  it("keeps every valid filter", () => {
    expect(normalizeFilters(EVERY_FILTER)).toEqual(EVERY_FILTER);
  });

  it("drops unknown keys, invalid values, empty lists and false flags, and keeps remote=false", () => {
    expect(
      normalizeFilters({
        remote: false,
        age: "fresh",
        tier: "strong",
        employmentTypes: ["FULLTIME", "TEMP", "FULLTIME"],
        seniorities: [],
        maxYearsExperience: 21,
        salaryMin: -1,
        salaryRequired: false,
        datePosted: "year",
        hideStale: false,
        hideViewed: "true",
        matchTiers: ["excellent"],
        titleIncludes: [],
        locations: ["   "],
      })
    ).toEqual({ remote: false, employmentTypes: ["FULLTIME"] });
  });

  it("puts enum lists in their canonical order", () => {
    expect(
      normalizeFilters({ employmentTypes: ["INTERN", "FULLTIME"], seniorities: ["lead", "intern"], matchTiers: ["unscored", "weak"] })
    ).toEqual({ employmentTypes: ["FULLTIME", "INTERN"], seniorities: ["intern", "lead"], matchTiers: ["weak", "unscored"] });
  });

  it("keeps valid eligible countries uppercased in their order, at most 10, and excludeWorldwide only when true", () => {
    expect(
      normalizeFilters({ eligibleCountries: ["br", "XX", "AR", "BR", 7, " cl "], excludeWorldwide: true })
    ).toEqual({ eligibleCountries: ["BR", "AR", "CL"], excludeWorldwide: true });
    expect(normalizeFilters({ eligibleCountries: [], excludeWorldwide: false })).toEqual({});
    expect(normalizeFilters({ eligibleCountries: "AR", excludeWorldwide: "true" })).toEqual({});
    const many = ["AR", "BR", "CL", "CO", "MX", "PE", "UY", "PY", "BO", "EC", "VE"];
    expect(normalizeFilters({ eligibleCountries: many }).eligibleCountries).toEqual(many.slice(0, 10));
  });

  it("keeps the salary currency and period only with an amount, uppercased, without the defaults", () => {
    expect(normalizeFilters({ salaryMin: 2000000, salaryCurrency: " ars ", salaryPeriod: "month" })).toEqual({
      salaryMin: 2000000,
      salaryCurrency: "ARS",
      salaryPeriod: "month",
    });
    expect(normalizeFilters({ salaryMin: 50000, salaryCurrency: "USD", salaryPeriod: "year" })).toEqual({ salaryMin: 50000 });
    expect(normalizeFilters({ salaryMin: 50000, salaryCurrency: "pesos", salaryPeriod: "week" })).toEqual({ salaryMin: 50000 });
    expect(normalizeFilters({ salaryCurrency: "ARS", salaryPeriod: "month" })).toEqual({});
  });

  it("reads a legacy matchTier as matchTiers and keeps valid sources", () => {
    expect(normalizeFilters({ matchTier: "strong", sources: ["fixture", "Bad Source", "fixture"] })).toEqual({
      matchTiers: ["strong"],
      sources: ["fixture"],
    });
    expect(normalizeFilters({ matchTier: "strong", matchTiers: ["weak"] })).toEqual({ matchTiers: ["weak"] });
    expect(normalizeFilters({ matchTier: "nope" })).toEqual({});
  });

  it.each([null, undefined, "remote", 42, []])("reads %p as no filters", (raw) => {
    expect(normalizeFilters(raw)).toEqual({});
  });
});

describe("filtersEqual", () => {
  it("compares normalized filters", () => {
    expect(filtersEqual({ matchTier: "strong" }, { matchTiers: ["strong"] })).toBe(true);
    expect(filtersEqual({ employmentTypes: ["PARTTIME", "FULLTIME"] }, { employmentTypes: ["FULLTIME", "PARTTIME"] })).toBe(true);
    expect(filtersEqual({ hideStale: false }, {})).toBe(true);
    expect(filtersEqual(null, {})).toBe(true);
  });

  it("tells different filters apart, including the term spelling and sources", () => {
    expect(filtersEqual({ titleExcludes: ["Senior"] }, { titleExcludes: ["senior"] })).toBe(false);
    expect(filtersEqual({ remote: true }, { remote: false })).toBe(false);
    expect(filtersEqual({ sources: ["fixture"] }, {})).toBe(false);
  });
});

describe("categories", () => {
  it("groups the categories as in the dialog nav (D8)", () => {
    const byGroup = FILTER_GROUPS.map((group) => [
      group.label,
      FILTER_CATEGORIES.filter((category) => category.group === group.id).map((category) => category.label),
    ]);
    expect(byGroup).toEqual([
      ["Results", ["Date posted", "Exclude jobs", "Match score"]],
      ["Role", ["Job title", "Keywords and skills", "Experience", "Job type"]],
      ["Location", ["Workplace", "Location"]],
      ["Pay", ["Salary"]],
      ["Company", ["Company"]],
    ]);
  });

  it("gives every filter key except sources exactly one category", () => {
    const keys = FILTER_CATEGORIES.flatMap((category) => category.keys);
    expect(new Set(keys).size).toBe(keys.length);
    expect([...keys].sort()).toEqual(Object.keys(EVERY_FILTER).sort());
  });

  it("narrows the categories by label, group and keywords", () => {
    expect(searchFilterCategories("").map((category) => category.id)).toHaveLength(FILTER_CATEGORIES.length);
    expect(searchFilterCategories("  SAL ").map((category) => category.id)).toEqual(["salary"]);
    expect(searchFilterCategories("remote").map((category) => category.id)).toEqual(["workplace"]);
    expect(searchFilterCategories("role title").map((category) => category.id)).toEqual(["jobTitle"]);
    expect(searchFilterCategories("seniority").map((category) => category.id)).toEqual(["experience"]);
    expect(searchFilterCategories("worldwide").map((category) => category.id)).toEqual(["location"]);
    expect(searchFilterCategories("country").map((category) => category.id)).toEqual(["location"]);
    expect(searchFilterCategories("zzz")).toEqual([]);
  });

  it("looks up a category by id", () => {
    expect(getFilterCategory("company").keys).toEqual(["companies", "excludeCompanies"]);
  });
});

describe("describeFilters", () => {
  it("labels every value, in category order", () => {
    expect(describeFilters(EVERY_FILTER).map((chip) => [chip.category, chip.label])).toEqual([
      ["datePosted", "Past week"],
      ["exclude", "Hide possibly closed"],
      ["exclude", "Hide viewed"],
      ["exclude", "Hide applied"],
      ["matchScore", "Strong match"],
      ["matchScore", "Not scored"],
      ["jobTitle", "Title: Frontend"],
      ["jobTitle", "Title not: Senior"],
      ["jobTitle", "Title not: Lead"],
      ["keywords", "Keyword: React"],
      ["keywords", "Without: PHP"],
      ["experience", "Entry level"],
      ["experience", "Mid level"],
      ["experience", "Up to 3 yrs experience"],
      ["jobType", "Full-time"],
      ["jobType", "Contract"],
      ["workplace", "Remote"],
      ["location", "Open to: Argentina"],
      ["location", "Open to: Brazil"],
      ["location", "No worldwide jobs"],
      ["location", "Location: Berlin, Germany"],
      ["salary", "ARS\u00a02M+/month"],
      ["salary", "Salary listed"],
      ["company", "Company: Acme, Inc."],
      ["company", "Hide company: Globex"],
    ]);
  });

  it.each<[JobSearchFilters, string[]]>([
    [{ remote: false }, ["On-site"]],
    [{ employmentTypes: ["PARTTIME", "INTERN"] }, ["Part-time", "Internship"]],
    [
      { seniorities: ["intern", "senior", "lead", "director"] },
      ["Intern", "Senior", "Lead / Staff / Principal", "Director / Executive"],
    ],
    [{ maxYearsExperience: 0 }, ["No experience required"]],
    [{ datePosted: "day" }, ["Past 24 hours"]],
    [{ datePosted: "3days" }, ["Past 3 days"]],
    [{ datePosted: "2weeks" }, ["Past 2 weeks"]],
    [{ datePosted: "month" }, ["Past month"]],
    [{ datePosted: "any" }, ["Any time"]],
    [{ matchTiers: ["moderate", "weak"] }, ["Moderate match", "Weak match"]],
  ])("labels %j", (filters, labels) => {
    expect(describeFilters(filters).map((chip) => chip.label)).toEqual(labels);
  });

  it("gives every chip a unique key", () => {
    const keys = describeFilters(EVERY_FILTER).map((chip) => chip.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("removes one value, and the whole key with its last value", () => {
    const chips = describeFilters({ titleExcludes: ["Senior", "Lead"], remote: true, sources: ["fixture"] });
    const senior = chips.find((chip) => chip.label === "Title not: Senior");
    expect(senior?.remove()).toEqual({ remote: true, titleExcludes: ["Lead"], sources: ["fixture"] });

    const remote = chips.find((chip) => chip.label === "Remote");
    expect(remote?.remove()).toEqual({ titleExcludes: ["Senior", "Lead"], sources: ["fixture"] });

    const lead = describeFilters({ titleExcludes: ["Lead"] })[0];
    expect(lead.remove()).toEqual({});
  });

  it("shows no chip for sources and reads stored legacy filters", () => {
    expect(describeFilters({ sources: ["jsearch"] })).toEqual([]);
    expect(describeFilters({ matchTier: "strong" }).map((chip) => chip.label)).toEqual(["Strong match"]);
    expect(describeFilters(null)).toEqual([]);
  });
});

describe("counts and clearing", () => {
  it("counts active values overall and per category", () => {
    expect(countActiveValues(EVERY_FILTER)).toBe(25);
    expect(countActiveValues({})).toBe(0);
    expect(countActiveValues({ sources: ["fixture"] })).toBe(0);
    expect(countCategoryValues(EVERY_FILTER, "exclude")).toBe(3);
    expect(countCategoryValues(EVERY_FILTER, "experience")).toBe(3);
    expect(countCategoryValues(EVERY_FILTER, "location")).toBe(4);
    expect(countCategoryValues({ remote: true }, "salary")).toBe(0);
  });

  it("lists the active categories in nav order", () => {
    expect(activeCategories({ salaryMin: 50000, remote: true, datePosted: "day" })).toEqual([
      "datePosted",
      "workplace",
      "salary",
    ]);
  });

  it("removes one open country, and clears the whole Location category", () => {
    const chips = describeFilters({ eligibleCountries: ["AR", "BR"], excludeWorldwide: true, remote: true });
    expect(chips.find((chip) => chip.label === "Open to: Argentina")?.remove()).toEqual({
      remote: true,
      eligibleCountries: ["BR"],
      excludeWorldwide: true,
    });
    expect(chips.find((chip) => chip.label === "No worldwide jobs")?.remove()).toEqual({
      remote: true,
      eligibleCountries: ["AR", "BR"],
    });
    expect(clearCategory({ eligibleCountries: ["AR"], excludeWorldwide: true, locations: ["Berlin"], remote: true }, "location")).toEqual({
      remote: true,
    });
  });

  it("labels the salary minimum with its currency and period, and removes all three together", () => {
    const [usd] = describeFilters({ salaryMin: 50000 });
    expect(usd.label).toBe("$50K+/yr");
    const chips = describeFilters({ salaryMin: 2000000, salaryCurrency: "ARS", salaryPeriod: "month", remote: true });
    expect(chips.map((chip) => chip.label.replace(/\u00a0/g, " "))).toEqual(["Remote", "ARS 2M+/month"]);
    expect(chips[1].remove()).toEqual({ remote: true });
    expect(countCategoryValues({ salaryMin: 2000000, salaryCurrency: "ARS", salaryPeriod: "month" }, "salary")).toBe(1);
    expect(clearCategory({ salaryMin: 1, salaryCurrency: "EUR", salaryPeriod: "month", remote: true }, "salary")).toEqual({
      remote: true,
    });
  });

  it("clears one category and keeps the others", () => {
    expect(clearCategory({ salaryMin: 50000, salaryRequired: true, remote: true }, "salary")).toEqual({ remote: true });
    expect(clearCategory({ seniorities: ["mid"], maxYearsExperience: 2, sources: ["fixture"] }, "experience")).toEqual({
      sources: ["fixture"],
    });
  });
});

describe("per view", () => {
  const filters: JobSearchFilters = { hideViewed: true, hideApplied: true, hideStale: true, remote: true };

  it("tags every chip with its filter key", () => {
    expect(describeFilters({ titleExcludes: ["Senior"], remote: true }).map((chip) => chip.field)).toEqual([
      "titleExcludes",
      "remote",
    ]);
  });

  it("leaves out Hide viewed and Hide applied outside All", () => {
    const labels = (view: "all" | "saved" | "applied" | "hidden") =>
      describeFiltersInView(filters, view).map((chip) => chip.label);
    expect(labels("all")).toEqual(["Hide possibly closed", "Hide viewed", "Hide applied", "Remote"]);
    for (const view of ["saved", "applied", "hidden"] as const) {
      expect(labels(view)).toEqual(["Hide possibly closed", "Remote"]);
    }
  });

  it("keeps the ignored flags when a chip of another view is removed", () => {
    const remote = describeFiltersInView(filters, "saved").find((chip) => chip.field === "remote");
    expect(remote?.remove()).toEqual({ hideStale: true, hideViewed: true, hideApplied: true });
  });

  it("clears everything on All, and keeps the All-only flags elsewhere", () => {
    expect(clearFiltersInView(filters, "all")).toEqual({});
    expect(clearFiltersInView(filters, "hidden")).toEqual({ hideViewed: true, hideApplied: true });
    expect(clearFiltersInView({ hideApplied: true, salaryMin: 1 }, "saved")).toEqual({ hideApplied: true });
    expect(clearFiltersInView({ remote: true }, "saved")).toEqual({});
  });
});

describe("labels", () => {
  it("formats the years of experience filter", () => {
    expect(formatMaxYears(0)).toBe("No experience required");
    expect(formatMaxYears(5)).toBe("Up to 5 yrs experience");
  });

  it("describes a posting's seniority and minimum years", () => {
    expect(describeExperience({ seniority: "senior", minYearsExperience: 5 })).toBe("Senior · 5+ years experience");
    expect(describeExperience({ seniority: "lead" })).toBe("Lead / Staff / Principal");
    expect(describeExperience({ minYearsExperience: 1 })).toBe("1+ year experience");
    expect(describeExperience({ seniority: null, minYearsExperience: null })).toBeNull();
    expect(describeExperience({})).toBeNull();
  });

  it("describes the experience of extracted requirements: their seniority, their years or else the listing's", () => {
    const required = (seniority: "junior" | "senior" | "executive", minYearsExperience: number) => ({ seniority, minYearsExperience });
    expect(describeRequiredExperience(required("senior", 4), { minYearsExperience: 2 })).toBe("Senior · 4+ years experience");
    // 0 means the requirements state no years: the listing's count.
    expect(describeRequiredExperience(required("junior", 0), { minYearsExperience: 2 })).toBe("Junior · 2+ years experience");
    expect(describeRequiredExperience(required("executive", 0), {})).toBe("Director / Executive");
    expect(describeRequiredExperience(null, { minYearsExperience: 2 })).toBeNull();
  });

  it("never says no experience is required next to a seniority above entry level", () => {
    expect(describeRequiredExperience({ seniority: "senior", minYearsExperience: 0 }, { minYearsExperience: 0 })).toBe("Senior");
    expect(describeRequiredExperience({ seniority: "junior", minYearsExperience: 0 }, { minYearsExperience: 0 })).toBe("Junior");
    expect(describeRequiredExperience({ seniority: "entry", minYearsExperience: 0 }, { minYearsExperience: 0 })).toBe(
      "Entry level · No experience required"
    );
  });

  it.each<[string, Parameters<typeof formatExperienceChip>[0], string | null]>([
    ["the minimum years first", { seniority: "senior", minYearsExperience: 5 }, "5+ yrs"],
    ["one year", { minYearsExperience: 1 }, "1+ yrs"],
    ["no experience for 0 years", { seniority: "entry", minYearsExperience: 0 }, "No experience"],
    ["the seniority without years", { seniority: "senior" }, "Senior"],
    ["entry level", { seniority: "entry", minYearsExperience: null }, "Entry level"],
    ["intern", { seniority: "intern" }, "Intern"],
    ["lead", { seniority: "lead" }, "Lead / Staff / Principal"],
    ["director", { seniority: "director" }, "Director / Executive"],
    ["nothing for mid level", { seniority: "mid" }, null],
    ["nothing for years that are not a whole number", { minYearsExperience: 2.5 }, null],
    ["nothing for negative years", { minYearsExperience: -1 }, null],
    ["nothing when neither is known", {}, null],
  ])("labels the experience chip: %s", (_label, job, label) => {
    expect(formatExperienceChip(job)).toBe(label);
  });

  it.each<[string | undefined, string | null]>([
    ["FULLTIME", "FULLTIME"],
    ["full-time", "FULLTIME"],
    ["Part Time", "PARTTIME"],
    ["CONTRACTOR", "CONTRACTOR"],
    ["contract", "CONTRACTOR"],
    ["INTERNSHIP", "INTERN"],
    ["TEMPORARY", null],
    ["", null],
    [undefined, null],
  ])("reads the provider employment type %p as %p", (value, type) => {
    expect(toEmploymentType(value)).toBe(type);
  });

  it.each<[string | undefined, string | null]>([
    ["FULLTIME", "Full-time"],
    ["part-time", "Part-time"],
    ["CONTRACTOR", "Contract"],
    ["INTERNSHIP", "Internship"],
    ["TEMPORARY", "Temporary"],
    ["temp", "Temporary"],
    ["VOLUNTEER", "Volunteer"],
    ["PER_DIEM", "Per diem"],
    ["OTHER", "Other"],
    ["Gig", null],
    [undefined, null],
  ])("labels the provider employment type %p as %p", (value, label) => {
    expect(formatEmploymentType(value)).toBe(label);
  });
});

describe("eligibility", () => {
  it("reads who can apply from the remote scope and the listed countries, sorted by name", () => {
    expect(getEligibility({ remoteScope: "worldwide", locationRestrictions: [] })).toEqual({ scope: "worldwide" });
    expect(getEligibility({ remoteScope: "restricted", locationRestrictions: ["CL", "AR", "BR", "XX"] })).toEqual({
      scope: "restricted",
      countries: ["Argentina", "Brazil", "Chile"],
    });
    expect(getEligibility({ remoteScope: "unknown" })).toEqual({ scope: "unknown" });
  });

  it("says not stated for a restricted posting without a valid country, and nothing for on-site or missing data", () => {
    expect(getEligibility({ remoteScope: "restricted", locationRestrictions: [] })).toEqual({ scope: "unknown" });
    expect(getEligibility({ remoteScope: null, locationRestrictions: ["AR"] })).toBeNull();
    expect(getEligibility({})).toBeNull();
  });

  it.each([
    [-3, "UTC-3"],
    [0, "UTC+0"],
    [5.5, "UTC+5:30"],
    [5.75, "UTC+5:45"],
    [-9.5, "UTC-9:30"],
    [14, "UTC+14"],
  ])("formats the offset %p as %s", (offset, label) => {
    expect(formatUtcOffset(offset)).toBe(label);
  });

  /** Every offset Himalayas lists for a posting open worldwide (saved real response). */
  const HIMALAYAS_ALL = [
    -11, -10, -9.5, -9, -8, -7, -6, -5, -4, -3.5, -3, -2, -1, 0, 1, 2, 3, 3.5, 4, 4.5, 5, 5.5, 5.75, 6, 6.5, 7, 8,
    8.75, 9, 9.5, 10, 10.5, 11, 12, 12.75, 13, 14,
  ];

  it.each<[string, number[], string]>([
    // Canonical's real list: UTC+14 is the clock time of UTC-10, so the arc is the Americas only.
    ["Canonical (UTC+14 on the far side)", [-10, -9, -8, -7, -6, -5, -4, -3.5, -3, -2, 14], "UTC-10 to UTC-2"],
    ["a range in order", [-2, -8, -5, -3.5], "UTC-8 to UTC-2"],
    ["half hours", [5.5, 3.5], "UTC+3:30 to UTC+5:30"],
    ["one offset", [-3, -3], "UTC-3"],
    ["one offset past UTC+12", [14], "UTC+14"],
    // UTC+13 and UTC-11 are the same clock time: the listed reading in order wins.
    ["the date line, readable in order", [12, 13, -11], "UTC+12 to UTC+13"],
    ["across the date line", [10, 11, 12, -11, -10, -9], "UTC+10 to UTC-9"],
    ["across the date line from the negative side", [-9, 11, -11], "UTC+11 to UTC-9"],
    ["22 hours", Array.from({ length: 23 }, (_, index) => index - 12), "UTC-12 to UTC+10"],
    ["23 hours", Array.from({ length: 24 }, (_, index) => index - 12), "Any time zone"],
    ["every offset Himalayas lists", HIMALAYAS_ALL, "Any time zone"],
  ])("summarizes %s", (_label, offsets, summary) => {
    expect(formatTimeZones(offsets)).toBe(summary);
  });

  it("reads no valid offset as no time zone", () => {
    expect(formatTimeZones([])).toBeNull();
    expect(formatTimeZones(undefined)).toBeNull();
    expect(formatTimeZones([Number.NaN, 30, -13])).toBeNull();
  });
});

describe("groupFilterChips", () => {
  /** The user's 12 filters: 8 values of title exclusions collapse into one chip. */
  const USER_FILTERS: JobSearchFilters = {
    hideStale: true,
    titleExcludes: ["Senior", "Lead", "SAP", ".NET", "Analista", "Principal", "Forward"],
    remote: true,
    eligibleCountries: ["AR"],
    salaryMin: 20_000_000,
    salaryCurrency: "ARS",
    salaryPeriod: "month",
    salaryRequired: true,
  };

  it("makes one chip per field, keeping one value's label as it is", () => {
    const groups = groupFilterChips(describeFilters(USER_FILTERS));
    expect(groups.map((group) => group.label.replace(/\u00a0/g, " "))).toEqual([
      "Hide possibly closed",
      "Title not: Senior, Lead +5",
      "Remote",
      "Open to: Argentina",
      "ARS 20M+/month",
      "Salary listed",
    ]);
    expect(groups.map((group) => group.chips.length)).toEqual([1, 7, 1, 1, 1, 1]);
    expect(describeFilters(USER_FILTERS)).toHaveLength(12);
  });

  it("names several values with the prefix, the first two and how many more", () => {
    const groups = groupFilterChips(
      describeFilters({
        titleExcludes: ["Senior", "Lead"],
        eligibleCountries: ["AR", "BR", "CL"],
        employmentTypes: ["FULLTIME", "CONTRACTOR"],
        seniorities: ["entry", "mid", "senior"],
        matchTiers: ["strong", "moderate"],
        companies: ["Acme", "Globex"],
      })
    );
    expect(groups.map((group) => [group.name, group.label])).toEqual([
      ["Match score", "Strong match, Moderate match"],
      ["Title not", "Title not: Senior, Lead"],
      ["Seniority", "Entry level, Mid level +1"],
      ["Job type", "Full-time, Contract"],
      ["Open to", "Open to: Argentina, Brazil +1"],
      ["Company", "Company: Acme, Globex"],
    ]);
    // Values without their prefix, aligned with the value chips.
    expect(groups[4].values).toEqual(["Argentina", "Brazil", "Chile"]);
    expect(groups[4].chips.map((chip) => chip.label)).toEqual([
      "Open to: Argentina",
      "Open to: Brazil",
      "Open to: Chile",
    ]);
  });

  it("removes every value of a field, or one value, from the filters it is given", () => {
    const filters: JobSearchFilters = {
      titleExcludes: ["Senior", "Lead", "SAP"],
      remote: true,
      salaryMin: 50000,
      salaryCurrency: "ARS",
      salaryPeriod: "month",
    };
    const [title, remote, salary] = groupFilterChips(describeFilters(filters));
    expect(removeFilterField(filters, title.field)).toEqual({
      remote: true,
      salaryMin: 50000,
      salaryCurrency: "ARS",
      salaryPeriod: "month",
    });
    // The salary chip drops its amount, currency and period together.
    expect(removeFilterField(filters, salary.field)).toEqual({ titleExcludes: ["Senior", "Lead", "SAP"], remote: true });
    expect(removeFilterChip(filters, salary.chips[0])).toEqual({ titleExcludes: ["Senior", "Lead", "SAP"], remote: true });
    expect(removeFilterChip(filters, remote.chips[0])).toEqual({
      titleExcludes: ["Senior", "Lead", "SAP"],
      salaryMin: 50000,
      salaryCurrency: "ARS",
      salaryPeriod: "month",
    });

    // Two removals made from the same chips both stick when each reads the latest filters.
    const once = removeFilterChip(filters, title.chips[0]);
    const twice = removeFilterChip(once, title.chips[2]);
    expect(twice.titleExcludes).toEqual(["Lead"]);
    expect(removeFilterChip(twice, title.chips[1])).not.toHaveProperty("titleExcludes");
  });

  it("groups the chips of a view (no chip for flags the view ignores)", () => {
    const groups = groupFilterChips(describeFiltersInView({ hideViewed: true, titleIncludes: ["React", "Vue"] }, "saved"));
    expect(groups.map((group) => group.label)).toEqual(["Title: React, Vue"]);
    expect(groupFilterChips([])).toEqual([]);
  });
});
