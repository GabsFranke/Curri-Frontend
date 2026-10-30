"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";

export interface LedeProps {
  children: ReactNode;
}

/** The paragraph under a hero or page title. */
export default function Lede({ children }: LedeProps) {
  return (
    <Box
      component="p"
      sx={(theme) => ({
        m: 0,
        fontSize: theme.tokens.publicType.lede,
        lineHeight: 1.55,
        color: "text.secondary",
        maxWidth: "36rem",
      })}
    >
      {children}
    </Box>
  );
}
