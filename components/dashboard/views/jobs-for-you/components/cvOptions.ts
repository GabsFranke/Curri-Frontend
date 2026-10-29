import type { FeedItem, JobListing } from "@/types/jobs.types";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";

/** Menu of the jobs CV and template selects: the jobs paper look (D2, D3). */
export const JOBS_SELECT_MENU_PROPS = { slotProps: { paper: { sx: jobsPaperSx } } } as const;

/**
 * The CV to preselect for a job: the one tailored for it (`state.tailoredCvId`),
 * else a CV whose `job_post_url` is the job's URL, else none ("").
 */
export function getPreferredCvId(
  cvs: CvMetadata[] | undefined,
  item: Pick<FeedItem, "job" | "state">
): string {
  if (!cvs || cvs.length === 0) return "";
  const { tailoredCvId } = item.state;
  if (tailoredCvId && cvs.some((cv) => cv.id === tailoredCvId)) return tailoredCvId;
  if (!item.job.url) return "";
  return cvs.find((cv) => cv.job_post_url === item.job.url)?.id ?? "";
}

export const getCvLabel = (cv: CvMetadata): string => cv.cv_name?.trim() || "Untitled CV";

/**
 * "Senior Engineer at Acme", or what is known of it, else "Tailored CV": the
 * name a tailored CV gets when the user names none (the backend's default).
 */
export const describeJob = (job: Pick<JobListing, "title" | "company">): string =>
  [job.title, job.company].filter(Boolean).join(" at ") || "Tailored CV";
