"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { DisplayTitle, NARROW, PublicSection } from "@/components/public";

export interface LegalPageProps {
  title: string;
  /** The "Last Updated" line, as the policy words it. */
  updated: string;
  /** A short note above the first section (the refund policy's Merchant of Record line). */
  note?: ReactNode;
  children: ReactNode;
}

/** A legal document on the public layout: its title, its date and one readable column of numbered sections. */
export default function LegalPage({ title, updated, note, children }: LegalPageProps) {
  return (
    <PublicSection labelledBy="legal-title" sx={{ pt: 8, [NARROW]: { pt: 5 } }}>
      <Box sx={{ maxWidth: "46rem" }}>
        <Box sx={{ display: "flex", flexDirection: "column", gap: "18px", mb: 5 }}>
          <DisplayTitle level={1} id="legal-title" eyebrow="Legal">
            {title}
          </DisplayTitle>
          <Typography
            variant="caption"
            component="p"
            sx={[{
              color: "text.secondary"
            }, (theme) => ({ m: 0, fontFamily: theme.tokens.font.mono, fontWeight: 400 })]}>
            {updated}
          </Typography>
        </Box>

        {note && (
          <Typography
            variant="body2"
            component="p"
            sx={(theme) => ({
              m: 0,
              mb: 5,
              p: 2,
              bgcolor: "background.paper",
              border: `1px solid ${theme.palette.divider}`,
              borderRadius: `${theme.tokens.radius.lg}px`,
            })}
          >
            {note}
          </Typography>
        )}

        <Box
          sx={(theme) => ({
            "& section + section": { mt: 6 },
            "& ul": { pl: 3, mt: 0 },
            "& li + li": { mt: 0.5 },
            "& a": {
              color: theme.palette.primary.text,
              textUnderlineOffset: "3px",
              "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
            },
          })}
        >
          {children}
        </Box>
      </Box>
    </PublicSection>
  );
}
