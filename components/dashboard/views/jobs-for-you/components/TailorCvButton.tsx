"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@mui/material";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import type { FeedItem, TailorCvResponse } from "@/types/jobs.types";
import TailorCvDialog from "./TailorCvDialog";

export interface TailorCvButtonProps {
  item: FeedItem;
  /** Controlled dialog state, so another action (Apply) can open it. Uncontrolled when omitted. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onTailored?: (result: TailorCvResponse) => void;
}

/**
 * "Tailor CV" button that opens the `TailorCvDialog` for this job. Once the job
 * has a tailored CV, the primary action opens that CV and a secondary
 * "New CV" (named "Tailor a new CV") opens the dialog with `forceNew`.
 */
export default function TailorCvButton({ item, open, onOpenChange, onTailored }: TailorCvButtonProps) {
  const router = useRouter();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open ?? internalOpen;
  const { tailoredCvId } = item.state;

  const setOpen = (next: boolean) => {
    if (open === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  };

  return (
    <>
      {tailoredCvId ? (
        <>
          <Button
            size="small"
            variant="outlined"
            startIcon={<DescriptionOutlinedIcon fontSize="small" />}
            onClick={() => router.push(`/dashboard/my-cvs/${tailoredCvId}`)}
          >
            Open tailored CV
          </Button>
          <Button
            size="small"
            variant="text"
            startIcon={<AutoAwesomeOutlinedIcon fontSize="small" />}
            onClick={() => setOpen(true)}
            aria-label="Tailor a new CV"
          >
            New CV
          </Button>
        </>
      ) : (
        <Button
          size="small"
          variant="outlined"
          startIcon={<AutoAwesomeOutlinedIcon fontSize="small" />}
          onClick={() => setOpen(true)}
        >
          Tailor CV
        </Button>
      )}
      <TailorCvDialog
        open={isOpen}
        item={item}
        forceNew={tailoredCvId !== null}
        onClose={() => setOpen(false)}
        onTailored={onTailored}
      />
    </>
  );
}
