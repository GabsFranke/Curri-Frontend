"use client";

import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useAskCurri } from "@/hooks/useAskCurri";
import type { SavedGap } from "./useSavedGaps";

export interface GapsPanelProps {
  gaps: SavedGap[];
  id: string;
}

/** Rows shown before "Show all". */
const FIRST_ROWS = 5;

const jobsText = (gap: SavedGap) => {
  const names = gap.jobs.map((job) => [job.title, job.company].filter(Boolean).join(" at ")).filter(Boolean);
  return names.join(", ");
};

/**
 * Requirements the user's saved jobs ask for and their profile does not
 * meet, from the stored match scores, must-haves first. Ask Curri sends a
 * request to help cover one.
 */
export default function GapsPanel({ gaps, id }: GapsPanelProps) {
  const askCurri = useAskCurri();
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? gaps : gaps.slice(0, FIRST_ROWS);

  // Fewer gaps after a refresh: back to the short list.
  useEffect(() => {
    if (gaps.length <= FIRST_ROWS) setShowAll(false);
  }, [gaps.length]);

  return (
    <Box
      component="section"
      id={id}
      aria-labelledby={`${id}-title`}
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        gap: 1.25,
        px: 2,
        py: 1.75,
        border: 1,
        borderColor: "divider",
        borderRadius: `${theme.tokens.radius.lg}px`,
        bgcolor: "background.paper",
        scrollMarginTop: 16,
      })}
    >
      <Box sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 1, flexWrap: "wrap" }}>
        <Typography id={`${id}-title`} variant="subtitle2" component="h2">
          Asked for by jobs you saved, missing from your profile
        </Typography>
        <Typography variant="caption" color="text.secondary">
          From your match scores
        </Typography>
      </Box>
      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
        {shown.map((gap) => (
          <Box
            component="li"
            key={gap.text}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.25,
              flexWrap: "wrap",
              py: 1.25,
              borderTop: 1,
              borderColor: "divider",
              "&:first-of-type": { borderTop: 0, pt: 0 },
            }}
          >
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
                {gap.text}
              </Typography>
              <Typography variant="caption" color="text.secondary" component="p" sx={{ overflowWrap: "anywhere" }}>
                <Box component="span" sx={{ color: gap.kind === "must" ? "text.primary" : "text.secondary" }}>
                  {gap.kind === "must" ? "Must-have" : "Nice to have"}
                </Box>
                {" · "}
                <Box component="span" sx={(theme) => ({ fontFamily: theme.tokens.font.mono })}>
                  {gap.count}
                </Box>{" "}
                {gap.count === 1 ? "saved job" : "saved jobs"}
                {jobsText(gap) && `: ${jobsText(gap)}`}
              </Typography>
            </Box>
            <Button
              size="small"
              variant="outlined"
              color="inherit"
              aria-label={`Ask Curri about ${gap.text}`}
              onClick={() => askCurri(`Help me cover this requirement from my saved jobs in my profile: "${gap.text}"`)}
            >
              Ask Curri
            </Button>
          </Box>
        ))}
      </Box>
      {gaps.length > FIRST_ROWS && (
        <Button size="small" variant="text" color="inherit" onClick={() => setShowAll((all) => !all)} sx={{ alignSelf: "flex-start", color: "text.secondary" }}>
          {showAll ? "Show fewer" : `Show all ${gaps.length}`}
        </Button>
      )}
    </Box>
  );
}
