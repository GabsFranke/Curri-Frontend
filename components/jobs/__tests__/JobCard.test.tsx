import React from "react";
import { fireEvent, render as rtlRender, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { createTheme, decomposeColor, getContrastRatio, type Theme } from "@mui/material/styles";
import JobCard from "../JobCard";
import { matchedTextColor } from "../JobSkillChips";
import JobStateChips from "../JobStateChips";
import type { JobListing, JobMatchScore, JobRequirements, JobState } from "@/types/jobs.types";
import { SHORT_DESCRIPTION_NOT_SCORED_NOTE } from "@/lib/jobs/jobUtils";

/** The app theme (its tokens) around every render, as in the app. */
const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) =>
  rtlRender(ui, { wrapper: ThemeWrapper, ...options });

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

const match: JobMatchScore = {
  jobId: job.id,
  source: job.source,
  jobTitle: job.title,
  company: job.company,
  overall: 85,
  tier: "strong",
  requirements: [
    { text: "TypeScript", kind: "must", met: true, evidence: "Listed in the Skills section" },
    { text: "Storybook", kind: "nice", met: true, evidence: "Kept a component library" },
    { text: "React", kind: "must", met: true, evidence: "Built the console in React" },
    { text: "GraphQL", kind: "must", met: false, evidence: null },
    { text: "WebGL", kind: "nice", met: false, evidence: null },
  ],
  experience: {
    verdict: "meets",
    note: "Six years of frontend work.",
    candidateYears: 6,
    candidateLevel: "senior",
    requiredYears: 5,
    requiredLevel: "senior",
  },
  role: { verdict: "match", note: "Frontend is the main work.", category: "frontend" },
  summary: "A strong frontend fit; GraphQL is the one gap.",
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

    expect(screen.queryByText(/% (Strong match|Good match|Stretch)/)).not.toBeInTheDocument();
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

  it("renders the match area in dashboard mode: the ring and the summary sentence", () => {
    render(<JobCard job={job} match={match} now={NOW} />);

    // The score is a ring with a plain label, never a red pill.
    expect(screen.getByRole("img", { name: "85% Strong match" })).toBeInTheDocument();
    expect(screen.queryByText(/% Stretch/)).not.toBeInTheDocument();
    expect(screen.getByText(match.summary)).toBeInTheDocument();
    // Where the fit insight was: after the divider, with a decorative checklist icon.
    const summary = screen.getByText(match.summary);
    expect(summary.parentElement?.querySelector("[data-testid='FactCheckOutlinedIcon']")).toHaveAttribute(
      "aria-hidden",
      "true"
    );
    expect(screen.queryByText(/must-have skills$/)).not.toBeInTheDocument();
  });

  it("says why the score may be outdated in the chip's tooltip, which the keyboard reaches too", async () => {
    render(<JobCard job={job} match={match} scoreOutdated outdatedReason="profile" onRescore={jest.fn()} now={NOW} />);
    const chip = screen.getByText("Score may be outdated").closest(".MuiChip-root") as HTMLElement;
    expect(chip).toHaveAccessibleDescription("Your profile changed since this score");
    expect(chip).toHaveAttribute("tabindex", "0");
    // Above the stretched title link, so hover reaches it.
    expect(stacking(chip)).toEqual({ position: "relative", zIndex: "1" });
    fireEvent.mouseOver(chip);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Your profile changed since this score");
  });

  it("shows the outdated chip without a tooltip when the reason is unknown", () => {
    render(<JobCard job={job} match={match} scoreOutdated now={NOW} />);
    const chip = screen.getByText("Score may be outdated").closest(".MuiChip-root") as HTMLElement;
    expect(chip).not.toHaveAttribute("tabindex");
    expect(chip).not.toHaveAttribute("aria-describedby");
  });

  it("leaves the checklist to the drawer", () => {
    render(<JobCard job={job} match={match} now={NOW} />);
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByText("Not found in your profile")).not.toBeInTheDocument();
    expect(screen.queryByText("Six years of frontend work.", { exact: false })).not.toBeInTheDocument();
    expect(screen.queryByText("Frontend is the main work.", { exact: false })).not.toBeInTheDocument();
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
    expect(screen.queryByText(match.summary)).not.toBeInTheDocument();
    expect(screen.queryByText(/% (Strong match|Good match|Stretch)/)).not.toBeInTheDocument();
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
      // Nothing in the match area is positioned, so a click on the summary opens the job too.
      const summary = screen.getByText(match.summary);
      for (const element of [summary, ...ancestorsUpTo(summary, card)]) {
        expect(stacking(element).position).not.toMatch(/relative|absolute|fixed|sticky/);
      }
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
      const more = screen.getByText("+2").closest("[data-more]") as HTMLElement;
      const age = screen.getByText("3d ago").closest(".MuiChip-root") as HTMLElement;
      // jsdom has no hit testing: these check the stacking styles, the browser check covers the clicks.
      for (const control of [rescore, save, more, age]) {
        expect(stacking(control)).toEqual({ position: "relative", zIndex: "1" });
      }
      // The actions box, the requirements row and its chips stay under the overlay: a click there opens the job.
      const actionsBox = save.parentElement as HTMLElement;
      const skills = screen.getByRole("group", { name: "Requirements" });
      const plainSkill = skills.querySelector("[data-status]") as HTMLElement;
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

    it("ignores scoreOutdated and updating without a match", () => {
      render(<JobCard job={job} match={null} scoreOutdated updating onRescore={jest.fn()} now={NOW} />);

      expect(screen.queryByText("Score may be outdated")).not.toBeInTheDocument();
      expect(screen.queryByText("Updating...")).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Re-score" })).not.toBeInTheDocument();
    });

    it("says Updating... while a run holds the job, instead of the outdated chip", () => {
      const { rerender } = render(<JobCard job={job} match={match} updating now={NOW} />);
      expect(screen.getByText("Updating...")).toBeInTheDocument();
      // The score shown until then stays, with its summary.
      expect(screen.getByRole("img", { name: "85% Strong match" })).toBeInTheDocument();
      expect(screen.getByText(match.summary)).toBeInTheDocument();

      rerender(<JobCard job={job} match={match} updating scoreOutdated onRescore={jest.fn()} now={NOW} />);
      expect(screen.getByText("Updating...")).toBeInTheDocument();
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

  it("shows requirement chips instead when scored: must-haves, the experience, then nice-to-haves, at most 4 and +N", async () => {
    const { container } = render(<JobCard job={job} requirements={requirements} match={match} now={NOW} />);

    expect(screen.queryByRole("group", { name: "Skills" })).not.toBeInTheDocument();
    const row = screen.getByRole("group", { name: "Requirements" });
    const chips = Array.from(row.querySelectorAll<HTMLElement>("[data-status]"));
    expect(chips.map((chip) => [chip.textContent, chip.dataset.status])).toEqual([
      ["Met: TypeScript", "met"],
      ["Met: React", "met"],
      ["Missing: GraphQL", "missing"],
      ["Met: 5+ years", "met"],
    ]);
    // No skill chips with a primary tint any more.
    expect(container.querySelectorAll("[data-matched]")).toHaveLength(0);
    const more = within(row).getByText("+2").closest("[data-more]") as HTMLElement;
    expect(more).toHaveTextContent("+2 more requirements");
    expect(more).toHaveAttribute("tabindex", "0");
    fireEvent.mouseOver(more);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Storybook (met), WebGL (missing)");
  });

  it("marks the experience partial only when the judge found it close, and says what the user has", () => {
    const close = { ...match, experience: { ...match.experience!, verdict: "close" as const, candidateYears: 1.5 } };
    const { rerender } = render(<JobCard job={job} match={close} now={NOW} />);
    const experience = () => screen.getByText("5+ years").closest("[data-status]") as HTMLElement;
    expect(experience()).toHaveAttribute("data-status", "partial");
    expect(experience()).toHaveTextContent(/^Partly met: 5\+ years\s*· you have 1\.5 years$/);

    rerender(<JobCard job={job} match={{ ...close, experience: { ...close.experience, verdict: "below" } }} now={NOW} />);
    expect(experience()).toHaveAttribute("data-status", "missing");

    // Every other requirement is met or missing, never partial.
    rerender(<JobCard job={job} match={{ ...close, experience: { ...close.experience, verdict: "not_stated" } }} now={NOW} />);
    expect(screen.queryByText("5+ years")).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-status="partial"]')).toHaveLength(0);
  });

  it("shows a requirement once, the first time it comes", () => {
    render(
      <JobCard
        job={job}
        match={{
          ...match,
          experience: null,
          requirements: [
            { text: "React", kind: "must", met: true, evidence: null },
            { text: "react", kind: "nice", met: false, evidence: null },
          ],
        }}
        now={NOW}
      />
    );
    const row = screen.getByRole("group", { name: "Requirements" });
    expect(Array.from(row.querySelectorAll("[data-status]"), (chip) => chip.textContent)).toEqual(["Met: React"]);
  });

  it("keeps a must-have over the same nice-to-have listed before it", () => {
    render(
      <JobCard
        job={job}
        match={{
          ...match,
          experience: null,
          requirements: [
            { text: "react", kind: "nice", met: false, evidence: null },
            { text: "React", kind: "must", met: true, evidence: null },
          ],
        }}
        now={NOW}
      />
    );
    const row = screen.getByRole("group", { name: "Requirements" });
    expect(Array.from(row.querySelectorAll("[data-status]"), (chip) => chip.textContent)).toEqual(["Met: React"]);
  });

  it("marks experience above what the posting asks as met", () => {
    render(<JobCard job={job} match={{ ...match, experience: { ...match.experience!, verdict: "above" } }} now={NOW} />);

    expect(screen.getByText("5+ years").closest("[data-status]")).toHaveAttribute("data-status", "met");
  });

  it("shows the experience chip of a score whose posting lists no requirements, instead of the skills", () => {
    const { container } = render(
      <JobCard
        job={job}
        requirements={requirements}
        match={{ ...match, requirements: [], experience: { ...match.experience!, verdict: "below", candidateYears: 2 } }}
        now={NOW}
      />
    );

    const row = screen.getByRole("group", { name: "Requirements" });
    expect(Array.from(row.querySelectorAll<HTMLElement>("[data-status]"), (chip) => [chip.textContent, chip.dataset.status])).toEqual([
      ["Missing: 5+ years · you have 2 years", "missing"],
    ]);
    expect(screen.queryByRole("group", { name: "Skills" })).not.toBeInTheDocument();
    expect(container.querySelectorAll("[data-matched]")).toHaveLength(0);
  });

  it("keeps the experience note in the +N tooltip when the experience chip is hidden there", async () => {
    const musts = ["React", "TypeScript", "GraphQL", "Node"].map((text) => ({ text, kind: "must" as const, met: true, evidence: null }));
    render(
      <JobCard
        job={job}
        match={{ ...match, requirements: musts, experience: { ...match.experience!, verdict: "close", candidateYears: 1.5 } }}
        now={NOW}
      />
    );

    const more = within(screen.getByRole("group", { name: "Requirements" })).getByText("+1").closest("[data-more]") as HTMLElement;
    fireEvent.mouseOver(more);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("5+ years (partly met, you have 1.5 years)");
  });

  it("keeps a long requirement to one line, its whole text in the chip's title", () => {
    const long = "Experience designing and operating event-driven systems on Kafka with exactly-once delivery";
    render(
      <JobCard
        job={job}
        match={{ ...match, experience: null, requirements: [{ text: long, kind: "must", met: false, evidence: null }] }}
        now={NOW}
      />
    );

    const chip = screen.getByText(long).closest("[data-status]") as HTMLElement;
    expect(chip).toHaveAttribute("title", long);
    expect(chip).toHaveStyle({ maxWidth: "100%" });
    expect(screen.getByText(long)).toHaveStyle({ whiteSpace: "nowrap", textOverflow: "ellipsis", overflow: "hidden" });
  });

  it("keeps the extracted requirements, plain, for an older score (no requirements of its own)", () => {
    const old = {
      ...match,
      requirements: [],
      experience: null,
      role: null,
      summary: "Scored with an earlier version. Re-score to see the details.",
    };
    const { container } = render(
      <JobCard
        job={job}
        requirements={requirements}
        match={old}
        scoreOutdated
        outdatedReason="scorer"
        onRescore={jest.fn()}
        now={NOW}
      />
    );
    expect(chipLabels(screen.getByRole("group", { name: "Skills" }))).toEqual([
      "React",
      "TypeScript",
      "GraphQL",
      "Storybook",
      "+2 more skills",
    ]);
    expect(container.querySelectorAll("[data-matched]")).toHaveLength(0);
    // The chip says it once: no sentence repeating it next to it.
    expect(screen.getByText("Score may be outdated")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Re-score" })).toBeInTheDocument();
    expect(screen.queryByText(/Scored with an earlier version/)).not.toBeInTheDocument();
    expect(container.querySelector("[data-testid='FactCheckOutlinedIcon']")).toBeNull();
  });

  it.each(["profile", "description"] as const)(
    "keeps the judge's summary for a score outdated by a %s change",
    (reason) => {
      render(<JobCard job={job} match={match} scoreOutdated outdatedReason={reason} onRescore={jest.fn()} now={NOW} />);
      expect(screen.getByText("Score may be outdated")).toBeInTheDocument();
      expect(screen.getByText(match.summary)).toBeInTheDocument();
    }
  );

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

describe("JobCard: a link that opens in place", () => {
  const href = "/jobs/jsearch/abc%3D%3D%2F1";

  /** Whether the card prevented the click: read last, then the click is stopped (jsdom cannot navigate). */
  const clickPrevented = (element: HTMLElement, init?: MouseEventInit) => {
    let prevented: boolean | null = null;
    const record = (event: Event) => {
      prevented = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener("click", record);
    fireEvent.click(element, init);
    document.removeEventListener("click", record);
    return prevented;
  };

  it("takes a plain click: the link does not navigate and onClick gets the job", () => {
    const onClick = jest.fn();
    render(<JobCard job={job} href={href} onClick={onClick} now={NOW} />);
    const link = screen.getByRole("link", { name: job.title });

    expect(link).toHaveAttribute("href", href);
    expect(clickPrevented(link)).toBe(true);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledWith(job);
  });

  it("leaves a ctrl, cmd, shift or middle click to the browser", () => {
    const onClick = jest.fn();
    render(<JobCard job={job} href={href} onClick={onClick} now={NOW} />);
    const link = screen.getByRole("link", { name: job.title });

    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
      expect(clickPrevented(link, init)).toBe(false);
    }
    expect(onClick).not.toHaveBeenCalled();
  });
});
