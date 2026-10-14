import React from "react";
import { render, screen, within } from "@testing-library/react";
import MatchChecklist, { SKILLS_ONLY_NOTE } from "../MatchChecklist";
import type { JobMatchScore } from "@/types/jobs.types";

const match: JobMatchScore = {
  jobId: "ext-1",
  source: "fixture",
  jobTitle: "Frontend Engineer",
  company: "Acme",
  overall: 76,
  tier: "moderate",
  parts: [
    { key: "mustHave", label: "Must-have requirements", weight: 0.556, score: 75, points: 41.7 },
    { key: "niceToHave", label: "Nice-to-have skills", weight: 0.167, score: 50, points: 8.3 },
    { key: "experience", label: "Experience", weight: 0.167, score: 100, points: 16.7 },
    { key: "roleFit", label: "Role fit", weight: 0.111, score: 85, points: 9.4 },
  ],
  notStated: [],
  requirements: [
    { text: "TypeScript", kind: "must", core: false, met: true, via: "name", evidence: "Listed in your Skills section" },
    { text: "React", kind: "must", core: true, met: true, via: "name", evidence: "Built the checkout in React at Acme" },
    { text: "GraphQL", kind: "must", core: false, met: false, via: null, evidence: null },
    { text: "Experience in people management", kind: "other", core: false, met: true, via: "meaning", evidence: "Led a team of four" },
    { text: "Storybook", kind: "nice", core: false, met: false, via: null, evidence: null },
    { text: "Playwright", kind: "nice", core: false, met: true, via: "meaning", evidence: "Wrote end-to-end tests" },
  ],
  experience: { candidateYears: 6, candidateLevel: "senior", requiredYears: 5, requiredLevel: "senior" },
  role: { category: "frontend", strength: 85.4, levelFit: 1 },
  summary: "You meet 2 of 3 must-have requirements (missing GraphQL); experience fits.",
  basedOnSkillsOnly: false,
  scoredAt: "2026-10-13T00:00:00.000Z",
};

const group = (name: string) => screen.getByRole("list", { name });

