"use client";

import { useTranslations } from "next-intl";
import { Tab, Tabs } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import type { FeedCounts, FeedView } from "@/types/jobs.types";
import { useJobsAccess, type LockedFeature } from "../context/JobsAccessContext";
import { LockedTab } from "./LockedControls";

export interface StatusViewTabsProps {
  view: FeedView;
  /** `FeedResponse.counts` (independent of filters and view); labels show no numbers while unknown. */
  counts?: FeedCounts;
  onChange: (view: FeedView) => void;
  /** Id of the job list the tabs filter (`aria-controls`); give it `aria-labelledby={statusViewTabId(view)}`. */
  controlsId?: string;
  sx?: SxProps<Theme>;
}

/** Id of a status view's tab; the controlled list is labelled by the selected one. */
export const statusViewTabId = (view: FeedView) => `jobs-status-tab-${view}`;

/** The feature behind each view a visitor of the public board cannot open. */
const LOCKED_VIEWS: Partial<Record<FeedView, LockedFeature>> = { saved: "save", applied: "applied", hidden: "hide" };

/**
 * All / Saved / Applied / Hidden status views of the job inbox, with their
 * counts. For a visitor of the public board only All opens: the others show
 * a lock and a tooltip (`LockedTab`) and open the sign-up prompt that names
 * them.
 */
export default function StatusViewTabs({ view, counts, onChange, controlsId, sx }: StatusViewTabsProps) {
  const t = useTranslations("jobsForYou");
  const { guest, requestAccess } = useJobsAccess();
  const lockedFeature = (value: FeedView) => (guest ? LOCKED_VIEWS[value] : undefined);
  const options: Array<{ value: FeedView; label: string }> = [
    { value: "all", label: counts && counts.new > 0 ? t("statusViewTabs.allNew", { count: counts.new }) : t("statusViewTabs.all") },
    { value: "saved", label: counts?.saved === undefined ? t("statusViewTabs.saved") : t("statusViewTabs.savedCount", { count: counts.saved }) },
    {
      value: "applied",
      label: counts?.applied === undefined ? t("statusViewTabs.applied") : t("statusViewTabs.appliedCount", { count: counts.applied }),
    },
    {
      value: "hidden",
      label: counts?.hidden === undefined ? t("statusViewTabs.hidden") : t("statusViewTabs.hiddenCount", { count: counts.hidden }),
    },
  ];

  return (
    <Tabs
      value={view}
      onChange={(_event, next: FeedView) => {
        const feature = lockedFeature(next);
        if (feature) requestAccess(feature);
        else onChange(next);
      }}
      variant="scrollable"
      aria-label={t("statusViewTabs.label")}
      sx={[{ minHeight: 40 }, ...(Array.isArray(sx) ? sx : [sx])]}
    >
      {options.map((option) => {
        const feature = lockedFeature(option.value);
        const tabProps = {
          value: option.value,
          label: option.label,
          id: statusViewTabId(option.value),
          "aria-controls": controlsId,
          sx: { minHeight: 40, textTransform: "none" } as const,
        };
        return feature ? (
          <LockedTab key={option.value} feature={feature} {...tabProps} />
        ) : (
          <Tab key={option.value} {...tabProps} />
        );
      })}
    </Tabs>
  );
}
