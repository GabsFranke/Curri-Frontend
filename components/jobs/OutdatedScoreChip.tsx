"use client";

import { Chip, Tooltip } from "@mui/material";
import UpdateOutlinedIcon from "@mui/icons-material/UpdateOutlined";
import { useJobsText } from "@/lib/jobs/useJobsText";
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
  const { t } = useJobsText();
  const why = reason ? t(`outdatedReason.${reason}`) : null;
  const chip = (
    <Chip
      size="small"
      variant="outlined"
      color="warning"
      icon={<UpdateOutlinedIcon />}
      label={t("outdatedChip")}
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
