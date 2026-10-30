"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";

/**
 * The scrolling page column the Collection, Document and Flow layouts sit in:
 * up to 1240px wide, centered, with a 16px gutter on phones, 24px on tablets
 * and 32px from md up (as Jobs For You).
 */
export default function Page({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        maxWidth: 1240,
        mx: "auto",
        px: { xs: 2, sm: 3, md: 4 },
        pt: { xs: 2, sm: 3, md: 4 },
        pb: { xs: 4, sm: 6 },
        display: "flex",
        flexDirection: "column",
        gap: 2.5,
        minWidth: 0,
      }}
    >
      {children}
    </Box>
  );
}
