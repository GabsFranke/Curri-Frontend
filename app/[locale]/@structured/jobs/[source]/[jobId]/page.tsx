import { Fragment } from "react";
import { unstable_rethrow } from "next/navigation";
import type { JobListing } from "@/types/jobs.types";
import { fetchPublicJob } from "@/lib/jobs/publicJobsServer";
import {
  buildJobPostingJsonLd,
  decodeJobIdParam,
  getPublicJobPath,
  serializeJsonLd,
} from "@/lib/jobs/jobUtils";
import { jobBreadcrumb } from "@/app/[locale]/jobs/boardSeo";
import { SITE_URL } from "@/app/[locale]/jobs/jobsRoutes";
import JsonLdScript from "../../../JsonLdScript";

interface JobDetailStructuredDataProps {
  params: Promise<{ source: string; jobId: string }>;
}

/**
 * schema.org JobPosting and BreadcrumbList (Home > Jobs > the job's title)
 * for `/jobs/[source]/[jobId]`, rendered by the root layout's `@structured`
 * slot. `fetchPublicJob` is React-cached, so this shares the detail page's
 * backend call. The JobPosting only for an indexable job with every
 * property Google requires (`buildJobPostingJsonLd`); the breadcrumb always.
 */
export default async function JobDetailStructuredData({ params }: JobDetailStructuredDataProps) {
  const { source, jobId: rawJobId } = await params;
  const jobId = decodeJobIdParam(rawJobId);

  let job: JobListing | null;
  try {
    job = await fetchPublicJob(source, jobId);
  } catch (error) {
    // The detail page hits the same error and reports it; the JSON-LD is optional.
    unstable_rethrow(error);
    return null;
  }
  if (!job) return null;

  const canonicalUrl = `${SITE_URL}${getPublicJobPath({ source, jobId })}`;
  const jobPosting = buildJobPostingJsonLd(job, canonicalUrl, Date.now());
  // Job text is third-party: serializeJsonLd escapes every `<`, so it cannot close the tag.
  return (
    <Fragment key={canonicalUrl}>
      {jobPosting && <JsonLdScript json={serializeJsonLd(jobPosting)} />}
      <JsonLdScript json={serializeJsonLd(jobBreadcrumb(job.title, canonicalUrl))} />
    </Fragment>
  );
}
