"use client";

import React from "react";
import { Box, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";

export interface ActionBarProps {
  /** Jobs in the current view and filters; null while unknown. */
  total: number | null;
  /** Usually the `ScoreMatchesButton`. */
  scoreAction?: React.ReactNode;
  sx?: SxProps<Theme>;
}

/**
 * Results header (D3, A7): "71 jobs" on the left and the score action on the
 * right. The search runs from the search bar, which also says when it last ran.
 */
export default function ActionBar({ total, scoreAction, sx }: ActionBarProps) {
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
      </Typography>
      {scoreAction && <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>{scoreAction}</Box>}
    </Box>
  );
}
