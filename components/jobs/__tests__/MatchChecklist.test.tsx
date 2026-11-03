import React from "react";
import { render, screen, within } from "@testing-library/react";
import MatchChecklist from "../MatchChecklist";
import type { JobMatchScore } from "@/types/jobs.types";

const match: JobMatchScore = {
  jobId: "ext-1",
  source: "fixture",
  jobTitle: "Frontend Engineer",
  company: "Acme",
  overall: 76,
  tier: "moderate",
  requirements: [
    { text: "React", kind: "must", met: true, evidence: "Built the checkout in React at Acme" },
    { text: "TypeScript", kind: "must", met: true, evidence: null },
    { text: "GraphQL", kind: "must", met: false, evidence: null },
    { text: "Storybook", kind: "nice", met: false, evidence: "Mentions component docs, not Storybook" },
    { text: "Playwright", kind: "nice", met: true, evidence: "Wrote end-to-end tests" },
  ],
  experience: {
    verdict: "below",
    note: "Has 3 years of React against the 5 asked.",
    candidateYears: 3,
    candidateLevel: "mid",
    requiredYears: 5,
    requiredLevel: "senior",
  },
  role: { verdict: "match", note: "Frontend work is what the profile shows most.", category: "frontend" },
  summary: "A solid frontend fit, a little short on years.",
  scoredAt: "2026-10-14T00:00:00.000Z",
};

const group = (name: string) => screen.getByRole("list", { name });

describe("MatchChecklist", () => {
  it("lists the requirements in two groups, each met or missing with the judge's evidence", () => {
    render(<MatchChecklist match={match} />);

    expect(screen.getAllByRole("heading", { level: 4 }).map((heading) => heading.textContent)).toEqual([
      "Must-have",
      "Nice-to-have",
      "Experience",
      "Role",
    ]);
    expect(within(group("Must-have")).getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "Met: ReactBuilt the checkout in React at Acme",
      "Met: TypeScript",
      "Missing: GraphQLNot found in your profile",
    ]);
    expect(within(group("Nice-to-have")).getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      // A missing requirement keeps the judge's own evidence.
      "Missing: StorybookMentions component docs, not Storybook",
      "Met: PlaywrightWrote end-to-end tests",
    ]);
    // No "matched by", no "Core", no other-requirements group, no parts table.
    expect(screen.queryByText(/Matched by/)).not.toBeInTheDocument();
    expect(screen.queryByText("Core")).not.toBeInTheDocument();
    expect(screen.queryByText(/Other must-have requirements/)).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText("How the score adds up")).not.toBeInTheDocument();
  });

  it("marks met and missing rows with an icon and words, not colour alone, in lists that keep their role", () => {
    render(<MatchChecklist match={match} />);
    const [react, , graphql] = within(group("Must-have")).getAllByRole("listitem");

    expect(group("Must-have")).toHaveAttribute("role", "list");
    expect(react).toHaveAttribute("data-met", "true");
    expect(react.querySelector("[data-testid='CheckCircleIcon']")).toHaveAttribute("aria-hidden", "true");
    expect(within(react).getByText("Met:", { exact: false })).toBeInTheDocument();
    expect(graphql).toHaveAttribute("data-met", "false");
    expect(graphql.querySelector("[data-testid='RemoveCircleOutlinedIcon']")).toHaveAttribute("aria-hidden", "true");
  });

  it("gives the experience verdict in words with the judge's note, then what the posting and the profile say", () => {
    render(<MatchChecklist match={match} />);
    expect(screen.getByText("Below the experience asked. Has 3 years of React against the 5 asked.")).toBeInTheDocument();
    expect(screen.getByText("You: 3 years, mid. Asks: 5+ years, senior.")).toBeInTheDocument();
  });

  it.each<[NonNullable<JobMatchScore["experience"]>["verdict"], string]>([
    ["meets", "Meets the experience asked."],
    ["close", "Close to the experience asked."],
    ["above", "Above the level asked."],
    ["not_stated", "The posting asks for no particular experience."],
  ])("says the %s verdict in words", (verdict, text) => {
    render(
      <MatchChecklist
        match={{
          ...match,
          experience: { verdict, note: "", candidateYears: null, candidateLevel: null, requiredYears: null, requiredLevel: null },
        }}
      />
    );
    expect(screen.getByText(text)).toBeInTheDocument();
    // Nothing known about the years or the levels: no "You: ... Asks: ..." line.
    expect(screen.queryByText(/^You:|^Asks:/)).not.toBeInTheDocument();
  });

  it("names the role's category with the verdict and the judge's note", () => {
    const { rerender } = render(<MatchChecklist match={match} />);
    expect(
      screen.getByText("Frontend: your main kind of work. Frontend work is what the profile shows most.")
    ).toBeInTheDocument();

    rerender(<MatchChecklist match={{ ...match, role: { verdict: "different", note: "", category: "ml_ai" } }} />);
    expect(screen.getByText("Machine learning and AI: outside your main kind of work.")).toBeInTheDocument();

    rerender(<MatchChecklist match={{ ...match, role: { verdict: "adjacent", note: "Backend leaning.", category: null } }} />);
    expect(screen.getByText("Close to your main kind of work. Backend leaning.")).toBeInTheDocument();
  });

  it("shows nothing of an older score (no requirements, experience or role)", () => {
    const { container } = render(
      <MatchChecklist match={{ ...match, requirements: [], experience: null, role: null }} />
    );
    expect(container.textContent).toBe("");
  });

  it("shows what it can when the requirements are missing (an out-of-step backend), and never fails", () => {
    const partial = { ...match, requirements: undefined } as unknown as JobMatchScore;
    render(<MatchChecklist match={partial} />);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Experience" })).toBeInTheDocument();
  });
});
