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
    // The response is a 200 soft 404 (the page renders inside
    // app/jobs/loading.tsx's Suspense boundary, after the shell is sent).
    // Keep the not-found page out of the index.
    return { title: "Job not found", robots: { index: false, follow: false } };
  }
  const title = job.company ? `${job.title} at ${job.company}` : job.title;
  return {
    title,
    description: toMetaDescription(job.description) || `${title}. Apply on the employer's site.`,
    alternates: { canonical: getPublicJobPath(ref) },
    // Job pages are never indexed, whatever the provider's syndicationAllowed;
    // links from them stay followable.
    robots: { index: false, follow: true },
  };
}

/**
 * Public job detail. Its breadcrumb JSON-LD is rendered by the root
 * `@structured` slot; there is no JobPosting JSON-LD.
 */
export default async function JobDetailPage({ params }: JobDetailPageProps) {
  const ref = await readJobRef(params);
  const job = await fetchPublicJob(ref.source, ref.jobId);
  if (!job) notFound();
  return <JobDetailClient job={job} />;
}
