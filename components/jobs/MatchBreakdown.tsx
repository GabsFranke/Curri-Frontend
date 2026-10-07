"use client";

import React, { useId, useState } from "react";
import { Box, Button, Collapse, LinearProgress, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import type { MatchBreakdownItem } from "@/types/jobs.types";

export interface MatchBreakdownProps {
  /** `JobMatchScore.breakdown`: the 5 weighted components in contract order. */
  breakdown: MatchBreakdownItem[];
  defaultExpanded?: boolean;
  sx?: SxProps<Theme>;
}

/** Points to at most one decimal, without a trailing ".0". */
const formatPoints = (points: number): string => String(Math.round(points * 10) / 10);

/**
 * Expandable score breakdown: one row per component with its points out of
 * `maxPoints` (must-have 50, nice-to-have 15, experience 15, domain 10, role fit 10).
 */
export default function MatchBreakdown({
  breakdown,
  defaultExpanded = false,
  sx,
}: MatchBreakdownProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const regionId = useId();

  if (breakdown.length === 0) return null;

  return (
    <Box sx={Array.isArray(sx) ? sx : [sx]}>
      <Button
        size="small"
        onClick={() => setExpanded((open) => !open)}
        aria-expanded={expanded}
        aria-controls={regionId}
        endIcon={
          <ExpandMoreIcon
            sx={{
              transform: expanded ? "rotate(180deg)" : "none",
              transition: "transform 0.2s ease",
            }}
          />
        }
        sx={{ px: 0.5, ml: -0.5 }}
      >
        {expanded ? "Hide score breakdown" : "Show score breakdown"}
      </Button>
      <Collapse in={expanded} id={regionId}>
        <Box
          component="ul"
          aria-label="Match score breakdown"
          sx={{ listStyle: "none", p: 0, m: 0, mt: 1, display: "grid", gap: 1 }}
        >
          {breakdown.map((item) => {
            const points = formatPoints(item.points);
            const percent =
              item.maxPoints > 0
                ? Math.min(100, Math.max(0, (item.points / item.maxPoints) * 100))
                : 0;
            return (
              <li key={item.key}>
                <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, mb: 0.25 }}>
                  <Typography variant="caption">{item.label}</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 600 }}>
                    {`${points}/${item.maxPoints} pts`}
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={percent}
                  aria-label={item.label}
                  aria-valuetext={`${points} of ${item.maxPoints} points`}
                  sx={{ height: 4, borderRadius: 2 }}
                />
              </li>
            );
          })}
        </Box>
      </Collapse>
    </Box>
  );
}
