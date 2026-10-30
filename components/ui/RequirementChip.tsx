"use client";

import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";

export type RequirementStatus = "met" | "partial" | "missing";

const STATUS_TEXT: Record<RequirementStatus, string> = {
  met: "Met",
  partial: "Partly met",
  missing: "Missing",
};

const markSx = (status: RequirementStatus) => (theme: Theme) => {
  const base = {
    position: "relative" as const,
    width: 14,
    height: 14,
    borderRadius: "50%",
    flex: "none",
  };
  if (status === "met") {
    // A filled circle with a check drawn from two borders.
    return {
      ...base,
      bgcolor: theme.palette.success.main,
      "&::after": {
        content: '""',
        position: "absolute",
        left: 4.5,
        top: 2,
        width: 3,
        height: 6,
        border: `solid ${theme.palette.success.contrastText}`,
        borderWidth: "0 1.6px 1.6px 0",
        transform: "rotate(45deg)",
      },
    };
  }
  if (status === "partial") {
    return {
      ...base,
      border: `1.5px solid ${theme.palette.warning.main}`,
      background: `linear-gradient(90deg, ${theme.palette.warning.main} 50%, transparent 50%)`,
    };
  }
  return { ...base, border: `1.5px solid ${theme.palette.text.secondary}` };
};

/** The mark alone (met, partial or missing), for a requirement laid out as a list row. */
export function RequirementMark({ status }: { status: RequirementStatus }) {
  return <Box component="span" aria-hidden sx={markSx(status)} />;
}

// Sizes are px strings: a bare 1 in sx is 100%, which made each hidden label as wide as the
// viewport and gave /dev/ui (and any page with these chips) a horizontal scroll.
const visuallyHidden = {
  position: "absolute",
  width: "1px",
  height: "1px",
  margin: "-1px",
  padding: 0,
  border: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

export interface RequirementChipProps {
  /** The requirement, e.g. "React and TypeScript". */
  label: string;
  status: RequirementStatus;
  /** A short qualifier after the label, e.g. "you have 1.5". */
  note?: string;
}

/**
 * One job requirement with its mark: met (filled check), partial (half filled) or missing (empty ring).
 * One line at most: a long requirement ends in an ellipsis, its whole text in the chip's title.
 */
export default function RequirementChip({ label, status, note }: RequirementChipProps) {
  return (
    <Box
      component="span"
      data-status={status}
      title={note ? `${label} · ${note}` : label}
      sx={(theme) => ({
        display: "inline-flex",
        alignItems: "center",
        gap: 0.75,
        maxWidth: "100%",
        minWidth: 0,
        minHeight: theme.spacing(3.25),
        py: 0.375,
        pl: 0.625,
        pr: 1.125,
        borderRadius: `${theme.tokens.radius.pill}px`,
        border: 1,
        borderColor: "divider",
        typography: "caption",
        fontWeight: 400,
        lineHeight: 1.3,
        color: theme.palette.text.primary,
      })}
    >
      <RequirementMark status={status} />
      <Box component="span" sx={visuallyHidden}>
        {STATUS_TEXT[status]}:{" "}
      </Box>
      <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
        {label}
        {note && (
          <Box component="span" sx={{ color: "text.secondary" }}>
            {" · "}
            {note}
          </Box>
        )}
      </Box>
    </Box>
  );
}
