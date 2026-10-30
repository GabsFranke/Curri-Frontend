"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { alpha, type SxProps, type Theme } from "@mui/material/styles";
import PublicContainer from "./PublicContainer";
import { NARROW } from "./constants";

export interface PublicSectionProps {
  id?: string;
  /** The alternate ground, with a divider above and below: for every other band. */
  alt?: boolean;
  /** The id of the section's title. */
  labelledBy?: string;
  /** Full width, without the 1200px container (the jobs marquee). */
  bleed?: boolean;
  children: ReactNode;
  sx?: SxProps<Theme>;
}

/** A band of the public site: 96px above and below (64px on phones), its content in the container. */
export default function PublicSection({ id, alt = false, labelledBy, bleed = false, children, sx }: PublicSectionProps) {
  return (
    <Box
      component="section"
      id={id}
      aria-labelledby={labelledBy}
      sx={[
        (theme) => ({
          position: "relative",
          py: 12,
          [NARROW]: { py: 8 },
          ...(alt && {
            bgcolor: alpha(theme.palette.background.paper, 0.5),
            borderBlock: `1px solid ${theme.palette.divider}`,
          }),
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {bleed ? children : <PublicContainer>{children}</PublicContainer>}
    </Box>
  );
}
