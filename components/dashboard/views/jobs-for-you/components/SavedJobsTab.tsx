"use client";

import React from "react";
import { Alert } from "@mui/material";
import BookmarkBorderIcon from "@mui/icons-material/BookmarkBorder";
import { EmptyState, JobCard, JobCardGrid } from "@/components/jobs";
import { jobKey } from "@/lib/jobs/jobUtils";
import type { JobListing, SavedJob } from "@/types/jobs.types";

export interface SavedJobsTabProps {
  savedJobs: SavedJob[];
  isLoading: boolean;
  error?: unknown;
  /** Card actions for a saved job (Tailor, Apply, Save toggle; no Hide). */
  renderActions: (job: JobListing) => React.ReactNode;
  onOpenJob: (job: JobListing) => void;
  isSeen: (job: JobListing) => boolean;
}

/** Bookmarked job snapshots with their stored match. */
export default function SavedJobsTab({
  savedJobs,
  isLoading,
  error,
  renderActions,
  onOpenJob,
  isSeen,
}: SavedJobsTabProps) {
  if (error && savedJobs.length === 0) {
    return <Alert severity="error">Could not load your saved jobs.</Alert>;
  }

  if (!isLoading && savedJobs.length === 0) {
    return (
      <EmptyState
        icon={<BookmarkBorderIcon />}
        title="No saved jobs yet"
        message="Bookmark jobs from your search results to keep them here."
      />
    );
  }

  return (
    <JobCardGrid loading={isLoading} skeletonCount={4} aria-label="Saved jobs">
      {savedJobs.map((saved) => (
        <JobCard
          key={jobKey(saved)}
          job={saved.job}
          match={saved.match}
          seen={isSeen(saved.job)}
          onClick={onOpenJob}
          actions={renderActions(saved.job)}
        />
      ))}
    </JobCardGrid>
  );
}
