"use client";

import React from "react";
import Box from "@mui/material/Box";
import { keyframes, type SxProps, type Theme } from "@mui/material/styles";
import CurriMark from "@/components/dashboard/shell/CurriMark";

/** A new message: fades in from a light blur and a 3px rise. */
export const messageIn = keyframes`
  from { opacity: 0; filter: blur(5px); transform: translateY(3px); }
  to { opacity: 1; filter: none; transform: none; }
`;

/** The fade a new message comes in with, unless motion is off (the setting or the user's reduced motion). */
export const messageInSx = (animate: boolean) => (theme: Theme) =>
  animate
    ? {
        animation: `${messageIn} ${theme.tokens.motion.slow}ms ${theme.tokens.motion.easing}`,
        "@media (prefers-reduced-motion: reduce)": { animation: "none" },
      }
    : {};

/** The small spinning ring of a running step. */
const spin = keyframes`to { transform: rotate(360deg); }`;

export function Spinner({ size = 13 }: { size?: number }) {
  return (
    <Box
      component="span"
      aria-hidden="true"
      sx={{
        flex: "none",
        display: "inline-block",
        width: size,
        height: size,
        borderRadius: "50%",
        border: 2,
        borderColor: "primary.main",
        borderTopColor: "transparent",
        animation: `${spin} 0.8s linear infinite`,
        "@media (prefers-reduced-motion: reduce)": { animation: "none" },
      }}
    />
  );
}

/** A filled green circle with a check: a finished step. */
export function Check({ size = 13 }: { size?: number }) {
  return (
    <Box
      component="span"
      aria-hidden="true"
      sx={{
        flex: "none",
        position: "relative",
        display: "inline-block",
        width: size,
        height: size,
        borderRadius: "50%",
        bgcolor: "success.main",
        "&::after": {
          content: '""',
          position: "absolute",
          left: "35%",
          top: "15%",
          width: "25%",
          height: "50%",
          border: "solid",
          borderColor: "background.default",
          borderWidth: "0 1.6px 1.6px 0",
          transform: "rotate(45deg)",
        },
      }}
    />
  );
}

interface CurriRowProps {
  /** The first row of Curri's reply shows the mark; the rows after it keep its space. */
  avatar: boolean;
  animate: boolean;
  /** The message's time, shown on hover. */
  title?: string;
  children: React.ReactNode;
  "data-testid"?: string;
  sx?: SxProps<Theme>;
}

/** One row of Curri's reply: the mark (or its space), then the content. */
export default function CurriRow({ avatar, animate, title, children, sx, ...rest }: CurriRowProps) {
  return (
    <Box
      data-testid={rest["data-testid"] ?? "curri-row"}
      data-avatar={avatar ? "true" : "false"}
      data-animate={animate ? "true" : "false"}
      title={title}
      sx={[
        { display: "flex", gap: 1.25, alignItems: "flex-start", flexShrink: 0, minWidth: 0 },
        messageInSx(animate),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box sx={{ flex: "none", mt: "1px", visibility: avatar ? "visible" : "hidden" }}>
        <CurriMark size="sm" />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
    </Box>
  );
}
