import { getJobsErrorCode, getJobsErrorMessage } from "@/lib/jobs/jobUtils";

/** A failed "Build from my profile". */
export const BUILD_FAILED_MESSAGE = "Could not build searches from your profile.";

/** A build refused because a build or a suggestion is already running (409 MATCH_IN_PROGRESS): the server's words. */
export const BUILD_BUSY_MESSAGE =
  "A query suggestion or build is already running for this account. Wait for it to finish.";

/** Why building the searches failed, in our words (a failed AI call is a 503: the generic text). */
export function describeBuildError(error: unknown): string {
  if (getJobsErrorCode(error) === "MATCH_IN_PROGRESS") return BUILD_BUSY_MESSAGE;
  return getJobsErrorMessage(error, BUILD_FAILED_MESSAGE);
}

/** A profile build that returned no searches. */
export const NO_PROFILE_SEARCHES_MESSAGE =
  "We could not build searches from your profile yet. Add job titles or skills to your profile, or add searches yourself.";
