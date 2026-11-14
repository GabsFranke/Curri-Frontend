import { getJobsErrorCode, getJobsErrorMessage } from "@/lib/jobs/jobUtils";
import { englishText, type JobsText } from "@/lib/jobs/jobsText";
import { englishJobsT, type JobsT } from "../jobsT";

/** Why building the searches failed, in our words (a failed AI call is a 503: the generic text). */
export function describeBuildError(error: unknown, t: JobsT = englishJobsT, text: JobsText = englishText): string {
  // A build refused because a build or a suggestion is already running (409 MATCH_IN_PROGRESS).
  if (getJobsErrorCode(error) === "MATCH_IN_PROGRESS") return t("buildMessages.busy");
  return getJobsErrorMessage(error, t("buildMessages.failed"), text);
}
