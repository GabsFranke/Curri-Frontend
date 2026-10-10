"use client";

import React, { useState } from "react";
import { Button, Tooltip } from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { isHttpUrl } from "@/lib/jobs/jobUtils";
import type { FeedItem } from "@/types/jobs.types";
import ApplyDialog, { type ApplyDialogProps } from "./ApplyDialog";

export interface ApplyButtonProps {
  item: FeedItem;
  /** Opens the Tailor CV dialog (offered when the user has no CV to track the application on). */
  onRequestTailor?: () => void;
  onApplied?: ApplyDialogProps["onApplied"];
  /** "contained" where Apply is the primary action (the drawer); text by default (cards). */
  variant?: "text" | "contained";
}

/**
 * Opens the posting in a new tab, then asks whether to track the application
 * (a `CvApplication` plus the job's `applied` state).
 * Only http(s) links are opened; the URL comes from a third-party provider.
 * `window.open` runs synchronously in the click handler so popup blockers allow it.
 */
export default function ApplyButton({ item, onRequestTailor, onApplied, variant = "text" }: ApplyButtonProps) {
  const { job } = item;
  const [dialogOpen, setDialogOpen] = useState(false);
  const canApply = isHttpUrl(job.url);

  const handleClick = () => {
    if (!canApply) return;
    window.open(job.url, "_blank", "noopener,noreferrer");
    setDialogOpen(true);
  };

  return (
    <>
      <Tooltip title={canApply ? "Open the job posting" : "No application link for this job"}>
        <span>
          <Button
            size="small"
            variant={variant}
            endIcon={<OpenInNewIcon fontSize="small" />}
            onClick={handleClick}
            disabled={!canApply}
          >
            Apply
          </Button>
        </span>
      </Tooltip>
      <ApplyDialog
        open={dialogOpen}
        item={item}
        onClose={() => setDialogOpen(false)}
        onRequestTailor={onRequestTailor}
        onApplied={onApplied}
      />
    </>
  );
}
