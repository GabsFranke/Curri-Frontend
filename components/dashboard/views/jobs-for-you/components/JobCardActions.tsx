"use client";

import React, { useEffect, useState } from "react";
import { Box, Button, IconButton, Tooltip } from "@mui/material";
import BookmarkIcon from "@mui/icons-material/Bookmark";
import BookmarkBorderIcon from "@mui/icons-material/BookmarkBorder";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import type { JobListing } from "@/types/jobs.types";
import { useSnackbar } from "@/hooks/useSnackbar";
import { getJobsErrorMessage } from "@/lib/jobs/jobUtils";

export interface JobCardActionsProps {
  job: JobListing;
  isSaved: boolean;
  /** Persists the bookmark. Reject on failure: the button rolls back and shows the error. */
  onToggleSave: (job: JobListing, nextSaved: boolean) => Promise<void>;
  /** Optimistic "Not interested" removal (and its undo). Omitted in the Saved Jobs tab. */
  onHide?: (job: JobListing) => void;
}

/** Action row rendered in the `actions` slot of a dashboard `JobCard`. */
export default function JobCardActions({
  job,
  isSaved,
  onToggleSave,
  onHide,
}: JobCardActionsProps): React.JSX.Element {
  const { showSnackbar } = useSnackbar();
  const [saved, setSaved] = useState(isSaved);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSaved(isSaved);
  }, [isSaved]);

  const handleToggleSave = async () => {
    const previous = saved;
    const next = !previous;
    setSaved(next);
    setSaving(true);
    try {
      await onToggleSave(job, next);
    } catch (error) {
      setSaved(previous);
      showSnackbar(
        getJobsErrorMessage(error, next ? "Could not save this job." : "Could not remove this saved job."),
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleApply = () => {
    window.open(job.url, "_blank", "noopener,noreferrer");
  };

  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, width: "100%" }}>
      <Button
        size="small"
        variant="outlined"
        endIcon={<OpenInNewIcon fontSize="small" />}
        onClick={handleApply}
        disabled={job.url === ""}
      >
        Apply
      </Button>
      <Box sx={{ flexGrow: 1 }} />
      <Tooltip title={saved ? "Remove from saved jobs" : "Save job"}>
        <span>
          <IconButton
            size="small"
            onClick={handleToggleSave}
            disabled={saving}
            aria-pressed={saved}
            aria-label={saved ? "Remove from saved jobs" : "Save job"}
            color={saved ? "primary" : "default"}
          >
            {saved ? <BookmarkIcon fontSize="small" /> : <BookmarkBorderIcon fontSize="small" />}
          </IconButton>
        </span>
      </Tooltip>
      {onHide && (
        <Tooltip title="Not interested">
          <IconButton size="small" onClick={() => onHide(job)} aria-label="Not interested">
            <VisibilityOffOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </Box>
  );
}
