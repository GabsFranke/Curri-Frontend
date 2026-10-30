"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import Eyebrow from "./Eyebrow";

export interface DisplayTitleProps {
  /** 1 for the page's hero title, 2 for a section title. */
  level: 1 | 2;
  id?: string;
  /**
   * The eyebrow label, drawn above the title as `Eyebrow` but inside the
   * heading, so its keywords are part of it. The gap between them is the
   * gap of the column the title sits in.
   */
  eyebrow?: ReactNode;
  children: ReactNode;
  sx?: SxProps<Theme>;
}

/**
 * A big display title. Sized from `theme.tokens.publicType`, not the h1/h2
 * variants: their responsive font sizes would win over an sx size.
 */
export default function DisplayTitle({ level, id, eyebrow, children, sx }: DisplayTitleProps) {
  return (
    <Box
      component={level === 1 ? "h1" : "h2"}
      id={id}
      sx={[
        (theme) => ({
          m: 0,
          fontFamily: theme.tokens.font.display,
          fontSize: level === 1 ? theme.tokens.publicType.hero : theme.tokens.publicType.section,
          fontWeight: level === 1 ? 640 : 620,
          lineHeight: level === 1 ? 1.02 : 1.06,
          letterSpacing: "-0.03em",
          textWrap: "balance",
        }),
        !!eyebrow && { display: "flex", flexDirection: "column", gap: "inherit" },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {eyebrow ? (
        <>
          <Eyebrow>{eyebrow}</Eyebrow> <span>{children}</span>
        </>
      ) : (
        children
      )}
    </Box>
  );
}
