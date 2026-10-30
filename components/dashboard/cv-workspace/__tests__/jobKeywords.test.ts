import { keywordCoverage, postingKeywords, splitByKeywords } from "../jobKeywords";

describe("postingKeywords", () => {
  it("joins must-have then nice-to-have skills, each once whatever its case", () => {
    expect(
      postingKeywords({ mustHaveSkills: ["React", " TypeScript ", "react"], niceToHaveSkills: ["typescript", "GraphQL", ""] })
    ).toEqual(["React", "TypeScript", "GraphQL"]);
  });

  it("is empty without requirements", () => {
    expect(postingKeywords(null)).toEqual([]);
    expect(postingKeywords(undefined)).toEqual([]);
  });
});

describe("keywordCoverage", () => {
  const cv = {
    id: "react-id",
    summary: "Frontend developer building REACT apps with Node.js and C++.",
    experience: [{ id: "exp-1", highlights: ["Moved the app to TypeScript", "Used PostgreSQL daily"] }],
    skills: ["Docker"],
  };

  it("counts keywords found whole and case-insensitively in any text of the CV", () => {
    expect(keywordCoverage(["React", "TypeScript", "Docker", "Kubernetes"], cv)).toEqual({
      matched: ["React", "TypeScript", "Docker"],
      total: 4,
    });
  });

  it("does not match inside a longer word, and reads keywords with symbols literally", () => {
    expect(keywordCoverage(["Java", "SQL", "Node.js", "C++", "Rea"], cv)).toEqual({ matched: ["Node.js", "C++"], total: 5 });
  });

  it("does not read ids as text", () => {
    expect(keywordCoverage(["exp-1"], cv)).toEqual({ matched: [], total: 1 });
  });

  it("counts a keyword once however it repeats in the list, and handles a CV without text", () => {
    expect(keywordCoverage(["React", "react", " "], cv)).toEqual({ matched: ["React"], total: 1 });
    expect(keywordCoverage(["React"], null)).toEqual({ matched: [], total: 1 });
    expect(keywordCoverage([], cv)).toEqual({ matched: [], total: 0 });
  });
});

describe("splitByKeywords", () => {
  it("picks out whole-word keywords and keeps the rest", () => {
    expect(splitByKeywords("3+ years of React and Reactive design", ["React"])).toEqual([
      { text: "3+ years of ", hit: false },
      { text: "React", hit: true },
      { text: " and Reactive design", hit: false },
    ]);
  });

  it("prefers the longest keyword and returns the text whole without keywords", () => {
    expect(splitByKeywords("Node.js or Node", ["Node", "Node.js"]).filter((part) => part.hit).map((part) => part.text)).toEqual([
      "Node.js",
      "Node",
    ]);
    expect(splitByKeywords("Plain", [])).toEqual([{ text: "Plain", hit: false }]);
  });
});
