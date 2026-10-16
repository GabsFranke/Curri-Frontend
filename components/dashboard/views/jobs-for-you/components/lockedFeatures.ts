import type { LockedFeature } from "../context/JobsAccessContext";

/** What the sign-up prompt of a locked feature says: its title, and one line under it. */
export interface LockedFeatureCopy {
  title: string;
  line: string;
  /** The feature's name in its controls' tooltips, when the title does not fit them; the title otherwise. */
  tooltip?: string;
}

/** The prompt's words per feature, in plain words (no AI or provider names). */
export const LOCKED_FEATURES: Record<LockedFeature, LockedFeatureCopy> = {
  match: {
    title: "See how well you match",
    line: "Sign up free to check jobs against your profile and see which skills you have and which you are missing.",
  },
  score: {
    title: "Check this job against your profile",
    line: "Sign up free to see how well this job fits you.",
    // Also on "Score jobs", for the whole list.
    tooltip: "Score jobs against your profile",
  },
  autoScore: {
    title: "Check new jobs for you",
    line: "Sign up free and Curri checks the best new jobs of each search against your profile.",
    tooltip: "Auto-score new jobs against your profile",
  },
  suggest: {
    title: "Get search ideas",
    line: "Sign up free and Curri suggests job titles that fit your profile.",
    tooltip: "Get search ideas that fit your profile",
  },
  tailor: {
    title: "Tailor your CV to this job",
    line: "Sign up free to make a copy of your CV that fits this job.",
  },
  chat: {
    title: "Ask Curri about this job",
    line: "Sign up free to talk this job through with Curri.",
  },
  save: {
    title: "Save jobs for later",
    line: "Sign up free to keep the jobs you like in one list.",
  },
  hide: {
    title: "Hide jobs you do not want",
    line: "Sign up free to hide jobs so they stop showing up.",
  },
  viewed: {
    title: "Hide jobs you have already seen",
    line: "Sign up free to keep track of the jobs you opened and hide them from your list.",
  },
  applied: {
    title: "Keep track of your applications",
    line: "Sign up free to record where you applied and with which CV.",
  },
  savedSearches: {
    title: "Save this search",
    line: "Sign up free to save searches and run them again in one click.",
    // Also on the Saved searches tab.
    tooltip: "Save searches and run them again",
  },
};

/** The tooltip of a feature's locked controls: what it does, and that it is free with an account. */
export function lockedTooltip(feature: LockedFeature): string {
  const { title, tooltip } = LOCKED_FEATURES[feature];
  return `${tooltip ?? title}. Free with an account.`;
}
