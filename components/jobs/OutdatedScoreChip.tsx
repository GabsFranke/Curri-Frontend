"use client";

import React from "react";
import { Chip, Tooltip } from "@mui/material";
import UpdateOutlinedIcon from "@mui/icons-material/UpdateOutlined";
import { OUTDATED_REASON_TEXT } from "@/lib/jobs/jobUtils";
import type { ScoreOutdatedReason } from "@/types/jobs.types";

export interface OutdatedScoreChipProps {
  /** Why the score may be outdated; null when the server does not say. */
  reason: ScoreOutdatedReason | null | undefined;
}

/** A chip with a tooltip is focusable and sits above a card's stretched title link, so it receives hover. */
const tooltipChipSx = { position: "relative", zIndex: 1 } as const;

/**
 * "Score may be outdated", with why as its tooltip (the chip's accessible
 * description, reachable by keyboard): the profile changed, the
 * description changed, or an earlier version scored it.
 */
export default function OutdatedScoreChip({ reason }: OutdatedScoreChipProps) {
  const why = reason ? OUTDATED_REASON_TEXT[reason] : null;
  const chip = (
    <Chip
      size="small"
      variant="outlined"
      color="warning"
      icon={<UpdateOutlinedIcon />}
      label="Score may be outdated"
      tabIndex={why ? 0 : undefined}
      sx={why ? tooltipChipSx : undefined}
    />
  );
  return why ? (
    <Tooltip title={why} describeChild arrow>
      {chip}
    </Tooltip>
  ) : (
    chip
  );
}
