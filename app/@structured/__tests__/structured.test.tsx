import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { notFound } from "next/navigation";
import type { JobListing } from "@/types/jobs.types";
import { fetchPublicJob } from "@/lib/jobs/publicJobsServer";
import JobPostingStructuredData from "../jobs/[source]/[jobId]/page";
import JobBoardStructuredData from "../jobs/page";
import StructuredDataDefault from "../default";
import JsonLdScript from "../JsonLdScript";
import RootLayout from "../../layout";

let mockPathname = "/jobs/jsearch/abc%2Fdef%3D%3D";
jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  usePathname: () => mockPathname,
}));
jest.mock("@/lib/jobs/publicJobsServer", () => ({ fetchPublicJob: jest.fn() }));
jest.mock("../../RootLayoutClient", () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="root-layout-client">{children}</div>
  ),
}));

const mockFetchPublicJob = fetchPublicJob as jest.Mock;

const BREAKOUT = "</script><script>alert(1)</script>";

const job: JobListing = {
  id: "abc/def==",
  source: "jsearch",
  title: `Dev ${BREAKOUT}`,
  company: "Acme",
  description: `Great role. ${BREAKOUT} <!-- comment`,
  url: "https://acme.example/jobs/1",
  location: "Berlin",
  isRemote: true,
  employmentType: "FULLTIME",
  salaryMin: 90000,
  salaryMax: 120000,
  salaryCurrency: "USD",
  postedDate: "2026-10-01T00:00:00.000Z",
};

const props = (jobId: string) => ({
  params: Promise.resolve({ source: "jsearch", jobId }),
});

/** The markup's JSON-LD scripts' payloads, in order; the markup holds nothing else. */
function jsonLdPayloads(html: string): string[] {
  const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  expect(scripts.map(([script]) => script).join("")).toBe(html);
  return scripts.map(([, payload]) => payload);
}

async function renderSlot(jobId: string): Promise<string> {
  const element = await JobPostingStructuredData(props(jobId));
  return element ? renderToStaticMarkup(element) : "";
}

/** The `@type` of each JSON-LD script the slot renders for `jobId`. */
const renderedTypes = async (jobId: string) =>
  jsonLdPayloads(await renderSlot(jobId)).map((payload) => JSON.parse(payload)["@type"]);

describe("@structured JobPosting slot", () => {
  it("renders the JobPosting JSON-LD with every < escaped", async () => {
    mockFetchPublicJob.mockResolvedValue(job);

    const html = await renderSlot("abc%2Fdef%3D%3D");

    expect(mockFetchPublicJob).toHaveBeenCalledWith("jsearch", "abc/def==");
    const payloads = jsonLdPayloads(html);
    for (const payload of payloads) {
      // The only "<" in the markup belong to the outer tag pairs.
      expect(payload).not.toContain("<");
      expect(payload).toContain("\\u003c/script>");
    }

    const jsonLd = JSON.parse(payloads[0]);
    expect(jsonLd).toMatchObject({
      "@context": "https://schema.org",
      "@type": "JobPosting",
      title: job.title,
      description: job.description,
      datePosted: job.postedDate,
      hiringOrganization: { "@type": "Organization", name: "Acme" },
      employmentType: "FULL_TIME",
      jobLocation: { "@type": "Place", address: "Berlin" },
      jobLocationType: "TELECOMMUTE",
      baseSalary: {
        "@type": "MonetaryAmount",
        currency: "USD",
        value: { "@type": "QuantitativeValue", unitText: "YEAR", minValue: 90000, maxValue: 120000 },
      },
      url: "https://curri-ai.com/jobs/jsearch/abc%2Fdef%3D%3D",
    });
  });

  it("adds the job's breadcrumb after it: Home > Jobs > the job's title", async () => {
    mockFetchPublicJob.mockResolvedValue({ ...job, title: "React Developer" });

    const payloads = jsonLdPayloads(await renderSlot("abc%2Fdef%3D%3D"));

    expect(payloads).toHaveLength(2);
    expect(JSON.parse(payloads[1])).toEqual({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: "https://curri-ai.com" },
        { "@type": "ListItem", position: 2, name: "Jobs", item: "https://curri-ai.com/jobs" },
        {
          "@type": "ListItem",
          position: 3,
          name: "React Developer",
          item: "https://curri-ai.com/jobs/jsearch/abc%2Fdef%3D%3D",
        },
      ],
    });
  });

  it("renders no JobPosting, only the breadcrumb, for a posting whose provider does not allow syndication", async () => {
    mockFetchPublicJob.mockResolvedValue({ ...job, source: "himalayas", syndicationAllowed: false });

    expect(await renderedTypes("abc")).toEqual(["BreadcrumbList"]);
  });

  it("still renders the JobPosting when syndication is allowed", async () => {
    mockFetchPublicJob.mockResolvedValue({ ...job, syndicationAllowed: true });

    expect(await renderedTypes("abc")).toEqual(["JobPosting", "BreadcrumbList"]);
  });

  it("renders nothing when the job does not exist", async () => {
    mockFetchPublicJob.mockResolvedValue(null);

    await expect(JobPostingStructuredData(props("missing"))).resolves.toBeNull();
  });

  it("renders nothing when the backend fails (the page reports the error)", async () => {
    mockFetchPublicJob.mockRejectedValue(new Error("503"));

    await expect(JobPostingStructuredData(props("abc"))).resolves.toBeNull();
  });

  it("rethrows Next.js control-flow errors", async () => {
    let controlFlowError: unknown;
    try {
      notFound();
    } catch (error) {
      controlFlowError = error;
    }
    mockFetchPublicJob.mockRejectedValue(controlFlowError);

    await expect(JobPostingStructuredData(props("abc"))).rejects.toBe(controlFlowError);
  });

  it("renders nothing by default on every other route", () => {
    expect(StructuredDataDefault()).toBeNull();
  });
});

