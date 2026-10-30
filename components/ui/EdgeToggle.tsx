"use client";

import ButtonBase from "@mui/material/ButtonBase";
import Tooltip from "@mui/material/Tooltip";
import type { SxProps, Theme } from "@mui/material/styles";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";

export interface EdgeToggleProps {
  /** What it does, as its name and tooltip: "Close filters". */
  label: string;
  /** Id of the panel it closes. */
  controls?: string;
  onClick: () => void;
  /** Where it sits in its parent: `top` and `left` (the panel's edge), with the `transform` that centers it. */
  sx?: SxProps<Theme>;
}

/**
 * The slim tab on the right edge of an open side panel (a workspace's
 * inspector, the Jobs filters): 18px by 44px, flush against the panel's
 * border with only its outer corners rounded, and a chevron that closes the
 * panel. A closed panel has none: it opens from its own button. It is
 * absolutely positioned (the vertical middle by default), and the parent
 * passes the edge it sits on.
 */
export default function EdgeToggle({ label, controls, onClick, sx }: EdgeToggleProps) {
  return (
    <Tooltip title={label} placement="right" describeChild>
      <ButtonBase
        aria-label={label}
        aria-expanded
        aria-controls={controls}
        data-edge-toggle=""
        onClick={onClick}
        sx={[
          (theme) => ({
            position: "absolute",
            top: "50%",
            zIndex: theme.zIndex.appBar,
            width: 18,
            height: 44,
            // The panel's own border is its inner side.
            borderRadius: `0 ${theme.tokens.radius.sm}px ${theme.tokens.radius.sm}px 0`,
            border: 1,
            borderLeft: 0,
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
        <ChevronLeftIcon fontSize="inherit" />
      </ButtonBase>
    </Tooltip>
  );
}
