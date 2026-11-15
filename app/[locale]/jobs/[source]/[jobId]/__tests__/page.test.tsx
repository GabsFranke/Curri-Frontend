import React from "react";
import { render as rtlRender, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { notFound } from "next/navigation";
import type { JobListing } from "@/types/jobs.types";
import { PublicJobsRequestError, fetchPublicJob } from "@/lib/jobs/publicJobsServer";
import JobDetailPage, { generateMetadata } from "../page";
import JobDetailClient from "../JobDetailClient";

jest.mock("@/lib/jobs/publicJobsServer", () => ({
  ...jest.requireActual("@/lib/jobs/publicJobsServer"),
  fetchPublicJob: jest.fn(),
}));

const mockFetchPublicJob = fetchPublicJob as jest.Mock;

const job: JobListing = {
  id: "abc/def==",
  source: "jsearch",
  title: "React Developer",
  company: "Acme",
  description: `Line one <b>not bold</b>\n${"x".repeat(300)}`,
  url: "https://acme.example/jobs/1",
  location: "Berlin",
  isRemote: true,
  employmentType: "FULLTIME",
  salaryMin: 90000,
  salaryMax: 120000,
  salaryCurrency: "USD",
  postedDate: "2026-10-01T00:00:00.000Z",
};

/** A Himalayas posting as the backend maps it (location contract 1.3 and 1.6). */
const himalayasJob: JobListing = {
  id: "canonical--software-developer-backend-saas",
  source: "himalayas",
  title: "Software Developer (Backend SaaS)",
  company: "Canonical",
  description: "Build the backend of our SaaS products.",
  url: "https://himalayas.app/companies/canonical/jobs/software-developer-backend-saas",
  location: "Remote: Argentina, Antigua & Barbuda +33",
  isRemote: true,
  employmentType: "FULLTIME",
  postedDate: "2026-09-19T00:00:00.000Z",
  remoteScope: "restricted",
  locationRestrictions: ["AR", "BR", "US"],
  timezoneRestrictions: [-10, -9, -8, -7, -6, -5, -4, -3.5, -3, -2, 14],
  expiresAt: "2026-11-18T00:00:00.000Z",
  attribution: {
    name: "Himalayas",
    url: "https://himalayas.app/companies/canonical/jobs/software-developer-backend-saas",
  },
  syndicationAllowed: false,
};

const props = (jobId: string, source = "jsearch") => ({
  params: Promise.resolve({ locale: "en", source, jobId }),
});

const theme = createAppTheme("dark");
const render = (ui: React.ReactElement) => rtlRender(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

describe("job detail generateMetadata", () => {
  it.each([
    ["percent-encoded", "abc%2Fdef%3D%3D"],
    ["already decoded", "abc/def=="],
  ])("decodes a %s id with = and / and builds an encoded canonical", async (_label, jobId) => {
    mockFetchPublicJob.mockResolvedValue(job);

    const metadata = await generateMetadata(props(jobId));

    expect(mockFetchPublicJob).toHaveBeenCalledWith("jsearch", "abc/def==");
    expect(metadata.title).toBe("React Developer at Acme");
    expect(metadata.alternates?.canonical).toBe("/jobs/jsearch/abc%2Fdef%3D%3D");
    expect(typeof metadata.description).toBe("string");
    expect((metadata.description as string).length).toBeLessThanOrEqual(160);
    expect(metadata.description).toMatch(/^Line one <b>not bold<\/b> x+\.\.\.$/);
  });

  describe("indexing", () => {
    // 38 days after the fixture's postedDate: not "May be closed".
    const NOW = Date.parse("2026-11-08T12:00:00.000Z");
    let dateNow: jest.SpyInstance<number, []>;

    beforeEach(() => {
      dateNow = jest.spyOn(Date, "now").mockReturnValue(NOW);
    });

    afterEach(() => {
      dateNow.mockRestore();
    });

    it("leaves the page indexable (the root's robots) when its source allows syndication", async () => {
      mockFetchPublicJob.mockResolvedValue({ ...job, syndicationAllowed: true, descriptionComplete: true });

      const metadata = await generateMetadata(props("abc"));

      expect(metadata).not.toHaveProperty("robots");
      expect(metadata.title).toBe("React Developer at Acme");
    });

    it.each<[string, Partial<JobListing>]>([
      ["syndication is not allowed", { syndicationAllowed: false }],
      ["syndication is not stated", { syndicationAllowed: undefined }],
      ["the description is an excerpt", { syndicationAllowed: true, descriptionComplete: false }],
      ["the job was posted over 90 days ago", { syndicationAllowed: true, postedDate: "2026-07-01T00:00:00.000Z" }],
      ["the job is past its expiry", { syndicationAllowed: true, expiresAt: "2026-11-01T00:00:00.000Z" }],
    ])("keeps the page out of search indexes, links followable, when %s", async (_label, change) => {
      mockFetchPublicJob.mockResolvedValue({ ...job, ...change });

      const metadata = await generateMetadata(props("abc"));

      expect(metadata.robots).toEqual({ index: false, follow: true });
      expect(metadata.title).toBe("React Developer at Acme");
    });
  });

  it("returns non-indexable metadata when the job does not exist", async () => {
    mockFetchPublicJob.mockResolvedValue(null);

    const metadata = await generateMetadata(props("missing"));

    expect(metadata.title).toBe("Job not found");
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it.each([429, 503])("returns a generic non-indexable title when the jobs API answers %s", async (status) => {
    mockFetchPublicJob.mockRejectedValue(new PublicJobsRequestError(status, null, "/jsearch/abc"));

    await expect(generateMetadata(props("abc"))).resolves.toEqual({
      title: "Job details",
      robots: { index: false, follow: false },
    });
  });

  it.each([
    ["a network failure", new TypeError("fetch failed")],
    ["a timeout", new DOMException("The operation was aborted due to timeout", "TimeoutError")],
    ["a missing API URL", new Error("NEXT_PUBLIC_API_URL is not set")],
  ])("returns the same generic non-indexable title on %s", async (_label, error) => {
    mockFetchPublicJob.mockRejectedValue(error);

    await expect(generateMetadata(props("abc"))).resolves.toEqual({
      title: "Job details",
      robots: { index: false, follow: false },
    });
  });

  it("rethrows Next.js control-flow errors", async () => {
    let controlFlowError: unknown;
    try {
      notFound();
    } catch (error) {
      controlFlowError = error;
    }
    mockFetchPublicJob.mockRejectedValue(controlFlowError);

    await expect(generateMetadata(props("abc"))).rejects.toBe(controlFlowError);
  });
});

describe("JobDetailPage", () => {
  it("calls notFound() when fetchPublicJob returns null", async () => {
    mockFetchPublicJob.mockResolvedValue(null);

    await expect(JobDetailPage(props("missing"))).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
  });

  it("renders the job from the decoded id", async () => {
    mockFetchPublicJob.mockResolvedValue(job);

    render(await JobDetailPage(props("abc%2Fdef%3D%3D")));

    expect(mockFetchPublicJob).toHaveBeenCalledWith("jsearch", "abc/def==");
    expect(screen.getByRole("heading", { level: 1, name: "React Developer" })).toBeInTheDocument();
  });

  it("says to try again in a minute on a 429, with a link back to the board", async () => {
    mockFetchPublicJob.mockRejectedValue(new PublicJobsRequestError(429, null, "/jsearch/abc"));

    render(await JobDetailPage(props("abc")));

    expect(screen.getByRole("heading", { name: "Too many requests right now" })).toBeInTheDocument();
    expect(screen.getByText("Please try again in a minute.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to jobs" })).toHaveAttribute("href", "/jobs");
  });

  it("leaves any other failure to the error page", async () => {
    const error = new PublicJobsRequestError(503, null, "/jsearch/abc");
    mockFetchPublicJob.mockRejectedValue(error);

    await expect(JobDetailPage(props("abc"))).rejects.toBe(error);
  });
});

describe("JobDetailClient", () => {
  it("renders the full description as text, never as HTML", () => {
    const { container } = render(<JobDetailClient job={job} />);

    expect(screen.getByText(/Line one <b>not bold<\/b>/)).toBeInTheDocument();
    expect(container.querySelector("b")).toBeNull();
  });

  it("shows company, location, employment type and salary, and never the provider name", () => {
    const { container } = render(<JobDetailClient job={{ ...job, sourceTags: ["jsearch", "fixture"] }} />);

    expect(screen.getByText("Acme · Berlin")).toBeInTheDocument();
    // A full-time job gets no job type chip, only the key fact.
    expect(screen.getByText("Full-time", { selector: "dd" })).toBeInTheDocument();
    // In the chip row and in the key facts.
    expect(screen.getAllByText("$90K - $120K/yr")).toHaveLength(2);
    expect(container).not.toHaveTextContent(/jsearch|fixture|via /i);
  });

  it("opens the apply link in a new tab without referrer or opener", () => {
    render(<JobDetailClient job={job} />);

    const apply = screen.getByRole("link", { name: /Apply on employer site/ });
    expect(apply).toHaveAttribute("href", "https://acme.example/jobs/1");
    expect(apply).toHaveAttribute("target", "_blank");
    expect(apply).toHaveAttribute("rel", "nofollow noopener noreferrer");
  });

  it("links the profile match CTA to sign-up with a return to Jobs For You", () => {
    render(<JobDetailClient job={job} />);

    expect(
      screen.getByRole("heading", { name: "See how your profile matches" })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign up free" })).toHaveAttribute(
      "href",
      "/auth/login?screen_hint=signup&returnTo=/dashboard/jobs-for-you"
    );
  });

  it("links to the provider's job page as View on Himalayas, with the data credit under it", () => {
    render(<JobDetailClient job={himalayasJob} />);

    const view = screen.getByRole("link", { name: /View on Himalayas/ });
    expect(view).toHaveAttribute("href", himalayasJob.attribution?.url);
    expect(view).toHaveAttribute("target", "_blank");
    // Credited links stay followable and keep the referrer.
    expect(view).toHaveAttribute("rel", "noopener");
    expect(screen.queryByRole("link", { name: /Apply on employer site/ })).not.toBeInTheDocument();
    expect(screen.getByText("Job data from Himalayas")).toBeInTheDocument();
  });

  it("shows a salary per its posted period", () => {
    render(<JobDetailClient job={{ ...job, salaryMin: 52_000, salaryMax: 62_400, salaryCurrency: "USD", salaryPeriod: "hour" }} />);

    expect(screen.getAllByText("$25 - $30/hour")).toHaveLength(2);
  });

  it("shows no data credit for a posting without attribution", () => {
    render(<JobDetailClient job={job} />);

    expect(screen.queryByText(/Job data from/)).not.toBeInTheDocument();
  });

  it("notes a description that is only the source's short excerpt, and only then", () => {
    const { unmount } = render(<JobDetailClient job={{ ...job, descriptionComplete: false }} />);
    expect(screen.getByText("Short description: open the posting for full details")).toBeInTheDocument();
    unmount();

    render(<JobDetailClient job={{ ...job, descriptionComplete: true }} />);
    expect(screen.queryByText(/Short description/)).not.toBeInTheDocument();
  });

  it.each([
    ["missing", ""],
    ["javascript:", "javascript:alert(1)"],
    ["ms-msdt:", "ms-msdt:/id PCWDiagnostic /skip force"],
    ["relative", "/jobs/apply"],
  ])("renders no apply link for a %s URL", (_label, url) => {
    render(<JobDetailClient job={{ ...job, url }} />);

    expect(screen.queryByRole("link", { name: /Apply on employer site/ })).not.toBeInTheDocument();
    expect(screen.getByText(/This listing has no apply link/)).toBeInTheDocument();
  });
});
