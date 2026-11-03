"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { SxProps, Theme } from "@mui/material/styles";
import DisplayTitle from "./DisplayTitle";
import Eyebrow from "./Eyebrow";

export interface SectionHeadProps {
  eyebrow: ReactNode;
  title: ReactNode;
  /** The title's id, for the section's `labelledBy`. */
  titleId: string;
  /** One or two sentences under the title. */
  text?: ReactNode;
  /** 2 (default) for a section, 1 when it heads the page. */
  level?: 1 | 2;
  sx?: SxProps<Theme>;
}

/** Eyebrow, title and an optional sentence at the top of a section. */
export default function SectionHead({ eyebrow, title, titleId, text, level = 2, sx }: SectionHeadProps) {
  return (
    <Box
      sx={[
        { display: "flex", flexDirection: "column", gap: "14px", maxWidth: "44rem", mb: "36px" },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Eyebrow>{eyebrow}</Eyebrow>
      <DisplayTitle level={level} id={titleId}>
        {title}
      </DisplayTitle>
      {text && (
        <Typography variant="body1" component="p" sx={{ color: "text.secondary" }}>
          {text}
        </Typography>
      )}
    </Box>
  );
}
