import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { render } from "@testing-library/react";
import { notFound } from "next/navigation";
import type { JobListing } from "@/types/jobs.types";
import { fetchPublicJob } from "@/lib/jobs/publicJobsServer";
import JobDetailStructuredData from "../jobs/[source]/[jobId]/page";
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
// The provider reads the request's messages on the server; the layout's markup does not depend on it.
jest.mock("next-intl", () => {
  const actual = jest.requireActual("next-intl");
  const messages = jest.requireActual("../../../../messages/en").default;
  return {
    ...actual,
    useLocale: () => "en",
    useTranslations: (namespace?: string) => actual.createTranslator({ locale: "en", messages, namespace }),
    NextIntlClientProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  };
});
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
  params: Promise.resolve({ locale: "en", source: "jsearch", jobId }),
});

/** The markup's JSON-LD scripts' payloads, in order; the markup holds nothing else. */
function jsonLdPayloads(html: string): string[] {
  const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  expect(scripts.map(([script]) => script).join("")).toBe(html);
  return scripts.map(([, payload]) => payload);
}

async function renderSlot(jobId: string): Promise<string> {
  const element = await JobDetailStructuredData(props(jobId));
  return element ? renderToStaticMarkup(element) : "";
}

/** The `@type` of each JSON-LD script the slot renders for `jobId`. */
const renderedTypes = async (jobId: string) =>
  jsonLdPayloads(await renderSlot(jobId)).map((payload) => JSON.parse(payload)["@type"]);

describe("@structured job detail slot", () => {
  it("renders the breadcrumb JSON-LD with every < escaped", async () => {
    mockFetchPublicJob.mockResolvedValue(job);

    const html = await renderSlot("abc%2Fdef%3D%3D");

    expect(mockFetchPublicJob).toHaveBeenCalledWith("jsearch", "abc/def==");
    const payloads = jsonLdPayloads(html);
    expect(payloads).toHaveLength(1);
    // The only "<" in the markup belong to the outer tag pair.
    expect(payloads[0]).not.toContain("<");
    expect(payloads[0]).toContain("\\u003c/script>");
    expect(JSON.parse(payloads[0]).itemListElement[2].name).toBe(job.title);
  });

  it("renders the job's breadcrumb: Home > Jobs > the job's title", async () => {
    mockFetchPublicJob.mockResolvedValue({ ...job, title: "React Developer" });

    const payloads = jsonLdPayloads(await renderSlot("abc%2Fdef%3D%3D"));

    expect(payloads).toHaveLength(1);
    expect(JSON.parse(payloads[0])).toEqual({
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

  describe("JobPosting", () => {
    // 38 days after the fixture's postedDate: not "May be closed".
    const NOW = Date.parse("2026-11-08T12:00:00.000Z");
    let dateNow: jest.SpyInstance<number, []>;
    const indexable: JobListing = {
      ...job,
      title: "React Developer",
      description: `Great role. ${BREAKOUT} Build the services our customers rely on, every week.`,
      syndicationAllowed: true,
      descriptionComplete: true,
      remoteScope: "restricted",
      locationRestrictions: ["DE"],
    };

    beforeEach(() => {
      dateNow = jest.spyOn(Date, "now").mockReturnValue(NOW);
    });

    afterEach(() => {
      dateNow.mockRestore();
    });

    it("renders a JobPosting, then the breadcrumb, for an indexable job, with every < escaped", async () => {
      mockFetchPublicJob.mockResolvedValue(indexable);

      const payloads = jsonLdPayloads(await renderSlot("abc%2Fdef%3D%3D"));

      expect(payloads.map((payload) => JSON.parse(payload)["@type"])).toEqual(["JobPosting", "BreadcrumbList"]);
      expect(payloads[0]).not.toContain("<");
      expect(JSON.parse(payloads[0])).toMatchObject({
        title: "React Developer",
        hiringOrganization: { "@type": "Organization", name: "Acme" },
        jobLocationType: "TELECOMMUTE",
        applicantLocationRequirements: [{ "@type": "Country", name: "Germany" }],
        url: "https://curri-ai.com/jobs/jsearch/abc%2Fdef%3D%3D",
      });
      // The description is HTML: the third-party "<" arrive entity-escaped.
      expect(JSON.parse(payloads[0]).description).toBe(
        "Great role. &lt;/script&gt;&lt;script&gt;alert(1)&lt;/script&gt; Build the services our customers rely on, every week."
      );
    });

    it.each<[string, Partial<JobListing>]>([
      ["syndication is not allowed", { syndicationAllowed: false }],
      ["syndication is not stated", { syndicationAllowed: undefined }],
      ["the description is an excerpt", { descriptionComplete: false }],
      ["the job is past its expiry", { expiresAt: "2026-11-01T00:00:00.000Z" }],
      ["a remote job lists no country", { remoteScope: "worldwide", locationRestrictions: [] }],
    ])("renders only the breadcrumb when %s", async (_label, change) => {
      mockFetchPublicJob.mockResolvedValue({ ...indexable, ...change });

      expect(await renderedTypes("abc")).toEqual(["BreadcrumbList"]);
    });
  });

  it("renders nothing when the job does not exist", async () => {
    mockFetchPublicJob.mockResolvedValue(null);

    await expect(JobDetailStructuredData(props("missing"))).resolves.toBeNull();
  });

  it("renders nothing when the backend fails (the page reports the error)", async () => {
    mockFetchPublicJob.mockRejectedValue(new Error("503"));

    await expect(JobDetailStructuredData(props("abc"))).resolves.toBeNull();
  });

  it("rethrows Next.js control-flow errors", async () => {
    let controlFlowError: unknown;
    try {
      notFound();
    } catch (error) {
      controlFlowError = error;
    }
    mockFetchPublicJob.mockRejectedValue(controlFlowError);

    await expect(JobDetailStructuredData(props("abc"))).rejects.toBe(controlFlowError);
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
    // The site emits no JobPosting anywhere.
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
  const params = Promise.resolve({ locale: "en" });

  it("renders the slot inside body, after and outside RootLayoutClient", async () => {
    const html = renderToStaticMarkup(
      await RootLayout({ structured: <script type="application/ld+json">{"{}"}</script>, params, children: <p>page</p> })
    );

    expect(html).toContain(
      '<div data-testid="root-layout-client"><p>page</p></div><script type="application/ld+json">{}</script></body>'
    );
  });

  it("renders existing routes unchanged when the slot is empty", async () => {
    const html = renderToStaticMarkup(await RootLayout({ structured: null, params, children: <p>page</p> }));

    expect(html).toContain('<div data-testid="root-layout-client"><p>page</p></div></body>');
  });

  it("sets the page's language from the locale", async () => {
    const html = renderToStaticMarkup(await RootLayout({ structured: null, params, children: <p>page</p> }));

    expect(html).toMatch(/^<html lang="en"/);
  });

  it("answers 404 for a locale the site does not serve", async () => {
    await expect(
      RootLayout({ structured: null, params: Promise.resolve({ locale: "xx" }), children: <p>page</p> })
    ).rejects.toThrow();
  });
});
