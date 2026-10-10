import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import JobCard from "../JobCard";
import JobStateChips from "../JobStateChips";
import type { JobListing, JobMatchScore, JobState } from "@/types/jobs.types";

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

/** The plain line under the title: company · location · age · Viewed. */
const meta = () => screen.getByText("Acme Corp", { exact: false, selector: "p" });

describe("JobCard", () => {
  it("renders the listing without match details in public mode", () => {
    render(<JobCard job={job} now={NOW} />);

    const card = screen.getByRole("article", { name: job.title });
    expect(within(card).getByRole("heading", { name: job.title })).toBeInTheDocument();
    // One plain meta line: company, location (remote said once), age.
    expect(meta()).toHaveTextContent(/^Acme Corp · Berlin, DE \(Remote\) · 3d ago$/);
    expect(screen.getByText("$120K - $150K/yr")).toBeInTheDocument();

    expect(screen.queryByText(/% (Strong|Moderate|Weak) match/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /score breakdown/i })).not.toBeInTheDocument();
    expect(screen.queryByText("New")).not.toBeInTheDocument();
    expect(meta()).not.toHaveTextContent("Viewed");
  });

  it("shows the age as plain text with the posted date as its title, and no Remote or age chips", () => {
    const { container } = render(<JobCard job={job} now={NOW} />);
    const age = screen.getByText("3d ago");
    expect(age.tagName).toBe("TIME");
    expect(age).toHaveAttribute("datetime", job.postedDate);
    expect(age).toHaveAttribute("title", "Oct 4, 2026");
    expect(age.closest(".MuiChip-root")).toBeNull();
    expect(Array.from(container.querySelectorAll(".MuiChip-label"), (chip) => chip.textContent)).toEqual([]);
  });

  it.each<[string, Partial<JobListing>, string]>([
    ["adds (Remote) to a location that does not say it", { location: "Berlin, DE", isRemote: true }, "Acme Corp · Berlin, DE (Remote) · 3d ago"],
    ["keeps a location that already says remote", { location: "Remote, worldwide", isRemote: true }, "Acme Corp · Remote, worldwide · 3d ago"],
    ["leaves an on-site location as it is", { location: "Berlin, DE", isRemote: false }, "Acme Corp · Berlin, DE · 3d ago"],
  ])("%s", (_label, overrides, text) => {
    render(<JobCard job={{ ...job, ...overrides }} now={NOW} />);
    expect(meta()).toHaveTextContent(text);
  });

  it("shows the salary as plain text, without a chip or an icon", () => {
    render(<JobCard job={job} now={NOW} />);
    const salary = screen.getByText("$120K - $150K/yr");
    expect(salary.closest(".MuiChip-root")).toBeNull();
    expect(salary.querySelector("svg")).toBeNull();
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

  it("expands the 5-item score breakdown", () => {
    render(<JobCard job={job} match={match} now={NOW} />);

    const toggle = screen.getByRole("button", { name: "Show score breakdown" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(toggle);

    expect(screen.getByRole("button", { name: "Hide score breakdown" })).toHaveAttribute(
      "aria-expanded",
      "true"
    );
    const rows = within(screen.getByRole("list", { name: "Match score breakdown" })).getAllByRole(
      "listitem"
    );
    expect(rows).toHaveLength(5);
    expect(screen.getByText("42.5/50 pts")).toBeInTheDocument();
    expect(screen.getByText("12/15 pts")).toBeInTheDocument();
    expect(screen.getByText("10/10 pts")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Must-have skills" })).toHaveAttribute(
      "aria-valuetext",
      "42.5 of 50 points"
    );
  });

  it("notes a description that is only an excerpt, and a score based on it", () => {
    const { rerender } = render(<JobCard job={{ ...job, descriptionComplete: false }} match={match} />);

    expect(screen.getByText("Short description: open the posting for full details")).toBeInTheDocument();
    expect(screen.getByText("Score based on a short description")).toBeInTheDocument();

    rerender(<JobCard job={job} match={{ ...match, limitedDescription: true }} />);
    expect(screen.queryByText(/open the posting for full details/)).not.toBeInTheDocument();
    expect(screen.getByText("Score based on a short description")).toBeInTheDocument();

    rerender(<JobCard job={job} match={match} />);
    expect(screen.queryByText(/short description/i)).not.toBeInTheDocument();
  });

  it("drops both notes once the user pasted the full description, unless the score predates it", () => {
    const short = { ...job, descriptionComplete: false };
    const { rerender } = render(<JobCard job={short} match={match} hasCustomDescription />);
    expect(screen.queryByText(/short description/i)).not.toBeInTheDocument();

    rerender(<JobCard job={short} match={{ ...match, limitedDescription: true }} hasCustomDescription />);
    expect(screen.queryByText(/open the posting for full details/)).not.toBeInTheDocument();
    expect(screen.getByText("Score based on a short description")).toBeInTheDocument();
  });

  it("does not render the match area for a null match", () => {
    render(<JobCard job={job} match={null} now={NOW} />);
    expect(screen.queryByText(/must-have skills/)).not.toBeInTheDocument();
  });

  it("shows the New chip when isNew", () => {
    render(<JobCard job={job} isNew now={NOW} />);
    expect(screen.getByText("New")).toBeInTheDocument();
  });

  it("dims a seen card and ends its meta line with Viewed, without a chip", () => {
    const { container, rerender } = render(<JobCard job={job} now={NOW} />);
    expect(screen.getByRole("article")).toHaveStyle({ opacity: "1" });

    rerender(<JobCard job={job} seen now={NOW} />);
    expect(screen.getByRole("article")).toHaveStyle({ opacity: "0.6" });
    expect(meta()).toHaveTextContent(/· 3d ago · Viewed$/);
    expect(container.querySelector(".MuiChip-root")).toBeNull();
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

  it("renders the title as a link when href is set", () => {
    const href = "/jobs/jsearch/abc%3D%3D%2F1";
    render(<JobCard job={job} href={href} now={NOW} />);
    expect(screen.getByRole("link", { name: job.title })).toHaveAttribute("href", href);
  });

  it("falls back to Remote as the location for remote jobs without one", () => {
    render(<JobCard job={{ ...job, location: "" }} now={NOW} />);
    expect(meta()).toHaveTextContent(/^Acme Corp · Remote · 3d ago$/);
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

    it("renders the state chips slot in the chip row", () => {
      render(<JobCard job={job} now={NOW} isNew stateChips={<JobStateChips state={state} />} />);

      expect(screen.getByText("New")).toBeInTheDocument();
      expect(screen.getByText("Saved")).toBeInTheDocument();
      expect(screen.getByText("Applied")).toBeInTheDocument();
      expect(screen.getByText("Tailored")).toBeInTheDocument();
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
