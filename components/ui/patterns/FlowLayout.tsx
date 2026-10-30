"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Page from "./Page";

export interface FlowLayoutProps {
  /** A PageHeader for the flow. */
  header?: ReactNode;
  /** The steps, top to bottom. */
  children: ReactNode;
}

/** A step-by-step page (New CV: paste, score, tailor): one column up to 860px. */
export default function FlowLayout({ header, children }: FlowLayoutProps) {
  return (
    <Page>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2, maxWidth: 860, minWidth: 0 }}>
        {header}
        {children}
      </Box>
    </Page>
  );
}
