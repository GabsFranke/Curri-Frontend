/**
 * The page's score refreshes (Jobs scoring v3, 3.4), by reason, for the page
 * load. Module level, not per mount: leaving the Jobs view and coming back
 * never starts a refresh again, not even one the server refused. A sign-out
 * goes through Auth0's pages, so the next user starts with a fresh page.
 *
 * Dependency-free on purpose: the profile API helpers clear the profile step
 * after a save (`forgetProfileScoreRefresh`), without pulling in the jobs UI.
 */
import type { RefreshableOutdatedReason } from "@/types/jobs.types";

/**
 * Where a reason's refresh stands: its start is on its way, its run is
 * followed (`seen` once the queue listed it), or it is over (ended, refused,
 * or a lost answer with no run in the re-read queue).
 */
export type RefreshStep =
  | { status: "starting" }
  | { status: "running"; runId: string; seen: boolean }
  | { status: "done" };

/** The refreshes of this page load, by reason; changed in place. */
export const refreshSteps: Partial<Record<RefreshableOutdatedReason, RefreshStep>> = {};

/** Forgets every refresh of this page load (tests mount the view many times in one page). */
export function resetScoreRefreshes(): void {
  delete refreshSteps.scorer;
  delete refreshSteps.profile;
}

/**
 * The profile changed (a save of an active item): its scores go outdated
 * again, so the profile refresh may run once more in this page load. The
 * older scorer's step stays: a profile edit does not make it worth retrying.
 */
export function forgetProfileScoreRefresh(): void {
  delete refreshSteps.profile;
}
