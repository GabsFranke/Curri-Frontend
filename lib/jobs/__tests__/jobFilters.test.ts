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
  describeFilters,
  describeFiltersInView,
  filtersEqual,
  formatMaxYears,
  getFilterCategory,
  normalizeFilters,
  normalizeTerms,
  searchFilterCategories,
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
  locations: ["Berlin, Germany"],
  salaryMin: 100000,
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
      ["location", "Location: Berlin, Germany"],
      ["salary", "$100K+"],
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
    expect(countActiveValues(EVERY_FILTER)).toBe(22);
    expect(countActiveValues({})).toBe(0);
    expect(countActiveValues({ sources: ["fixture"] })).toBe(0);
    expect(countCategoryValues(EVERY_FILTER, "exclude")).toBe(3);
    expect(countCategoryValues(EVERY_FILTER, "experience")).toBe(3);
    expect(countCategoryValues({ remote: true }, "salary")).toBe(0);
  });

  it("lists the active categories in nav order", () => {
    expect(activeCategories({ salaryMin: 50000, remote: true, datePosted: "day" })).toEqual([
      "datePosted",
      "workplace",
      "salary",
    ]);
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
});
