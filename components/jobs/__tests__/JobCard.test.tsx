import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { createTheme, decomposeColor, getContrastRatio, type Theme } from "@mui/material/styles";
import JobCard from "../JobCard";
import { matchedTextColor } from "../JobSkillChips";
import JobStateChips from "../JobStateChips";
import type { JobListing, JobMatchScore, JobRequirements, JobState } from "@/types/jobs.types";
import { SHORT_DESCRIPTION_NOT_SCORED_NOTE } from "@/lib/jobs/jobUtils";

const NOW = new Date("2026-10-07T12:00:00.000Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

const job: JobListing = {
  id: "abc==/1",
  source: "jsearch",
  title: "Senior Frontend Engineer",
  company: "Acme Corp",
  description: "Build <script>alert('x')</script> things.\nSecond line.",
  url: "https://example.com/apply",
  location: "Berlin, DE",
  isRemote: true,
  salaryMin: 120000,
  salaryMax: 150000,
  salaryCurrency: "USD",
  postedDate: daysAgo(3),
  sourceTags: ["jsearch"],
};

const missing = ["GraphQL", "Kubernetes", "Rust", "Go", "Terraform", "Kafka", "Redis"];
const matched = ["React", "TypeScript", "Node.js", "CSS", "Jest"];

const match: JobMatchScore = {
  jobId: job.id,
  source: job.source,
  jobTitle: job.title,
  company: job.company,
  overall: 85,
  tier: "strong",
  mustHaveSkills: 42,
  niceToHaveSkills: 80,
  experience: 90,
  domain: 70,
  roleFit: 100,
  breakdown: [
    { key: "mustHaveSkills", label: "Must-have skills", weight: 0.5, maxPoints: 50, score: 85, points: 42.5 },
    { key: "niceToHaveSkills", label: "Nice-to-have skills", weight: 0.15, maxPoints: 15, score: 80, points: 12 },
    { key: "experience", label: "Experience", weight: 0.15, maxPoints: 15, score: 90, points: 13.5 },
    { key: "domain", label: "Domain", weight: 0.1, maxPoints: 10, score: 70, points: 7 },
    { key: "roleFit", label: "Role fit", weight: 0.1, maxPoints: 10, score: 100, points: 10 },
  ],
  matchedMustHaveSkills: matched,
  missingMustHaveSkills: missing,
  matchedNiceToHaveSkills: [],
  missingNiceToHaveSkills: [],
  fitInsight: "Strong frontend overlap, but the role expects platform experience.",
  scoredAt: NOW.toISOString(),
};

/** The plain line under the title: company · location · Viewed. */
const meta = () => screen.getByText("Acme Corp", { exact: false, selector: "p" });

/**
 * Selectors of the style rules that set `opacity: 1` on the element's
 * emotion classes. jsdom matches `:focus-visible` on any focus, so the
 * undimming rule is read instead of the computed opacity after a focus.
 */
const undimSelectors = (element: HTMLElement) => {
  const classes = Array.from(element.classList).filter((name) => name.startsWith("css-"));
  return Array.from(document.styleSheets)
    .flatMap((sheet) => Array.from(sheet.cssRules))
    .filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
    .filter((rule) => classes.some((name) => rule.selectorText.includes(`.${name}`)) && rule.style.opacity === "1")
    .map((rule) => rule.selectorText);
};

/** Labels of the card's chips, in order. */
const chipLabels = (container: HTMLElement) =>
  Array.from(container.querySelectorAll(".MuiChip-label"), (label) => label.textContent);

/** `later` comes after `earlier` in the document. */
const follows = (later: Element, earlier: Element) =>
  Boolean(earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING);

/** The style rules of `element`'s emotion classes whose selector contains `part`. */
const rulesOf = (element: Element, part: string) => {
  const classes = Array.from(element.classList).filter((name) => name.startsWith("css-"));
  return Array.from(document.styleSheets)
    .flatMap((sheet) => Array.from(sheet.cssRules))
    .filter((rule): rule is CSSStyleRule => rule instanceof CSSStyleRule)
    .filter((rule) => classes.some((name) => rule.selectorText.includes(`.${name}`)) && rule.selectorText.includes(part));
};

/** The computed position and z-index of an element, as the overlay sees them. */
const stacking = (element: Element) => {
  const style = getComputedStyle(element);
  return { position: style.position, zIndex: style.zIndex };
};

describe("JobCard", () => {
  it("renders the listing without match details in public mode", () => {
    render(<JobCard job={job} now={NOW} />);

    const card = screen.getByRole("article", { name: job.title });
    expect(within(card).getByRole("heading", { name: job.title })).toBeInTheDocument();
    // One plain meta line: company and the location as the provider gives it.
    expect(meta()).toHaveTextContent(/^Acme Corp · Berlin, DE$/);
    expect(screen.getByText("$120K - $150K/yr")).toBeInTheDocument();

    expect(screen.queryByText(/% (Strong|Moderate|Weak) match/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /score breakdown/i })).not.toBeInTheDocument();
    expect(screen.queryByText("New")).not.toBeInTheDocument();
    expect(meta()).not.toHaveTextContent("Viewed");
  });

  it("shows the age as a chip with the posted date as its title, then Remote and the salary", () => {
    const { container } = render(<JobCard job={job} now={NOW} />);
    const age = screen.getByText("3d ago");
    expect(age.tagName).toBe("TIME");
    expect(age).toHaveAttribute("datetime", job.postedDate);
    const ageChip = age.closest(".MuiChip-root");
    // A tooltip gives the date, to the mouse and the keyboard (it is the chip's description).
    expect(ageChip).toHaveAccessibleDescription("Oct 4, 2026");
    expect(ageChip).toHaveAttribute("tabindex", "0");
    expect(ageChip).toHaveClass("MuiChip-colorSuccess", "MuiChip-outlined", "MuiChip-sizeSmall");
    expect(chipLabels(container)).toEqual(["3d ago", "Remote", "$120K - $150K/yr"]);
  });

  it.each<[string, Partial<JobListing>, string]>([
    ["keeps a remote job's location as given, without (Remote)", { location: "Berlin, DE", isRemote: true }, "Acme Corp · Berlin, DE"],
    ["keeps a location that already says remote", { location: "Remote, worldwide", isRemote: true }, "Acme Corp · Remote, worldwide"],
    ["leaves an on-site location as it is", { location: "Berlin, DE", isRemote: false }, "Acme Corp · Berlin, DE"],
  ])("%s", (_label, overrides, text) => {
    render(<JobCard job={{ ...job, ...overrides }} now={NOW} />);
    expect(meta().textContent).toBe(text);
  });

  it("shows the salary as a chip with the money icon", () => {
    render(<JobCard job={job} now={NOW} />);
    const salary = screen.getByText("$120K - $150K/yr").closest(".MuiChip-root") as HTMLElement;
    expect(salary).toHaveClass("MuiChip-outlined", "MuiChip-sizeSmall");
    expect(salary.querySelector("[data-testid='PaymentsOutlinedIcon']")).not.toBeNull();
    // A yearly USD salary needs no estimate: no tooltip, not focusable.
    expect(salary).not.toHaveAttribute("tabindex");
  });

  it("never shows a provider name, not even for merged listings", () => {
    const { container } = render(
      <JobCard job={{ ...job, source: "jsearch", sourceTags: ["jsearch", "fixture", "remote-ok"] }} match={match} now={NOW} />
    );

    expect(container).not.toHaveTextContent(/jsearch|fixture|remote ?ok|via /i);
    expect(container.querySelector("[title*='Source']")).toBeNull();
  });

  it("renders job text as plain text, never as markup", () => {
    const { container } = render(<JobCard job={job} now={NOW} />);

    expect(container.querySelector("script")).toBeNull();
    const description = screen.getByText(/Build <script>alert\('x'\)<\/script> things\./);
    expect(description).toHaveStyle({ whiteSpace: "pre-line" });
  });

  it("renders the match area in dashboard mode", () => {
    render(<JobCard job={job} match={match} now={NOW} />);

    expect(screen.getByText("85% Strong match")).toBeInTheDocument();
    expect(screen.getByText("5/12 must-have skills")).toBeInTheDocument();
    expect(screen.getByText(match.fitInsight)).toBeInTheDocument();

    const missingList = screen.getByRole("list", { name: "Missing must-have skills" });
    const chips = within(missingList).getAllByRole("listitem");
    expect(chips).toHaveLength(6);
    expect(within(missingList).getByText("GraphQL")).toBeInTheDocument();
    expect(within(missingList).getByText("Terraform")).toBeInTheDocument();
    expect(within(missingList).queryByText("Kafka")).not.toBeInTheDocument();
    expect(within(missingList).getByText("+2 more")).toBeInTheDocument();
  });

  it("leaves the score breakdown to the drawer", () => {
    render(<JobCard job={job} match={match} now={NOW} />);
    expect(screen.queryByRole("button", { name: /score breakdown/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Match score breakdown" })).not.toBeInTheDocument();
  });

  it("collapses the blank lines between paragraphs, so none spends one of the four lines", () => {
    render(<JobCard job={{ ...job, description: "A\n\n\nB" }} now={NOW} />);
    expect(screen.getByText((_content, element) => element?.tagName === "P" && element.textContent === "A\nB")).toBeInTheDocument();
  });

  it("leaves out a description that is only blank lines, with no empty paragraph", () => {
    const { container } = render(<JobCard job={{ ...job, description: " \n\u200B\n\t" }} now={NOW} />);
    const empty = Array.from(container.querySelectorAll("p")).filter((paragraph) => paragraph.textContent === "");
    expect(empty).toHaveLength(0);
    expect(container.querySelectorAll("p")).toHaveLength(1);
  });

  it("shows the first four lines of the description", () => {
    render(<JobCard job={job} now={NOW} />);
    const description = screen.getByText(/Second line/);
    expect(rulesOf(description, "").some((rule) => /-webkit-line-clamp: 4\b/.test(rule.cssText))).toBe(true);
  });

  it("notes a description that is only an excerpt, in the caller's words on the dashboard", () => {
    const short = { ...job, descriptionComplete: false };
    const { rerender } = render(<JobCard job={short} />);
    // The public board's note.
    expect(screen.getByText("Short description: open the posting for full details")).toBeInTheDocument();

    rerender(<JobCard job={short} shortDescriptionNote={SHORT_DESCRIPTION_NOT_SCORED_NOTE} />);
    expect(screen.getByText("Short description, so this job is not scored")).toBeInTheDocument();
    expect(screen.queryByText(/open the posting for full details/)).not.toBeInTheDocument();

    rerender(<JobCard job={job} match={match} shortDescriptionNote={SHORT_DESCRIPTION_NOT_SCORED_NOTE} />);
    expect(screen.queryByText(/short description/i)).not.toBeInTheDocument();
  });

  it("drops the note once the user pasted the full description", () => {
    const short = { ...job, descriptionComplete: false };
    render(
      <JobCard job={short} match={match} hasCustomDescription shortDescriptionNote={SHORT_DESCRIPTION_NOT_SCORED_NOTE} />
    );
    expect(screen.queryByText(/short description/i)).not.toBeInTheDocument();
  });

  it("does not render the match area for a null match", () => {
    render(<JobCard job={job} match={null} now={NOW} />);
    expect(screen.queryByText(/must-have skills/)).not.toBeInTheDocument();
  });

  it("shows no New chip, even when isNew", () => {
    const { container } = render(<JobCard job={job} isNew now={NOW} />);
    expect(screen.queryByText("New")).not.toBeInTheDocument();
    expect(chipLabels(container)).not.toContain("New");
  });

  it("dims a seen card and ends its meta line with Viewed, without a chip", () => {
    const { container, rerender } = render(<JobCard job={job} now={NOW} />);
    expect(screen.getByRole("article")).toHaveStyle({ opacity: "1" });

    rerender(<JobCard job={job} seen now={NOW} />);
    expect(screen.getByRole("article")).toHaveStyle({ opacity: "0.6" });
    expect(meta()).toHaveTextContent(/^Acme Corp · Berlin, DE · Viewed$/);
    expect(chipLabels(container)).not.toContain("Viewed");
  });

  it("undims a seen card on hover or keyboard focus only, not on focus returned to its title", () => {
    render(<JobCard job={job} seen onClick={jest.fn()} now={NOW} />);
    const card = screen.getByRole("article");
    screen.getByRole("button", { name: job.title }).focus();

    // Two rules, so a browser without :has() still undims on hover.
    const selectors = undimSelectors(card);
    expect(selectors).toHaveLength(2);
    expect(selectors.find((selector) => selector.includes(":hover"))).not.toMatch(/:has/);
    expect(selectors.filter((selector) => /:has\(:focus-visible\)/.test(selector))).toHaveLength(1);
    expect(selectors.join()).not.toMatch(/focus-within/);
  });

  it("covers the card with an overlay above its title and actions, undimmed, with the card under it inert", () => {
    const { rerender } = render(
      <JobCard
        job={job}
        seen
        onClick={jest.fn()}
        now={NOW}
        actions={<button type="button">Save</button>}
        overlay={<div role="group" aria-label="Panel" />}
      />
    );
    const card = screen.getByRole("article");
    const overlay = screen.getByRole("group", { name: "Panel" }).parentElement?.parentElement as HTMLElement;
    expect(card).toContainElement(overlay);
    expect(card).toHaveStyle({ position: "relative", opacity: "1" });
    expect(overlay).toHaveStyle({ position: "absolute", zIndex: "2" });
    expect(screen.getByRole("button", { name: "Save" }).closest("[inert]")).not.toBeNull();
    expect(screen.getByRole("button", { name: job.title }).closest("[inert]")).not.toBeNull();
    // Only the base rule (the card is not dimmed): no hover or focus rule.
    expect(undimSelectors(card).join()).not.toMatch(/:hover|:focus/);

    rerender(<JobCard job={job} seen onClick={jest.fn()} now={NOW} actions={<button type="button">Save</button>} />);
    expect(card).toHaveStyle({ opacity: "0.6" });
    expect(screen.queryByRole("group", { name: "Panel" })).not.toBeInTheDocument();
    expect(card.querySelector("[inert]")).toBeNull();
  });

  it("calls onClick with the job when the title is activated, but not from actions", () => {
    const onClick = jest.fn();
    const onAction = jest.fn();
    render(
      <JobCard
        job={job}
        now={NOW}
        onClick={onClick}
        actions={
          <button type="button" onClick={onAction}>
            Save
          </button>
        }
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: job.title }));
    expect(onClick).toHaveBeenCalledWith(job);
  });

  describe("the whole card opens the job", () => {
    const requirements: JobRequirements = {
      mustHaveSkills: ["React", "TypeScript", "GraphQL", "Storybook", "WebGL"],
      niceToHaveSkills: [],
      minYearsExperience: 0,
      seniority: "senior",
    };

    /** The ancestors between `element` and the card, outermost last. */
    const ancestorsUpTo = (element: Element, card: Element) => {
      const chain: Element[] = [];
      for (let node = element.parentElement; node && node !== card; node = node.parentElement) chain.push(node);
      return chain;
    };

    it("stretches the title over the whole card: the card is the only positioned element around it", () => {
      render(<JobCard job={job} match={match} requirements={requirements} onClick={jest.fn()} now={NOW} />);
      const title = screen.getByRole("button", { name: job.title });
      const card = screen.getByRole("article");

      expect(stacking(card).position).toBe("relative");
      for (const element of [title, ...ancestorsUpTo(title, card)]) {
        expect(stacking(element).position).not.toMatch(/relative|absolute|fixed|sticky/);
      }
      // The must-have bar is positioned: it lets the click through to the title's overlay.
      expect(getComputedStyle(screen.getByRole("progressbar", { name: "must-have skills" })).pointerEvents).toBe("none");
    });

    it("stretches a public card's title link over the whole card too", () => {
      render(<JobCard job={job} requirements={requirements} href="/jobs/jsearch/abc%3D%3D%2F1" now={NOW} />);
      const title = screen.getByRole("link", { name: job.title });
      const card = screen.getByRole("article");
      for (const element of [title, ...ancestorsUpTo(title, card)]) {
        expect(stacking(element).position).not.toMatch(/relative|absolute|fixed|sticky/);
      }
    });

    it("keeps every control above the stretched title, doing only its own action", () => {
      const onClick = jest.fn();
      const onRescore = jest.fn();
      const onAction = jest.fn();
      render(
        <JobCard
          job={job}
          match={match}
          requirements={requirements}
          scoreOutdated
          onRescore={onRescore}
          onClick={onClick}
          now={NOW}
          actions={
            <button type="button" onClick={onAction}>
              Save
            </button>
          }
        />
      );

      const rescore = screen.getByRole("button", { name: "Re-score" });
      const save = screen.getByRole("button", { name: "Save" });
      const more = screen.getByText("+1").closest(".MuiChip-root") as HTMLElement;
      const age = screen.getByText("3d ago").closest(".MuiChip-root") as HTMLElement;
      // jsdom has no hit testing: these check the stacking styles, the browser check covers the clicks.
      for (const control of [rescore, save, more, age]) {
        expect(stacking(control)).toEqual({ position: "relative", zIndex: "1" });
      }
      // The actions box, the skills row and its plain chips stay under the overlay: a click there opens the job.
      const actionsBox = save.parentElement as HTMLElement;
      const skills = screen.getByRole("group", { name: "Skills" });
      const plainSkill = skills.querySelector(".MuiChip-root:not([tabindex])") as HTMLElement;
      for (const surface of [actionsBox, skills, plainSkill]) {
        expect(stacking(surface).position).not.toMatch(/relative|absolute|fixed|sticky/);
      }

      fireEvent.click(rescore);
      expect(onRescore).toHaveBeenCalledWith(job);
      fireEvent.click(save);
      expect(onAction).toHaveBeenCalledTimes(1);
      expect(onClick).not.toHaveBeenCalled();

      // The title stays the one control that opens the job: no button role on the card, no extra tab stop.
      fireEvent.click(screen.getByRole("button", { name: job.title }));
      expect(onClick).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("article")).not.toHaveAttribute("tabindex");
      expect(screen.getByRole("article")).not.toHaveAttribute("role");
    });

    it("outlines the whole card, inside its edge, when the title has keyboard focus", () => {
      render(<JobCard job={job} onClick={jest.fn()} now={NOW} />);
      const title = screen.getByRole("button", { name: job.title });
      const rings = rulesOf(title, ":focus-visible::after");
      expect(rings).toHaveLength(1);
      // Inside the overlay: the card clips anything drawn outside it.
      expect(rings[0].cssText).toMatch(/outline: 2px solid/);
      expect(rings[0].cssText).toMatch(/outline-offset: -2px/);
      // The overlay covers the whole card.
      expect(rulesOf(title, "::after").some((rule) => /position: absolute/.test(rule.cssText) && /inset: 0/.test(rule.cssText))).toBe(true);
    });

    it("leaves the Did you apply? overlay above the controls", () => {
      render(
        <JobCard
          job={job}
          match={match}
          onClick={jest.fn()}
          now={NOW}
          actions={<button type="button">Save</button>}
          overlay={<div role="group" aria-label="Panel" />}
        />
      );
      const panel = screen.getByRole("group", { name: "Panel" });
      const cover = panel.parentElement?.parentElement as HTMLElement;
      expect(stacking(cover)).toEqual({ position: "absolute", zIndex: "2" });
    });
  });

  it("renders the title as a link when href is set", () => {
    const href = "/jobs/jsearch/abc%3D%3D%2F1";
    render(<JobCard job={job} href={href} now={NOW} />);
    expect(screen.getByRole("link", { name: job.title })).toHaveAttribute("href", href);
  });

  it("leaves the location out of the meta line when there is none, and the Remote chip says it", () => {
    const { container } = render(<JobCard job={{ ...job, location: "" }} now={NOW} />);
    expect(meta()).toHaveTextContent(/^Acme Corp$/);
    expect(chipLabels(container)).toContain("Remote");
  });

  describe("inbox extras", () => {
    const state: JobState = {
      firstFoundAt: daysAgo(5),
      lastFoundAt: daysAgo(1),
      seenAt: null,
      savedAt: daysAgo(2),
      hiddenAt: null,
      appliedAt: daysAgo(1),
      tailoredCvId: "cv-1",
    };

    it("shows none of them on the public board", () => {
      render(<JobCard job={job} href="/jobs/jsearch/abc%3D%3D%2F1" now={NOW} />);

      expect(screen.queryByText("May be closed")).not.toBeInTheDocument();
      expect(screen.queryByText("Score may be outdated")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Re-score" })).not.toBeInTheDocument();
      for (const label of ["Saved", "Applied", "Hidden", "Tailored"]) {
        expect(screen.queryByText(label)).not.toBeInTheDocument();
      }
    });

    it("renders the state chips slot in the chip row, after the facts", () => {
      const { container } = render(<JobCard job={job} now={NOW} isNew stateChips={<JobStateChips state={state} />} />);

      expect(chipLabels(container)).toEqual(["3d ago", "Remote", "$120K - $150K/yr", "Saved", "Applied", "Tailored"]);
      expect(screen.queryByText("New")).not.toBeInTheDocument();
      expect(screen.queryByText("Hidden")).not.toBeInTheDocument();
    });

    it("shows a May be closed chip whose tooltip gives the posted and last returned dates", async () => {
      const staleJob = { ...job, postedDate: "2026-08-01T12:00:00.000Z" };
      render(
        <JobCard job={staleJob} stale providerLastSeenAt="2026-09-20T12:00:00.000Z" now={NOW} />
      );
      const tooltip =
        "This job may no longer accept applications. Posted Aug 1, 2026. " +
        "Last returned by a job source on Sep 20, 2026.";

      const chip = screen.getByText("May be closed").closest(".MuiChip-root") as HTMLElement;
      expect(chip).toHaveAttribute("title", tooltip);
      expect(chip).toHaveAttribute("tabindex", "0");

      fireEvent.mouseOver(chip);
      expect(await screen.findByRole("tooltip")).toHaveTextContent(tooltip);
    });

    it("shows the outdated score chip and a Re-score button that does not open the card", () => {
      const onClick = jest.fn();
      const onRescore = jest.fn();
      render(
        <JobCard
          job={job}
          match={match}
          scoreOutdated
          onRescore={onRescore}
          onClick={onClick}
          now={NOW}
        />
      );

      expect(screen.getByText("Score may be outdated")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Re-score" }));

      expect(onRescore).toHaveBeenCalledTimes(1);
      expect(onRescore).toHaveBeenCalledWith(job);
      expect(onClick).not.toHaveBeenCalled();
    });

    it("shows the outdated chip without a Re-score button when onRescore is omitted", () => {
      render(<JobCard job={job} match={match} scoreOutdated now={NOW} />);

      expect(screen.getByText("Score may be outdated")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Re-score" })).not.toBeInTheDocument();
    });

    it("ignores scoreOutdated without a match", () => {
      render(<JobCard job={job} match={null} scoreOutdated onRescore={jest.fn()} now={NOW} />);

      expect(screen.queryByText("Score may be outdated")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Re-score" })).not.toBeInTheDocument();
    });
  });
});

describe("JobCard: skill chips", () => {
  const requirements: JobRequirements = {
    mustHaveSkills: ["React", "TypeScript", "GraphQL"],
    niceToHaveSkills: ["Storybook", "react", "WebGL", "Figma"],
    minYearsExperience: 0,
    seniority: "senior",
  };
  it("shows the skills in a row of their own below the description: must-have first, then nice-to-have, at most 4 and +N", async () => {
    const state: JobState = {
      firstFoundAt: daysAgo(5),
      lastFoundAt: daysAgo(1),
      seenAt: null,
      savedAt: daysAgo(2),
      hiddenAt: null,
      appliedAt: null,
      tailoredCvId: null,
    };
    const { container } = render(
      <JobCard job={job} requirements={requirements} now={NOW} stateChips={<JobStateChips state={state} />} />
    );

    // The first row: the facts, then the state chips; no skills in it.
    const skills = screen.getByRole("group", { name: "Skills" });
    expect(chipLabels(container)).toEqual([
      "3d ago",
      "Remote",
      "$120K - $150K/yr",
      "Saved",
      "React",
      "TypeScript",
      "GraphQL",
      "Storybook",
      "+2 more skills",
    ]);
    expect(chipLabels(skills)).toEqual(["React", "TypeScript", "GraphQL", "Storybook", "+2 more skills"]);
    expect(within(skills).queryByText("Saved")).not.toBeInTheDocument();
    expect(follows(skills, screen.getByText("Saved"))).toBe(true);
    expect(follows(skills, screen.getByText(/Second line/))).toBe(true);
    // Without a match, every skill is plain.
    expect(container.querySelectorAll("[data-matched]")).toHaveLength(0);
    const more = screen.getByText("+2").closest(".MuiChip-root") as HTMLElement;
    expect(more).toHaveAttribute("tabindex", "0");
    fireEvent.mouseOver(more);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("WebGL, Figma");
  });

  it("checks the requirements the match met with a primary tint, and leaves the missing ones plain", () => {
    // The match credits a met requirement under the profile's own name, and lists the unmet ones as written.
    const { container } = render(
      <JobCard
        job={job}
        requirements={requirements}
        match={{
          ...match,
          matchedMustHaveSkills: ["React", "TypeScript"],
          missingMustHaveSkills: ["GraphQL"],
          matchedNiceToHaveSkills: ["Storybook"],
          missingNiceToHaveSkills: ["WebGL", "Figma"],
        }}
        now={NOW}
      />
    );

    const typescript = screen.getByText("TypeScript").closest(".MuiChip-root") as HTMLElement;
    expect(typescript).toHaveAttribute("data-matched", "true");
    expect(typescript).toHaveClass("MuiChip-colorPrimary");
    expect(typescript.querySelector("[data-testid='CheckIcon']")).not.toBeNull();
    expect(typescript).toHaveTextContent("TypeScript, in your profile");
    // The first GraphQL is the chip row's; the match area lists it as missing too.
    const graphql = screen.getAllByText("GraphQL")[0].closest(".MuiChip-root") as HTMLElement;
    expect(graphql).not.toHaveAttribute("data-matched");
    expect(graphql).not.toHaveClass("MuiChip-colorPrimary");
    expect(graphql).toHaveTextContent(/^GraphQL$/);
    expect(container.querySelectorAll("[data-matched]")).toHaveLength(3);
  });

  it("checks a met requirement named unlike the profile skill that met it", () => {
    const { container } = render(
      <JobCard
        job={job}
        requirements={{
          mustHaveSkills: ["react.js", "Redux or Zustand", "Postgres"],
          niceToHaveSkills: ["Docker"],
          minYearsExperience: 0,
          seniority: "mid",
        }}
        match={{
          ...match,
          matchedMustHaveSkills: ["React", "Zustand"],
          missingMustHaveSkills: ["Postgres"],
          matchedNiceToHaveSkills: [],
          missingNiceToHaveSkills: ["Docker"],
        }}
        now={NOW}
      />
    );

    const chip = (label: string) => screen.getByText(label).closest(".MuiChip-root") as HTMLElement;
    expect(chip("react.js")).toHaveAttribute("data-matched", "true");
    expect(chip("Redux or Zustand")).toHaveAttribute("data-matched", "true");
    expect(screen.getAllByText("Postgres")[0].closest(".MuiChip-root")).not.toHaveAttribute("data-matched");
    expect(chip("Docker")).not.toHaveAttribute("data-matched");
    expect(container.querySelectorAll("[data-matched]")).toHaveLength(2);
  });

  it("only trusts names when the match does not cover the requirements (they changed after scoring)", () => {
    const { container } = render(
      <JobCard
        job={job}
        requirements={{
          mustHaveSkills: ["react.js", "TypeScript", "GraphQL", "Kotlin"],
          niceToHaveSkills: [],
          minYearsExperience: 0,
          seniority: "mid",
        }}
        // Scored against three must-have skills; the requirements now list four.
        match={{
          ...match,
          matchedMustHaveSkills: ["React", "TypeScript"],
          missingMustHaveSkills: ["GraphQL"],
          matchedNiceToHaveSkills: [],
          missingNiceToHaveSkills: [],
        }}
        now={NOW}
      />
    );

    expect(screen.getByText("TypeScript").closest(".MuiChip-root")).toHaveAttribute("data-matched", "true");
    expect(screen.getByText("react.js").closest(".MuiChip-root")).not.toHaveAttribute("data-matched");
    expect(screen.getByText("Kotlin").closest(".MuiChip-root")).not.toHaveAttribute("data-matched");
    expect(container.querySelectorAll("[data-matched]")).toHaveLength(1);
  });

  it("never lets a credited name check a requirement the match lists as missing", () => {
    // One profile "React" met "React.js"; the "React" requirement went without it.
    const { container } = render(
      <JobCard
        job={job}
        requirements={{ mustHaveSkills: ["React.js", "React"], niceToHaveSkills: [], minYearsExperience: 0, seniority: "mid" }}
        match={{
          ...match,
          matchedMustHaveSkills: ["React"],
          missingMustHaveSkills: ["React"],
          matchedNiceToHaveSkills: [],
          missingNiceToHaveSkills: [],
        }}
        now={NOW}
      />
    );

    expect(screen.getByText("React.js").closest(".MuiChip-root")).toHaveAttribute("data-matched", "true");
    expect(screen.getAllByText("React")[0].closest(".MuiChip-root")).not.toHaveAttribute("data-matched");
    expect(container.querySelectorAll("[data-matched]")).toHaveLength(1);
  });

  it("only trusts names when the missing skills are not this job's (re-extracted with the same count)", () => {
    const { container } = render(
      <JobCard
        job={job}
        requirements={{ mustHaveSkills: ["Go", "Rust"], niceToHaveSkills: [], minYearsExperience: 0, seniority: "mid" }}
        // Scored against Python and Java: two skills as now, but not these.
        match={{
          ...match,
          matchedMustHaveSkills: ["Python"],
          missingMustHaveSkills: ["Java"],
          matchedNiceToHaveSkills: [],
          missingNiceToHaveSkills: [],
        }}
        now={NOW}
      />
    );

    expect(screen.getByText("Go").closest(".MuiChip-root")).not.toHaveAttribute("data-matched");
    expect(screen.getByText("Rust").closest(".MuiChip-root")).not.toHaveAttribute("data-matched");
    expect(container.querySelectorAll("[data-matched]")).toHaveLength(0);
  });

  it("only trusts names when the match is outdated (a pasted description was extracted again)", () => {
    // Scored against Python and Java, both met: the count still agrees with the new skills.
    const scored = {
      ...match,
      matchedMustHaveSkills: ["Python", "Java"],
      missingMustHaveSkills: [],
      matchedNiceToHaveSkills: [],
      missingNiceToHaveSkills: [],
    };
    const now = { mustHaveSkills: ["Python", "Rust"], niceToHaveSkills: [], minYearsExperience: 0, seniority: "mid" as const };
    const { container, rerender } = render(<JobCard job={job} requirements={now} match={scored} now={NOW} />);
    expect(container.querySelectorAll("[data-matched]")).toHaveLength(2);

    rerender(<JobCard job={job} requirements={now} match={scored} scoreOutdated now={NOW} />);
    expect(screen.getByText("Python").closest(".MuiChip-root")).toHaveAttribute("data-matched", "true");
    expect(screen.getByText("Rust").closest(".MuiChip-root")).not.toHaveAttribute("data-matched");
    expect(container.querySelectorAll("[data-matched]")).toHaveLength(1);
  });

  it("puts the skills below the short-description note too", () => {
    render(<JobCard job={{ ...job, descriptionComplete: false }} requirements={requirements} now={NOW} />);
    const note = screen.getByText("Short description: open the posting for full details");
    expect(follows(screen.getByRole("group", { name: "Skills" }), note)).toBe(true);
  });

  it("shows no skills row without requirements, or with empty ones", () => {
    const { container, rerender } = render(<JobCard job={job} requirements={null} now={NOW} />);
    expect(chipLabels(container)).toEqual(["3d ago", "Remote", "$120K - $150K/yr"]);
    expect(screen.queryByRole("group", { name: "Skills" })).not.toBeInTheDocument();
    rerender(
      <JobCard job={job} requirements={{ ...requirements, mustHaveSkills: [], niceToHaveSkills: [] }} now={NOW} />
    );
    expect(chipLabels(container)).toEqual(["3d ago", "Remote", "$120K - $150K/yr"]);
    expect(screen.queryByRole("group", { name: "Skills" })).not.toBeInTheDocument();
  });

  it("prefers the years of experience of the requirements when they state any", () => {
    const listed = { ...job, minYearsExperience: 2 };
    const { container, rerender } = render(
      <JobCard job={listed} requirements={{ ...requirements, mustHaveSkills: [], niceToHaveSkills: [], minYearsExperience: 5 }} now={NOW} />
    );
    expect(chipLabels(container)).toContain("5+ yrs");
    expect(screen.getByText("5+ yrs").closest(".MuiChip-root")).toHaveAccessibleDescription("5+ years experience");

    rerender(
      <JobCard job={listed} requirements={{ ...requirements, mustHaveSkills: [], niceToHaveSkills: [], minYearsExperience: 0 }} now={NOW} />
    );
    expect(chipLabels(container)).toContain("2+ yrs");
  });
});

describe("matchedTextColor", () => {
  const tinted = (theme: Theme) => {
    const paper = decomposeColor(theme.palette.background.paper).values;
    const primary = decomposeColor(theme.palette.primary.main).values;
    const opacity = theme.palette.mode === "dark" ? 0.16 : 0.08;
    const mix = (index: number) => Math.round(paper[index] + (primary[index] - paper[index]) * opacity);
    return `rgb(${mix(0)}, ${mix(1)}, ${mix(2)})`;
  };

  it("reads at 4.5:1 on the matched tint in light mode, and keeps the primary in dark mode", () => {
    const light = createTheme({ palette: { mode: "light", primary: { main: "#f59e0b", dark: "#d97706" } } });
    expect(getContrastRatio(matchedTextColor(light), tinted(light))).toBeGreaterThanOrEqual(4.5);
    // The theme's own dark primary is not enough on the tint.
    expect(getContrastRatio("#d97706", tinted(light))).toBeLessThan(4.5);

    const dark = createTheme({ palette: { mode: "dark", primary: { main: "#fbbf24" }, background: { paper: "#1c1917" } } });
    expect(matchedTextColor(dark)).toBe("#fbbf24");
  });
});
