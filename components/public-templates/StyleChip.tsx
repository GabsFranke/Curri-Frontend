"use client";

import Box from "@mui/material/Box";
import { focusRing } from "@/components/public";

export interface StyleChipProps {
  name: string;
  /** How many templates use it, in the mono font; left out for All. */
  count?: number;
  selected: boolean;
  onClick: () => void;
}

/** A pill that filters the gallery by one style: single choice, so it is a toggle button. */
export default function StyleChip({ name, count, selected, onClick }: StyleChipProps) {
  return (
    <Box
      component="button"
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      sx={(theme) => ({
        typography: "body2",
        display: "inline-flex",
        alignItems: "baseline",
        gap: 1,
        px: 1.75,
        py: 0.75,
        fontWeight: 500,
        fontFamily: "inherit",
        cursor: "pointer",
        color: selected ? "primary.text" : "text.primary",
        border: 1,
        borderColor: selected ? "primary.line" : "divider",
        borderRadius: `${theme.tokens.radius.pill}px`,
        bgcolor: selected ? "primary.soft" : "background.paper",
        transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        "&:hover": { borderColor: theme.palette.primary.line },
        "&:focus-visible": focusRing(theme),
        "& > span": { typography: "caption", fontFamily: theme.tokens.font.mono, color: selected ? "primary.text" : "text.secondary" },
      })}
    >
      {name}
      {count !== undefined && <span>{count}</span>}
    </Box>
  );
}
