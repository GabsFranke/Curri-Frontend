import type { LockedFeature } from "../context/JobsAccessContext";
import { englishJobsT, type JobsT } from "../jobsT";

/** What the sign-up prompt of a locked feature says: its title, and one line under it. */
export interface LockedFeatureCopy {
  title: string;
  line: string;
  /** The feature's name in its controls' tooltips, when the title does not fit them; the title otherwise. */
  tooltip?: string;
}

/** The features whose controls' tooltips name them differently from the prompt's title (`locked.<feature>.tooltip`). */
const TOOLTIP_FEATURES = ["score", "autoScore", "suggest", "savedSearches"] as const;

/** The prompt's words per feature, in plain words (no AI or provider names): `locked.<feature>` of the messages. */
export function lockedFeatureCopy(feature: LockedFeature, t: JobsT = englishJobsT): LockedFeatureCopy {
  return {
    title: t(`locked.${feature}.title`),
    line: t(`locked.${feature}.line`),
    // The tooltip is also on "Score jobs" (score) and on the Saved searches tab (savedSearches).
    tooltip: isTooltipFeature(feature) ? t(`locked.${feature}.tooltip`) : undefined,
  };
}

const isTooltipFeature = (feature: LockedFeature): feature is (typeof TOOLTIP_FEATURES)[number] =>
  (TOOLTIP_FEATURES as readonly string[]).includes(feature);

/** The tooltip of a feature's locked controls: what it does, and that it is free with an account. */
export function lockedTooltip(feature: LockedFeature, t: JobsT = englishJobsT): string {
  const { title, tooltip } = lockedFeatureCopy(feature, t);
  return t("locked.freeWithAccount", { feature: tooltip ?? title });
}

const FEATURES: readonly LockedFeature[] = [
  "match",
  "score",
  "autoScore",
  "suggest",
  "tailor",
  "chat",
  "save",
  "hide",
  "viewed",
  "applied",
  "savedSearches",
];

/** The English copy of every feature, for the tests and callers with no translator. */
export const LOCKED_FEATURES = Object.fromEntries(
  FEATURES.map((feature) => [feature, lockedFeatureCopy(feature)])
) as Record<LockedFeature, LockedFeatureCopy>;
