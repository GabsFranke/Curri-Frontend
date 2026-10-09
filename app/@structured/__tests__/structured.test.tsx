import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { notFound } from "next/navigation";
import type { JobListing } from "@/types/jobs.types";
import { fetchPublicJob } from "@/lib/jobs/publicJobsServer";
import JobPostingStructuredData from "../jobs/[source]/[jobId]/page";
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

async function renderSlot(jobId: string): Promise<string> {
  const element = await JobPostingStructuredData(props(jobId));
  return element ? renderToStaticMarkup(element) : "";
}

describe("@structured JobPosting slot", () => {
  it("renders the JobPosting JSON-LD with every < escaped", async () => {
    mockFetchPublicJob.mockResolvedValue(job);

    const html = await renderSlot("abc%2Fdef%3D%3D");

    expect(mockFetchPublicJob).toHaveBeenCalledWith("jsearch", "abc/def==");
    const match = html.match(/^<script type="application\/ld\+json">([\s\S]*)<\/script>$/);
    expect(match).not.toBeNull();
    const payload = match![1];
    // The only "<" in the markup belong to the outer tag pair.
    expect(payload).not.toContain("<");
    expect(payload).toContain("\\u003c/script>");

    const jsonLd = JSON.parse(payload);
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

  it("renders no JobPosting for a posting whose provider does not allow syndication", async () => {
    mockFetchPublicJob.mockResolvedValue({ ...job, source: "himalayas", syndicationAllowed: false });

    await expect(JobPostingStructuredData(props("abc"))).resolves.toBeNull();
  });

  it("still renders the JobPosting when syndication is allowed", async () => {
    mockFetchPublicJob.mockResolvedValue({ ...job, syndicationAllowed: true });

    expect(await renderSlot("abc")).toMatch(/^<script type="application\/ld\+json">/);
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
