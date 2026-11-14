import type { Metadata } from "next";
import { notFound, unstable_rethrow } from "next/navigation";
import ScheduleIcon from "@mui/icons-material/Schedule";
import type { JobListing } from "@/types/jobs.types";
import EmptyState from "@/components/ui/EmptyState";
import { NARROW, PublicContainer } from "@/components/public";
import { PublicJobsRequestError, fetchPublicJob } from "@/lib/jobs/publicJobsServer";
import { decodeJobIdParam, getPublicJobPath, isIndexableJob } from "@/lib/jobs/jobUtils";
import { defaultLocaleAlternates, localePath } from "@/lib/i18n/seo";
import JobDetailClient from "./JobDetailClient";

interface JobDetailPageProps {
  params: Promise<{ locale: string; source: string; jobId: string }>;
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
  let job: JobListing | null;
  try {
    job = await fetchPublicJob(ref.source, ref.jobId);
  } catch (error) {
    // Any failure (a non-OK answer, a network error, a timeout): the page shows
    // the message or its error page; the title stays generic, never indexed.
    // A rejected metadata would render no title and no robots tag at all.
    unstable_rethrow(error);
    return { title: "Job details", robots: { index: false, follow: false } };
  }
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
    // One URL for the job in every locale.
    alternates: defaultLocaleAlternates(getPublicJobPath(ref)),
    // Indexed (the root's robots) when the source allows it, the description
    // is complete and the job is not "May be closed"; otherwise kept out,
    // links still followable.
    ...(isIndexableJob(job, Date.now()) ? {} : { robots: { index: false, follow: true } }),
  };
}

/**
 * Public job detail. Its breadcrumb and, for an indexable job, JobPosting
 * JSON-LD are rendered by the root `@structured` slot. A rate-limited read
 * (429) shows a short message with a way back to the board; any other
 * failure reaches `error.tsx`.
 */
export default async function JobDetailPage({ params }: JobDetailPageProps) {
  const { locale } = await params;
  const ref = await readJobRef(params);
  let job: JobListing | null;
  try {
    job = await fetchPublicJob(ref.source, ref.jobId);
  } catch (error) {
    if (!(error instanceof PublicJobsRequestError && error.status === 429)) throw error;
    return (
      <PublicContainer sx={{ pt: 8, pb: 12, [NARROW]: { pt: 5, pb: 8 } }}>
        <EmptyState
          icon={<ScheduleIcon />}
          title="Too many requests right now"
          description="Please try again in a minute."
          action={{ label: "Back to jobs", href: localePath(locale, "/jobs") }}
        />
      </PublicContainer>
    );
  }
  if (!job) notFound();
  return <JobDetailClient job={job} />;
}
