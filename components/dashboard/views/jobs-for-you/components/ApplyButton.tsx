"use client";

import React, { useState } from "react";
import { Button, Tooltip } from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import type { JobListing } from "@/types/jobs.types";
import ApplyDialog from "./ApplyDialog";

export interface ApplyButtonProps {
  job: JobListing;
  /** Opens the Tailor CV dialog (offered when the user has no CV to track the application on). */
  onRequestTailor?: () => void;
}

/** Only http(s) links are opened; the URL comes from a third-party provider. */
function isHttpUrl(url: string): boolean {
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Opens the posting in a new tab, then asks whether to track the application.
 * `window.open` runs synchronously in the click handler so popup blockers allow it.
 */
export default function ApplyButton({ job, onRequestTailor }: ApplyButtonProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const canApply = isHttpUrl(job.url);

  const handleClick = () => {
    window.open(job.url, "_blank", "noopener,noreferrer");
    setDialogOpen(true);
  };

  return (
    <>
      <Tooltip title={canApply ? "Open the job posting" : "No application link for this job"}>
        <span>
          <Button
            size="small"
            variant="outlined"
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
        job={job}
        onClose={() => setDialogOpen(false)}
        onRequestTailor={onRequestTailor}
      />
    </>
  );
}
