import {
  cleanDetails,
  cleanEvidence,
  cleanItemData,
  evidenceAfterDelete,
  evidenceAfterMove,
  factLabel,
  foldDetails,
  hasUnreadableMetadata,
  readDetails,
  readEvidence,
  readMetadata,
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

  it("merges repeated evidence of one highlight: every skill once, and the first metric", () => {
    expect(
      cleanEvidence(
        [
          { highlight: 0, skills: ["Go"] },
          { highlight: 0, skills: ["go", "Kafka"], metric: "2x" },
          { highlight: 0, skills: [], metric: "3x" },
        ],
        1
      )
    ).toEqual([{ highlight: 0, skills: ["Go", "Kafka"], metric: "2x" }]);
    expect(readEvidence({ evidence: [{ highlight: 1, skills: ["A"] }, { highlight: 1, skills: ["B"] }] })).toEqual([
      { highlight: 1, skills: ["A", "B"] },
    ]);
  });

  it("reads the legacy list form [{ key, value }] as an object, as the backend does", () => {
    const data = { metadata: [{ key: "team_size", value: 4 }, { key: "technologies", value: ["Go"] }] };
    expect(readMetadata(data)).toEqual({ team_size: 4, technologies: ["Go"] });
    expect(hasUnreadableMetadata(data)).toBe(false);
    expect(withMetadata(data, { ...readMetadata(data), evidence: [{ highlight: 0, skills: ["Go"] }] })).toEqual({
      metadata: { team_size: 4, technologies: ["Go"], evidence: [{ highlight: 0, skills: ["Go"] }] },
    });
  });

  it("reads legacy { \"0\": { key, value } } entries as flat keys, as the backend does", () => {
    expect(readMetadata({ metadata: { "0": { key: "gpa", value: "3.9" }, team_size: 2 } })).toEqual({ gpa: "3.9", team_size: 2 });
  });

  it("never writes over metadata of another shape", () => {
    for (const metadata of ["free text", 42, [{ value: "no key" }]]) {
      const data = { highlights: ["A"], metadata };
      expect(hasUnreadableMetadata(data)).toBe(true);
      expect(readMetadata(data)).toEqual({});
      expect(withMetadata(data, { evidence: [{ highlight: 0, skills: ["X"] }] })).toBe(data);
      expect(cleanItemData(data, "ABOUT_ME")).toBe(data);
    }
  });

  it("leaves evidence and details of another shape alone, and folds details only for About Me", () => {
    const odd = { highlights: [], metadata: { evidence: { 0: "x" }, details: "Visa: EU" } };
    expect(cleanItemData(odd, "ABOUT_ME")).toEqual(odd);
    const listOfText = { metadata: { details: ["Visa: EU"] } };
    expect(cleanItemData(listOfText, "ABOUT_ME")).toEqual(listOfText);
    const details = { metadata: { details: [{ key: "Visa", value: "" }] } };
    expect(cleanItemData(details, "EXPERIENCE")).toEqual(details);
    expect(cleanItemData(details, "ABOUT_ME")).toEqual({ metadata: {} });
  });

  it("reads a detail's number as its text instead of dropping it", () => {
    expect(readDetails({ details: [{ key: "Notice period (days)", value: 30 }] })).toEqual([{ key: "Notice period (days)", value: "30" }]);
  });

  it("cleans evidence on save, writes About Me's details as plain keys and keeps every other metadata key", () => {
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
    expect(cleanItemData(data, "ABOUT_ME")).toEqual({
      highlights: ["Built the app"],
      metadata: {
        team_size: 4,
        evidence: [{ highlight: 0, skills: ["React"] }],
        Languages: "English",
      },
    });
  });

  it("writes each details row as a plain key; a key that already has its label wins", () => {
    expect(
      foldDetails({
        languages: ["English"],
        notice: 30,
        level: { cefr: "C1" },
        visa: "",
        details: [
          { key: "Work authorization", value: "EU citizen" },
          { key: "Languages", value: "Spanish" },
          { key: "Notice", value: "60 days" },
          { key: "Level", value: "Senior" },
          { key: "Visa", value: "H-1B" },
          { key: "Open to relocation", value: "Yes" },
          { key: "open to relocation", value: "Within the EU" },
          { key: "Salary", value: " " },
        ],
      })
    ).toEqual({
      languages: ["English"],
      notice: 30,
      level: { cefr: "C1" },
      visa: "H-1B",
      "Work authorization": "EU citizen",
      "Open to relocation": ["Yes", "Within the EU"],
    });
    const plain = { team_size: 3 };
    expect(foldDetails(plain)).toBe(plain);
  });

  it("drops details rows labelled like a reserved key", () => {
    const evidence = [{ highlight: 0, skills: ["Go"] }];
    expect(
      foldDetails({
        evidence,
        details: [
          { key: "Evidence", value: "A talk" },
          { key: "details", value: "More" },
          { key: "Notice period", value: "30 days" },
        ],
      })
    ).toEqual({ evidence, "Notice period": "30 days" });
  });

  it("writes a fact's key in plain words for its label", () => {
    expect(factLabel("experience_areas")).toBe("Experience areas");
    expect(factLabel("user_scale")).toBe("User scale");
    expect(factLabel("teamSize")).toBe("Team size");
    expect(factLabel("AWS_regions")).toBe("AWS regions");
    expect(factLabel("GPA")).toBe("GPA");
    expect(factLabel("Notice period")).toBe("Notice period");
    expect(factLabel("open to relocation")).toBe("Open to relocation");
    expect(factLabel("Work_Authorization")).toBe("Work authorization");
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
