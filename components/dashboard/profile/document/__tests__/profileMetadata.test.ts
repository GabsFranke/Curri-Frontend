import {
  cleanDetails,
  cleanEvidence,
  cleanItemData,
  evidenceAfterDelete,
  evidenceAfterMove,
  readEvidence,
  setEvidenceFor,
  withMetadata,
} from "../profileMetadata";

describe("profileMetadata", () => {
  it("drops details rows with a blank key or value and trims the rest", () => {
    expect(
      cleanDetails([
        { key: " Work authorization ", value: " EU citizen " },
        { key: "Notice period", value: "   " },
        { key: "", value: "30 days" },
      ])
    ).toEqual([{ key: "Work authorization", value: "EU citizen" }]);
  });

  it("drops an empty metric, blank and repeated skills, and evidence that shows nothing", () => {
    expect(
      cleanEvidence(
        [
          { highlight: 0, skills: ["React", " ", "react", " Figma "], metric: "  " },
          { highlight: 1, skills: [], metric: "" },
          { highlight: 2, skills: ["Go"], metric: " 30% faster " },
        ],
        3
      )
    ).toEqual([
      { highlight: 0, skills: ["React", "Figma"] },
      { highlight: 2, skills: ["Go"], metric: "30% faster" },
    ]);
  });

  it("drops evidence that points past the last highlight", () => {
    expect(cleanEvidence([{ highlight: 3, skills: ["SQL"] }], 3)).toEqual([]);
  });

  it("renumbers evidence when a highlight is deleted", () => {
    const evidence = [
      { highlight: 0, skills: ["A"] },
      { highlight: 1, skills: ["B"] },
      { highlight: 2, skills: ["C"] },
    ];
    expect(evidenceAfterDelete(evidence, 1)).toEqual([
      { highlight: 0, skills: ["A"] },
      { highlight: 1, skills: ["C"] },
    ]);
  });

  it("keeps evidence with its highlight when a highlight moves", () => {
    const evidence = [
      { highlight: 0, skills: ["A"] },
      { highlight: 1, skills: ["B"] },
      { highlight: 2, skills: ["C"] },
    ];
    // Highlight 2 moves to the top: A and B shift down one.
    expect(evidenceAfterMove(evidence, 2, 0)).toEqual([
      { highlight: 0, skills: ["C"] },
      { highlight: 1, skills: ["A"] },
      { highlight: 2, skills: ["B"] },
    ]);
    // Highlight 0 moves down one: it swaps with B.
    expect(evidenceAfterMove(evidence, 0, 1)).toEqual([
      { highlight: 0, skills: ["B"] },
      { highlight: 1, skills: ["A"] },
      { highlight: 2, skills: ["C"] },
    ]);
  });

  it("replaces one highlight's evidence and removes it when it becomes empty", () => {
    const evidence = [{ highlight: 1, skills: ["B"] }];
    expect(setEvidenceFor(evidence, 0, { skills: ["A"], metric: "2x" })).toEqual([
      { highlight: 0, skills: ["A"], metric: "2x" },
      { highlight: 1, skills: ["B"] },
    ]);
    expect(setEvidenceFor(evidence, 1, { skills: [] })).toEqual([]);
  });

  it("reads only well-formed evidence entries", () => {
    expect(
      readEvidence({ evidence: [{ highlight: 0, skills: ["A", 3], metric: 5 }, { skills: ["B"] }, "x"] })
    ).toEqual([{ highlight: 0, skills: ["A"] }]);
  });

  it("cleans evidence and details on save and keeps every other metadata key", () => {
    const data = {
      highlights: ["Built the app"],
      metadata: {
        team_size: 4,
        evidence: [
          { highlight: 0, skills: ["React"], metric: " " },
          { highlight: 1, skills: ["Gone"] },
        ],
        details: [
          { key: "Languages", value: "English" },
          { key: "Notice period", value: "" },
        ],
      },
    };
    expect(cleanItemData(data)).toEqual({
      highlights: ["Built the app"],
      metadata: {
        team_size: 4,
        evidence: [{ highlight: 0, skills: ["React"] }],
        details: [{ key: "Languages", value: "English" }],
      },
    });
  });

  it("does not add metadata to data that has none when there is nothing to keep", () => {
    const data = { highlights: ["A"] };
    expect(withMetadata(data, { evidence: [] })).toBe(data);
    expect(withMetadata(data, { evidence: [{ highlight: 0, skills: ["X"] }] })).toEqual({
      highlights: ["A"],
      metadata: { evidence: [{ highlight: 0, skills: ["X"] }] },
    });
  });
});
