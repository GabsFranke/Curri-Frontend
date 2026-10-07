"use client";

import React, { useState } from "react";
import { Box } from "@mui/material";
import type { JobListing } from "@/types/jobs.types";
import ApplyButton from "./ApplyButton";
import HideButton from "./HideButton";
import SaveJobButton from "./SaveJobButton";
import TailorCvButton from "./TailorCvButton";

export interface JobCardActionsProps {
  job: JobListing;
  isSaved: boolean;
  /** Persists the bookmark. Reject on failure: the button rolls back and shows the error. */
  onToggleSave: (job: JobListing, nextSaved: boolean) => Promise<void>;
  /** Optimistic "Not interested" removal (and its undo). Omitted in the Saved Jobs tab. */
  onHide?: (job: JobListing) => void;
}

/** Action row rendered in the `actions` slot of a dashboard `JobCard`: Tailor CV, Apply, Save, Not interested. */
export default function JobCardActions({
  job,
  isSaved,
  onToggleSave,
  onHide,
}: JobCardActionsProps): React.JSX.Element {
  // Lifted so the Apply dialog can open the Tailor dialog when the user has no CV yet.
  const [tailorOpen, setTailorOpen] = useState(false);

  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1, width: "100%" }}>
      <TailorCvButton job={job} open={tailorOpen} onOpenChange={setTailorOpen} />
      <ApplyButton job={job} onRequestTailor={() => setTailorOpen(true)} />
      <Box sx={{ flexGrow: 1 }} />
      <SaveJobButton job={job} isSaved={isSaved} onToggleSave={onToggleSave} />
      {onHide && <HideButton job={job} onHide={onHide} />}
    </Box>
  );
}
