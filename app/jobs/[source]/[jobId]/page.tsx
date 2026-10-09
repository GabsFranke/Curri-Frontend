import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { fetchPublicJob } from "@/lib/jobs/publicJobsServer";
import { decodeJobIdParam, getPublicJobPath } from "@/lib/jobs/jobUtils";
import JobDetailClient from "./JobDetailClient";

interface JobDetailPageProps {
  params: Promise<{ source: string; jobId: string }>;
}

const META_DESCRIPTION_LENGTH = 160;

/** Route params to the job ref; `jobId` may arrive percent-encoded (JSearch ids contain `=` and `/`). */
async function readJobRef(params: JobDetailPageProps["params"]) {
  const { source, jobId } = await params;
  return { source, jobId: decodeJobIdParam(jobId) };
}

function toMetaDescription(text: string): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > META_DESCRIPTION_LENGTH
    ? `${flat.slice(0, META_DESCRIPTION_LENGTH - 3).trimEnd()}...`
    : flat;
}

export async function generateMetadata({ params }: JobDetailPageProps): Promise<Metadata> {
  const ref = await readJobRef(params);
  const job = await fetchPublicJob(ref.source, ref.jobId);
  if (!job) {
    // The response is a 200 soft 404 (ThemeRegistry renders nothing on the
    // server, so Next never sees the page's notFound() before the shell is
    // sent). Keep the not-found page out of the index.
    return { title: "Job not found", robots: { index: false, follow: false } };
  }
  const title = job.company ? `${job.title} at ${job.company}` : job.title;
  return {
    title,
    description: toMetaDescription(job.description) || `${title}. Apply on the employer's site.`,
    alternates: { canonical: getPublicJobPath(ref) },
    // The provider does not allow syndication (L4): keep the page out of search indexes.
    ...(job.syndicationAllowed === false ? { robots: { index: false } } : {}),
  };
}

/**
 * Public job detail. The JobPosting JSON-LD is rendered by the root
 * `@structured` slot (left out for postings whose provider does not allow
 * syndication).
 */
export default async function JobDetailPage({ params }: JobDetailPageProps) {
  const ref = await readJobRef(params);
  const job = await fetchPublicJob(ref.source, ref.jobId);
  if (!job) notFound();
  return <JobDetailClient job={job} />;
}
