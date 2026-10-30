"use client";

import ButtonBase from "@mui/material/ButtonBase";
import Tooltip from "@mui/material/Tooltip";
import type { SxProps, Theme } from "@mui/material/styles";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";

export interface EdgeToggleProps {
  /** What it does, as its name and tooltip: "Collapse sidebar". */
  label: string;
  /** The chevron's direction: where the panel it controls goes when pressed, or where it comes from. */
  points: "left" | "right";
  /** Whether the panel it controls is showing. */
  expanded: boolean;
  /** Id of the panel it controls; leave it out while that panel is not in the page. */
  controls?: string;
  onClick: () => void;
  /** Where it sits: `right` or `left`, with the `transform` that centers it on that edge. */
  sx?: SxProps<Theme>;
}

/**
 * The round tab on the edge of a side panel (the nav, a workspace's inspector,
 * the Jobs filters): 24px, with a chevron, that hides or shows the panel.
 * It positions itself in its parent at the vertical middle, and the parent
 * passes the edge it sits on.
 */
export default function EdgeToggle({ label, points, expanded, controls, onClick, sx }: EdgeToggleProps) {
  const Icon = points === "left" ? ChevronLeftIcon : ChevronRightIcon;
  return (
    <Tooltip title={label} placement="right" describeChild>
      <ButtonBase
        aria-label={label}
        aria-expanded={expanded}
        aria-controls={controls}
        data-edge-toggle=""
        onClick={onClick}
        sx={[
          (theme) => ({
            position: "absolute",
            top: "50%",
            zIndex: theme.zIndex.appBar,
            width: 24,
            height: 24,
            borderRadius: "50%",
            border: 1,
            borderColor: "divider",
            bgcolor: "background.paper",
            color: "text.secondary",
            // The chevron takes the text size.
            typography: "body1",
            boxShadow: theme.tokens.shadow.sm,
            pointerEvents: "auto",
            transition: `color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
            "&:hover": { color: "text.primary", borderColor: "text.secondary" },
            "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
          }),
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        <Icon fontSize="inherit" />
      </ButtonBase>
    </Tooltip>
  );
}