describe("@structured job board slot", () => {
  it("describes /jobs as a CollectionPage of the site with its breadcrumb, and no JobPosting", () => {
    mockPathname = "/jobs";

    const payloads = jsonLdPayloads(renderToStaticMarkup(<JobBoardStructuredData />)).map((payload) =>
      JSON.parse(payload)
    );

    expect(payloads).toEqual([
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Free Job Board: Browse the Latest Jobs",
        description:
          "Browse the newest jobs from company job boards and job sites. Filter by remote work, salary and seniority. " +
          "Sign up free to see how well you match each job.",
        url: "https://curri-ai.com/jobs",
        isPartOf: { "@type": "WebSite", name: "Curri", url: "https://curri-ai.com" },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://curri-ai.com" },
          { "@type": "ListItem", position: 2, name: "Jobs", item: "https://curri-ai.com/jobs" },
        ],
      },
    ]);
    // Job postings belong on each job's own page, never on a list of jobs.
    expect(JSON.stringify(payloads)).not.toContain("JobPosting");
  });
});

describe("JsonLdScript", () => {
  const JSON_LD = '{"@type":"JobPosting"}';
  const jsonLdScript = (container: HTMLElement) =>
    container.querySelector('script[type="application/ld+json"]');

  it("drops the script after client navigation away and restores it on return", () => {
    mockPathname = "/jobs/jsearch/abc";
    const { container, rerender } = render(<JsonLdScript json={JSON_LD} />);
    expect(jsonLdScript(container)?.textContent).toBe(JSON_LD);

    // The slot keeps this tree mounted on routes without their own @structured page.
    mockPathname = "/pricing";
    rerender(<JsonLdScript json={JSON_LD} />);
    expect(jsonLdScript(container)).toBeNull();

    mockPathname = "/jobs/jsearch/abc";
    rerender(<JsonLdScript json={JSON_LD} />);
    expect(jsonLdScript(container)?.textContent).toBe(JSON_LD);
  });
});

describe("RootLayout structured slot", () => {
  it("renders the slot inside body, after and outside RootLayoutClient", () => {
    const html = renderToStaticMarkup(
      <RootLayout structured={<script type="application/ld+json">{"{}"}</script>}>
        <p>page</p>
      </RootLayout>
    );

    expect(html).toContain(
      '<div data-testid="root-layout-client"><p>page</p></div><script type="application/ld+json">{}</script></body>'
    );
  });

  it("renders existing routes unchanged when the slot is empty", () => {
    const html = renderToStaticMarkup(
      <RootLayout structured={null}>
        <p>page</p>
      </RootLayout>
    );

    expect(html).toContain('<div data-testid="root-layout-client"><p>page</p></div></body>');
  });
});
