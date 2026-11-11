"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { thinScrollbarSx } from "@/components/jobs/JobsDialog";
import { CARD_WIDTH } from "./sizes";

/** One row of cards that scrolls sideways inside itself, so the page never does. */
export default function TemplateScrollRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box
      role="region"
      aria-label={label}
      // Focusable so the keyboard can scroll it.
      tabIndex={0}
      sx={[
        (theme) => ({
          display: "flex",
          gap: 2,
          overflowX: "auto",
          pb: 1.5,
          "& > *": { flex: "none", width: CARD_WIDTH },
          "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 3 },
        }),
        thinScrollbarSx,
      ]}
    >
      {children}
    </Box>
  );
}
