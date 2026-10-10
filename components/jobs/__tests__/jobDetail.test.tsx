import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import CompanyAvatar, { companyInitials } from "../CompanyAvatar";
import JobDescriptionText from "../JobDescriptionText";
import JobFactChips from "../JobFactChips";
import JobFactsGrid from "../JobFactsGrid";
import type { JobListing } from "@/types/jobs.types";

const NOW = new Date("2026-10-07T12:00:00.000Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

const job: JobListing = {
  id: "job-1",
  source: "himalayas",
  title: "Senior Frontend Engineer",
  company: "Acme Robotics",
  description: "Build things.",
  url: "https://example.com/apply",
  location: "Berlin, DE",
  isRemote: true,
  employmentType: "CONTRACTOR",
  seniority: "senior",
  minYearsExperience: 5,
  salaryMin: 249_600,
  salaryMax: 374_400,
  salaryCurrency: "PLN",
  salaryPeriod: "hour",
  salaryMinUsd: 63_808,
  salaryMaxUsd: 95_713,
  postedDate: daysAgo(3),
  remoteScope: "restricted",
  locationRestrictions: ["BR", "AR"],
  timezoneRestrictions: [-3],
};

/** A job that states none of the facts. */
const bare: JobListing = {
  id: "job-2",
  source: "fixture",
  title: "Engineer",
  company: "Globex",
  description: "",
  url: "",
  location: "",
  postedDate: "",
};

/** The posted salary as Intl writes it (a no-break space after the currency code). */
const PLN = "PLN\u00a0120 - 180/hour";

const chipLabels = (container: HTMLElement) =>
  Array.from(container.querySelectorAll(".MuiChip-label"), (label) => label.textContent);
const chipOf = (label: string) => screen.getByText(label).closest(".MuiChip-root") as HTMLElement;

describe("JobFactChips", () => {
  it("shows the age, Remote, experience, job type and salary in that order, then its children", () => {
    const { container } = render(
      <JobFactChips job={job} now={NOW}>
        <span className="MuiChip-label">Saved</span>
      </JobFactChips>
    );
    expect(chipLabels(container)).toEqual(["3d ago", "Remote", "5+ yrs", "Contract", PLN, "Saved"]);
    for (const chip of container.querySelectorAll(".MuiChip-root")) {
      expect(chip).toHaveClass("MuiChip-sizeSmall", "MuiChip-outlined");
    }
  });

  it("keeps the age chip as it was: clock icon, colour by age and the full date as its title", () => {
    render(<JobFactChips job={{ ...job, postedDate: daysAgo(25) }} now={NOW} />);
    const age = chipOf("3w ago");
    expect(age).toHaveClass("MuiChip-colorError");
    expect(age).toHaveAttribute("title", "Sep 12, 2026");
    expect(age.querySelector("[data-testid='AccessTimeIcon']")).not.toBeNull();
  });

  it("gives the experience chip the full experience as its tooltip, and makes it focusable", () => {
    render(<JobFactChips job={job} now={NOW} />);
    const experience = chipOf("5+ yrs");
    expect(experience).toHaveAttribute("title", "Senior · 5+ years experience");
    expect(experience).toHaveAttribute("tabindex", "0");
  });

  it.each<[string, Partial<JobListing>, string | null]>([
    ["No experience for 0 years", { minYearsExperience: 0, seniority: null }, "No experience"],
    ["the seniority without years", { minYearsExperience: null, seniority: "entry" }, "Entry level"],
    ["nothing for mid level", { minYearsExperience: null, seniority: "mid" }, null],
    ["nothing when neither is known", { minYearsExperience: undefined, seniority: undefined }, null],
  ])("labels the experience: %s", (_label, overrides, label) => {
    const { container } = render(<JobFactChips job={{ ...job, ...overrides }} now={NOW} />);
    const labels = chipLabels(container);
    if (label) expect(labels[2]).toBe(label);
    else expect(labels).toEqual(["3d ago", "Remote", "Contract", PLN]);
  });

  it("adds no tooltip to an experience chip that already says it all", () => {
    render(<JobFactChips job={{ ...job, minYearsExperience: null, seniority: "intern" }} now={NOW} />);
    expect(chipOf("Intern")).not.toHaveAttribute("title");
    expect(chipOf("Intern")).not.toHaveAttribute("tabindex");
  });

  it.each<[string | undefined, string | null]>([
    ["FULLTIME", null],
    ["PARTTIME", "Part-time"],
    ["CONTRACTOR", "Contract"],
    ["INTERN", "Internship"],
    ["TEMPORARY", "Temporary"],
    ["VOLUNTEER", "Volunteer"],
    ["PER_DIEM", "Per diem"],
    ["OTHER", "Other"],
    ["Gig", null],
    [undefined, null],
  ])("shows the job type %p as %p", (employmentType, label) => {
    const { container } = render(<JobFactChips job={{ ...job, employmentType, minYearsExperience: null, seniority: null }} now={NOW} />);
    const labels = chipLabels(container);
    if (label) expect(labels).toEqual(["3d ago", "Remote", label, PLN]);
    else expect(labels).toEqual(["3d ago", "Remote", PLN]);
  });

  it("shows the salary as posted with its yearly USD estimate as the tooltip, above the card's title link", () => {
    render(<JobFactChips job={job} now={NOW} />);
    const salary = chipOf("PLN 120 - 180/hour");
    expect(salary).toHaveAttribute("title", "about $64K - $96K USD a year (full-time estimate)");
    expect(salary).toHaveAttribute("tabindex", "0");
    expect(salary).toHaveStyle({ position: "relative", zIndex: "1" });
    expect(salary.querySelector("[data-testid='PaymentsOutlinedIcon']")).not.toBeNull();
  });

  it("shows no Remote chip for an on-site job, and nothing for a job without facts", () => {
    const { container, rerender } = render(<JobFactChips job={{ ...job, isRemote: false }} now={NOW} />);
    expect(chipLabels(container)).not.toContain("Remote");

    rerender(<JobFactChips job={bare} now={NOW} />);
    expect(container.querySelector(".MuiChip-root")).toBeNull();
  });
});

describe("JobFactsGrid", () => {
  const terms = () => screen.getAllByRole("term").map((term) => term.textContent);
  const detail = (term: string) => screen.getByText(term, { selector: "dt" }).nextElementSibling as HTMLElement;

  it("lists every known fact in order", () => {
    render(<JobFactsGrid job={job} now={NOW} />);
    expect(terms()).toEqual(["Location", "Who can apply", "Time zones", "Experience", "Job type", "Posted", "Salary"]);
    expect(detail("Location").textContent).toBe("Berlin, DE (Remote)");
    expect(detail("Who can apply").textContent).toBe("Candidates in Argentina, Brazil");
    expect(detail("Time zones").textContent).toBe("UTC-3");
    expect(detail("Experience").textContent).toBe("Senior · 5+ years experience");
    expect(detail("Job type").textContent).toBe("Contract");
    expect(detail("Posted").textContent).toBe("Oct 4, 2026 (3d ago)");
    expect(detail("Posted").querySelector("time")).toHaveAttribute("datetime", job.postedDate);
  });

  it("gives the salary as posted, its yearly USD estimate and the rate credit when converted", () => {
    render(<JobFactsGrid job={job} now={NOW} />);
    const salary = detail("Salary");
    expect(salary).toHaveTextContent(/^PLN 120 - 180\/hour/);
    expect(within(salary).getByText(/^about \$64K - \$96K USD a year \(full-time estimate\)/)).toBeInTheDocument();
    expect(within(salary).getByRole("link", { name: "Rates By Exchange Rate API" })).toHaveAttribute(
      "href",
      "https://www.exchangerate-api.com"
    );
  });

  it("credits no rates for a USD salary and adds no estimate to a yearly one", () => {
    const usd = { ...job, salaryCurrency: "USD", salaryMinUsd: 249_600, salaryMaxUsd: 374_400 };
    const { rerender } = render(<JobFactsGrid job={usd} now={NOW} />);
    expect(detail("Salary")).toHaveTextContent("about $250K - $370K USD a year (full-time estimate)");
    expect(screen.queryByRole("link", { name: "Rates By Exchange Rate API" })).not.toBeInTheDocument();

    rerender(<JobFactsGrid job={{ ...usd, salaryPeriod: "year" }} now={NOW} />);
    expect(detail("Salary").textContent).toBe("$249.6K - $374.4K/yr");
  });

  it("names a job type outside the filter's four", () => {
    render(<JobFactsGrid job={{ ...job, employmentType: "TEMPORARY" }} now={NOW} />);
    expect(detail("Job type").textContent).toBe("Temporary");
  });

  it("says Full-time, today and who can apply worldwide", () => {
    render(
      <JobFactsGrid
        job={{ ...job, employmentType: "FULLTIME", postedDate: NOW.toISOString(), remoteScope: "worldwide", locationRestrictions: [] }}
        now={NOW}
      />
    );
    expect(detail("Job type").textContent).toBe("Full-time");
    expect(detail("Posted").textContent).toBe("Oct 7, 2026 (today)");
    expect(detail("Who can apply").textContent).toBe("Anyone, worldwide");
  });

  it("is a valid definition list: each group holds only its term, with the icon hidden inside it, and its detail", () => {
    const { container } = render(<JobFactsGrid job={job} now={NOW} />);
    const list = container.querySelector("dl") as HTMLElement;
    expect(list.children).toHaveLength(7);
    for (const group of Array.from(list.children)) {
      expect(group.tagName).toBe("DIV");
      expect(Array.from(group.children, (child) => child.tagName)).toEqual(["DT", "DD"]);
      const icon = group.querySelector("dt svg");
      expect(icon).not.toBeNull();
      expect(icon?.closest("[aria-hidden='true']")).not.toBeNull();
    }
  });

  it("lists only the facts a job states, and nothing without any", () => {
    const { container, rerender } = render(<JobFactsGrid job={{ ...bare, location: "Buenos Aires" }} now={NOW} />);
    expect(terms()).toEqual(["Location"]);

    rerender(<JobFactsGrid job={bare} now={NOW} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("names the first countries and toggles the rest", () => {
    const codes = ["AR", "BR", "CL", "CO", "CR", "EC", "MX", "UY"];
    render(<JobFactsGrid job={{ ...job, locationRestrictions: codes }} now={NOW} />);
    expect(detail("Who can apply")).toHaveTextContent("Candidates in Argentina, Brazil, Chile, Colombia, Costa Rica, Ecuador and 2 more");
    fireEvent.click(screen.getByRole("button", { name: "and 2 more" }));
    expect(detail("Who can apply")).toHaveTextContent("Mexico, Uruguay Show fewer");
  });
});

describe("JobDescriptionText", () => {
  const text = [
    "We build robots.",
    "",
    "ABOUT THE ROLE",
    "You own the console.",
    "Second line of the same paragraph.",
    "",
    "Requirements:",
    "- React",
    "• <b>TypeScript</b>",
    "",
    "<script>alert('x')</script> stays text.",
  ].join("\n");

  it("renders paragraphs, headings and lists from plain text, never HTML", () => {
    const { container } = render(<JobDescriptionText text={text} />);

    expect(screen.getAllByRole("heading", { level: 4 }).map((heading) => heading.textContent)).toEqual([
      "ABOUT THE ROLE",
      "Requirements",
    ]);
    expect(within(screen.getByRole("list")).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "React",
      "<b>TypeScript</b>",
    ]);
    const paragraph = screen.getByText(/You own the console\./);
    expect(paragraph.tagName).toBe("P");
    expect(paragraph.textContent).toBe("You own the console.\nSecond line of the same paragraph.");
    expect(paragraph).toHaveStyle({ whiteSpace: "pre-line" });
    expect(screen.getByText("<script>alert('x')</script> stays text.")).toBeInTheDocument();
    expect(container.querySelector("b, script")).toBeNull();
  });

  it("keeps lines readable and puts its headings at the level it is given", () => {
    const { container } = render(<JobDescriptionText text={"Benefits:\n- Laptop"} headingComponent="h3" />);
    expect(screen.getByRole("heading", { level: 3, name: "Benefits" })).toBeInTheDocument();
    expect(container.firstElementChild).toHaveStyle({ maxWidth: "72ch" });
  });
});

describe("CompanyAvatar", () => {
  it.each([
    ["Acme Robotics", "AR"],
    ["Parqet Fintech GmbH", "PF"],
    ["globant", "G"],
    ["Émile & Zoé", "ÉZ"],
    ["3M Company", "3C"],
    ["", ""],
  ])("takes the initials of %p: %p", (name, initials) => {
    expect(companyInitials(name)).toBe(initials);
  });

  it("is decorative, keeps one colour per company and shows an icon without a name", () => {
    const { container, rerender } = render(<CompanyAvatar name="Acme Robotics" />);
    const avatar = container.firstElementChild as HTMLElement;
    expect(avatar).toHaveAttribute("aria-hidden", "true");
    expect(avatar).toHaveTextContent("AR");
    const color = avatar.getAttribute("data-color");
    expect(["primary", "info", "success", "secondary"]).toContain(color);

    rerender(<CompanyAvatar name="  acme robotics " />);
    expect(container.firstElementChild).toHaveAttribute("data-color", color);

    rerender(<CompanyAvatar name="" />);
    expect(container.querySelector("[data-testid='BusinessOutlinedIcon']")).not.toBeNull();
  });
});
