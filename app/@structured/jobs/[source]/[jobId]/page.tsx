import { unstable_rethrow } from "next/navigation";
import type { JobListing } from "@/types/jobs.types";
import { fetchPublicJob } from "@/lib/jobs/publicJobsServer";
import {
  buildJobPostingJsonLd,
  decodeJobIdParam,
  getPublicJobPath,
  serializeJsonLd,
} from "@/lib/jobs/jobUtils";
import { SITE_URL } from "@/app/jobs/jobsRoutes";
import JsonLdScript from "../../../JsonLdScript";

interface JobPostingStructuredDataProps {
  params: Promise<{ source: string; jobId: string }>;
}

/**
 * schema.org JobPosting for `/jobs/[source]/[jobId]`, rendered by the root
 * layout outside `RootLayoutClient` so it is in the server HTML (ThemeRegistry
 * renders nothing before mount). `fetchPublicJob` is React-cached, so this
 * shares the detail page's backend call. Nothing for a posting with
 * `syndicationAllowed === false`.
 */
export default async function JobPostingStructuredData({ params }: JobPostingStructuredDataProps) {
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
  // A provider that does not allow syndication (L4) must not reach job search engines.
  if (!job || job.syndicationAllowed === false) return null;

  const canonicalUrl = `${SITE_URL}${getPublicJobPath({ source, jobId })}`;
  // Job text is third-party: serializeJsonLd escapes every `<`, so it cannot close the tag.
  return (
    <JsonLdScript
      key={canonicalUrl}
      json={serializeJsonLd(buildJobPostingJsonLd(job, canonicalUrl))}
    />
  );
}
