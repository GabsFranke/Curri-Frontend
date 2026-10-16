"use client";

import React from "react";
import { Tab, Tabs } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import LockIcon from "@mui/icons-material/Lock";
import type { FeedCounts, FeedView } from "@/types/jobs.types";
import { useJobsAccess, type LockedFeature } from "../context/JobsAccessContext";

export interface StatusViewTabsProps {
  view: FeedView;
  /** `FeedResponse.counts` (independent of filters and view); labels show no numbers while unknown. */
  counts?: FeedCounts;
  onChange: (view: FeedView) => void;
  /** Id of the job list the tabs filter (`aria-controls`); give it `aria-labelledby={statusViewTabId(view)}`. */
  controlsId?: string;
  sx?: SxProps<Theme>;
}

const withCount = (label: string, count: number | undefined) =>
  count === undefined ? label : `${label} (${count})`;

/** Id of a status view's tab; the controlled list is labelled by the selected one. */
export const statusViewTabId = (view: FeedView) => `jobs-status-tab-${view}`;

/** The feature behind each view a visitor of the public board cannot open. */
const LOCKED_VIEWS: Partial<Record<FeedView, LockedFeature>> = { saved: "save", applied: "applied", hidden: "hide" };

/**
 * All / Saved / Applied / Hidden status views of the job inbox, with their
 * counts. For a visitor of the public board only All opens: the others show
 * a lock and open the sign-up prompt that names them.
 */
export default function StatusViewTabs({ view, counts, onChange, controlsId, sx }: StatusViewTabsProps) {
  const { guest, requestAccess } = useJobsAccess();
  const lockedFeature = (value: FeedView) => (guest ? LOCKED_VIEWS[value] : undefined);
  const options: Array<{ value: FeedView; label: string }> = [
    { value: "all", label: counts && counts.new > 0 ? `All (${counts.new} new)` : "All" },
    { value: "saved", label: withCount("Saved", counts?.saved) },
    { value: "applied", label: withCount("Applied", counts?.applied) },
    { value: "hidden", label: withCount("Hidden", counts?.hidden) },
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
      allowScrollButtonsMobile
      aria-label="Job status"
      sx={[{ minHeight: 40 }, ...(Array.isArray(sx) ? sx : [sx])]}
    >
      {options.map((option) => {
        const locked = lockedFeature(option.value) !== undefined;
        return (
          <Tab
            key={option.value}
            value={option.value}
            label={option.label}
            id={statusViewTabId(option.value)}
            aria-controls={controlsId}
            aria-haspopup={locked ? "dialog" : undefined}
            icon={locked ? <LockIcon aria-hidden sx={{ fontSize: 14 }} /> : undefined}
            iconPosition="end"
            sx={{ minHeight: 40, textTransform: "none" }}
          />
        );
      })}
    </Tabs>
  );
}
