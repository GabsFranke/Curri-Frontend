"use client";

import React, { useEffect, useId, useState } from "react";
import { Box, Button, CircularProgress, Tooltip, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import RefreshIcon from "@mui/icons-material/Refresh";
import { formatUpdatedAgo } from "@/lib/jobs/jobUtils";

/** How often "Updated ..." is recomputed while no `now` is passed. */
export const UPDATED_AGO_TICK_MS = 60_000;

const visuallyHiddenSx = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: "1px",
  width: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
} as const;

export interface ActionBarProps {
  /** Jobs in the current view and filters; null while unknown. */
  total: number | null;
  /** Finish time of the latest completed search run ("Updated ..."); nothing is shown without one. */
  updatedAt?: string | null;
  /** Runs the search draft again (reuses fresh provider results). */
  onRefresh: () => void;
  /** True while a search run is active. */
  refreshing?: boolean;
  /** Disables Refresh, e.g. while the draft has no queries. */
  refreshDisabled?: boolean;
  /** Why Refresh is disabled (e.g. no Location yet): its tooltip and accessible description. */
  refreshHint?: string;
  /** Usually the `ScoreMatchesButton`. */
  scoreAction?: React.ReactNode;
  /** Reference time for "Updated ...", defaults to now (refreshed every `UPDATED_AGO_TICK_MS`). */
  now?: Date;
  sx?: SxProps<Theme>;
}

/** Results header (D3): "71 jobs · Updated 5 minutes ago" on the left, Refresh and the score action on the right. */
export default function ActionBar({
  total,
  updatedAt,
  onRefresh,
  refreshing = false,
  refreshDisabled = false,
  refreshHint,
  scoreAction,
  now,
  sx,
}: ActionBarProps) {
  const refreshHintId = useId();
  const [tick, setTick] = useState(() => new Date());
  useEffect(() => {
    if (now) return;
    const timer = setInterval(() => setTick(new Date()), UPDATED_AGO_TICK_MS);
    return () => clearInterval(timer);
  }, [now]);
  const updatedAgo = formatUpdatedAgo(updatedAt, now ?? tick);

  const refreshButton = (
    <Button
      variant="outlined"
      onClick={onRefresh}
      disabled={refreshing || refreshDisabled}
      aria-describedby={refreshHint ? refreshHintId : undefined}
      startIcon={refreshing ? <CircularProgress size={16} /> : <RefreshIcon />}
    >
      Refresh
    </Button>
  );

  return (
    <Box
      sx={[
        {
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Typography variant="body2" color="text.secondary" component="p">
        <Box component="span" aria-live="polite" sx={{ fontWeight: 500 }}>
          {total === null ? "Loading jobs..." : `${total} ${total === 1 ? "job" : "jobs"}`}
        </Box>
        {updatedAgo && (
          <>
            <Box component="span" aria-hidden sx={{ mx: 0.75 }}>
              ·
            </Box>
            <span>{`Updated ${updatedAgo}`}</span>
          </>
        )}
      </Typography>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>
        {refreshHint ? (
          <>
            {/* A disabled button gets no pointer events: the tooltip sits on a wrapper. */}
            <Tooltip title={refreshHint} describeChild>
              <span>{refreshButton}</span>
            </Tooltip>
            <Box component="span" id={refreshHintId} sx={visuallyHiddenSx}>
              {refreshHint}
            </Box>
          </>
        ) : (
          refreshButton
        )}
        {scoreAction}
      </Box>
    </Box>
  );
}
