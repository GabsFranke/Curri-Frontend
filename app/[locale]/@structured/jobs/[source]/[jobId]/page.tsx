import { Fragment } from "react";
import { unstable_rethrow } from "next/navigation";
import { getTranslations } from "next-intl/server";
import type { JobListing } from "@/types/jobs.types";
import { fetchPublicJob } from "@/lib/jobs/publicJobsServer";
import {
  buildJobPostingJsonLd,
  decodeJobIdParam,
  getPublicJobPath,
  serializeJsonLd,
} from "@/lib/jobs/jobUtils";
import { jobBreadcrumb } from "@/app/[locale]/jobs/boardSeo";
import { localizedUrl } from "@/lib/i18n/seo";
import { routing } from "@/i18n/routing";
import JsonLdScript from "../../../JsonLdScript";

interface JobDetailStructuredDataProps {
  params: Promise<{ locale: string; source: string; jobId: string }>;
}

/**
 * schema.org JobPosting and BreadcrumbList (Home > Jobs > the job's title)
 * for `/jobs/[source]/[jobId]`, rendered by the root layout's `@structured`
 * slot. `fetchPublicJob` is React-cached, so this shares the detail page's
 * backend call. The JobPosting only for an indexable job with every
 * property Google requires (`buildJobPostingJsonLd`); the breadcrumb always.
 */
export default async function JobDetailStructuredData({ params }: JobDetailStructuredDataProps) {
  const { locale, source, jobId: rawJobId } = await params;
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

  const text = { t: await getTranslations({ locale, namespace: "jobs" }), locale };
  // One URL for the job in every locale: the default locale's.
  const canonicalUrl = localizedUrl(routing.defaultLocale, getPublicJobPath({ source, jobId }));
  const jobPosting = buildJobPostingJsonLd(job, canonicalUrl, Date.now());
  // Job text is third-party: serializeJsonLd escapes every `<`, so it cannot close the tag.
  return (
    <Fragment key={canonicalUrl}>
      {jobPosting && <JsonLdScript json={serializeJsonLd(jobPosting)} />}
      <JsonLdScript json={serializeJsonLd(jobBreadcrumb(job.title, canonicalUrl, locale, text))} />
    </Fragment>
  );
}
