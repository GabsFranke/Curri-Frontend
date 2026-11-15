"use client";

import { Chip, Tooltip } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import { formatPostedDate, getAgeBucket } from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";
import { useHydrated } from "@/hooks/useHydrated";

export interface AgeBadgeProps {
  /** ISO 8601 posting date (`JobListing.postedDate`). */
  postedDate: string;
  /** Reference time, defaults to now. Pass a fixed value for deterministic rendering. */
  now?: Date;
  sx?: SxProps<Theme>;
}

/**
 * A chip with a tooltip is focusable, so keyboard users reach the tooltip,
 * and sits above a card's stretched title link, so it receives hover.
 */
const tooltipChipSx = { position: "relative", zIndex: 1 } as const;

/**
 * Posting age chip, e.g. "3d ago" or "Today" (D6), with the full posted date
 * in its tooltip (the chip's accessible description): green under 7 days,
 * amber 7 to 20 days, red 21 days or more (`getAgeBucket`). Renders nothing
 * for an invalid date.
 */
export default function AgeBadge({ postedDate, now, sx }: AgeBadgeProps) {
  // The server's time zone and clock are not the browser's: until hydrated
  // the chip shows the UTC date in a neutral colour, then the relative age.
  const hydrated = useHydrated();
  const text = useJobsText();
  const at = now ?? (hydrated ? new Date() : null);
  const bucket = at ? getAgeBucket(postedDate, at, text) : null;
  const posted = formatPostedDate(postedDate, hydrated ? undefined : "UTC", text);
  if (!posted) return null;
  return (
    <Tooltip title={posted} describeChild arrow>
      <Chip
        size="small"
        variant="outlined"
        color={bucket?.color ?? "default"}
        icon={<AccessTimeIcon />}
        label={<time dateTime={postedDate}>{bucket?.label ?? posted}</time>}
        tabIndex={0}
        data-age={bucket?.color}
        sx={[tooltipChipSx, ...(Array.isArray(sx) ? sx : [sx])]}
      />
    </Tooltip>
  );
}