describe("MatchChecklist", () => {
  it("lists the requirements in groups, the core ones first in Must-have", () => {
    render(<MatchChecklist match={match} />);

    expect(screen.getAllByRole("heading", { level: 4 }).map((heading) => heading.textContent)).toEqual([
      "Must-have",
      "Nice-to-have",
      "Other must-have requirements",
      "Experience and role",
      "How the score adds up",
    ]);
    const mustHave = within(group("Must-have")).getAllByRole("listitem");
    expect(mustHave.map((row) => row.textContent)).toEqual([
      "Met: ReactCoreMatched by nameBuilt the checkout in React at Acme",
      "Met: TypeScriptMatched by nameListed in your Skills section",
      "Missing: GraphQLNot found in your profile",
    ]);
    expect(within(group("Nice-to-have")).getAllByRole("listitem")).toHaveLength(2);
    expect(within(group("Other must-have requirements")).getByRole("listitem")).toHaveTextContent(
      "Met: Experience in people managementMatched by meaningLed a team of four"
    );
  });

  it("marks met and missing rows with an icon and words, not colour alone", () => {
    render(<MatchChecklist match={match} />);
    const [react, , graphql] = within(group("Must-have")).getAllByRole("listitem");

    expect(react).toHaveAttribute("data-met", "true");
    expect(react.querySelector("[data-testid='CheckCircleIcon']")).toHaveAttribute("aria-hidden", "true");
    expect(within(react).getByText("Met:", { exact: false })).toBeInTheDocument();
    expect(graphql).toHaveAttribute("data-met", "false");
    expect(graphql.querySelector("[data-testid='RemoveCircleOutlineIcon']")).toHaveAttribute("aria-hidden", "true");
    expect(within(graphql).getByText("Not found in your profile")).toBeInTheDocument();
    // A missing requirement has no evidence and no "matched by".
    expect(within(graphql).queryByText(/Matched by/)).not.toBeInTheDocument();
  });

  it("says the experience and the role, and leaves out what the score does not state", () => {
    const { rerender } = render(<MatchChecklist match={match} />);
    expect(screen.getByText("You: 6 years, senior. Asks: 5+ years, senior.")).toBeInTheDocument();
    expect(screen.getByText("Role type: Frontend. Your fit: 85/100.")).toBeInTheDocument();

    rerender(
      <MatchChecklist
        match={{
          ...match,
          experience: { candidateYears: 2, candidateLevel: null, requiredYears: null, requiredLevel: null },
          role: null,
        }}
      />
    );
    expect(screen.getByRole("heading", { name: "Experience" })).toBeInTheDocument();
    expect(screen.getByText("You: 2 years.")).toBeInTheDocument();
    expect(screen.queryByText(/Role type/)).not.toBeInTheDocument();
  });

  it("adds the parts up in a table: whole percentages that make 100, and whole points that make the score", () => {
    render(<MatchChecklist match={match} />);
    const table = screen.getByRole("table", { name: "How the score adds up" });
    const rows = within(table)
      .getAllByRole("row")
      .map((row) => Array.from(row.querySelectorAll("th, td"), (cell) => cell.textContent));

    expect(rows).toEqual([
      ["Part", "Score", "Weight", "Points"],
      // 0.556 + 0.167 + 0.167 + 0.111: largest remainders, so the column makes 100 (not 56 + 17 + 17 + 11).
      // 41.7 + 8.3 + 16.7 + 9.4 make 76.1; as whole points by largest remainders they make the score, 76.
      ["Must-have requirements", "75", "55%", "42"],
      ["Nice-to-have skills", "50", "17%", "8"],
      ["Experience", "100", "17%", "17"],
      ["Role fit", "85", "11%", "9"],
      // The score on the badge.
      ["Total", "76"],
    ]);
    // Row labels are headers of their row, so each figure is read with its part.
    expect(within(table).getByRole("rowheader", { name: "Must-have requirements" })).toBeInTheDocument();
    expect(within(table).getByRole("columnheader", { name: "Weight" })).toBeInTheDocument();
  });

  it("names the parts the posting does not state", () => {
    render(
      <MatchChecklist
        match={{ ...match, parts: match.parts.slice(0, 1), notStated: ["niceToHave", "experience", "roleFit"] }}
      />
    );
    expect(
      screen.getByText("Not stated in this posting: nice-to-have skills, years of experience, role type.")
    ).toBeInTheDocument();
  });

  it("notes a score made from the Skills section alone", () => {
    const { rerender } = render(<MatchChecklist match={match} />);
    expect(screen.queryByText(SKILLS_ONLY_NOTE)).not.toBeInTheDocument();

    rerender(<MatchChecklist match={{ ...match, basedOnSkillsOnly: true }} />);
    expect(screen.getByText("Scored from your Skills section only; your full profile is being read.")).toBeInTheDocument();
  });

  it("keeps list semantics on its unstyled lists", () => {
    render(<MatchChecklist match={match} />);
    for (const name of ["Must-have", "Nice-to-have", "Other must-have requirements"]) {
      expect(group(name)).toHaveAttribute("role", "list");
    }
  });

  it("shows what it can when a list is missing (an out-of-step backend), and never fails", () => {
    const partial = { ...match, requirements: undefined, parts: undefined, notStated: undefined } as unknown as JobMatchScore;
    render(<MatchChecklist match={partial} />);
    expect(screen.getByText("You: 6 years, senior. Asks: 5+ years, senior.")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows nothing of a score in the old format (no requirements, no parts)", () => {
    const { container } = render(
      <MatchChecklist
        match={{ ...match, parts: [], notStated: [], requirements: [], experience: null, role: null }}
      />
    );
    expect(container.textContent).toBe("");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
