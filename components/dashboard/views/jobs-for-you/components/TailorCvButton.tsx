"use client";

import React, { useState } from "react";
import { Button } from "@mui/material";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import type { JobListing, TailorCvResponse } from "@/types/jobs.types";
import TailorCvDialog from "./TailorCvDialog";

export interface TailorCvButtonProps {
  job: JobListing;
  /** Controlled dialog state, so another action (Apply) can open it. Uncontrolled when omitted. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onTailored?: (result: TailorCvResponse) => void;
}

/** "Tailor CV" button that opens the `TailorCvDialog` for this job. */
export default function TailorCvButton({ job, open, onOpenChange, onTailored }: TailorCvButtonProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;

  const setOpen = (next: boolean) => {
    if (open === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };

  return (
    <>
      <Button
        size="small"
        variant="contained"
        startIcon={<AutoAwesomeOutlinedIcon fontSize="small" />}
        onClick={() => setOpen(true)}
      >
        Tailor CV
      </Button>
      <TailorCvDialog open={isOpen} job={job} onClose={() => setOpen(false)} onTailored={onTailored} />
    </>
  );
}
