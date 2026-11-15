"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { useLocale } from "next-intl";
import { startFreeHref } from "./constants";
import DisplayTitle from "./DisplayTitle";
import PublicSection from "./PublicSection";

export interface CtaBandProps {
  title: ReactNode;
  titleId: string;
  buttonLabel: string;
  /** Where the button goes; the visitor's sign-up by default. */
  href?: string;
  /** A short line under the button ("No subscription needed"). */
  micro?: ReactNode;
}

/** The closing band of a page: a title and one primary button, over a soft accent glow. */
export default function CtaBand({ title, titleId, buttonLabel, href, micro }: CtaBandProps) {
  const locale = useLocale();
  return (
    <PublicSection
      labelledBy={titleId}
      sx={(theme) => ({
        borderTop: `1px solid ${theme.palette.divider}`,
        background: `radial-gradient(60% 120% at 85% 100%, ${theme.palette.primary.soft}, transparent 70%), ${theme.palette.background.default}`,
      })}
    >
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 3, flexWrap: "wrap" }}>
        <DisplayTitle level={2} id={titleId} sx={{ maxWidth: "14em" }}>
          {title}
        </DisplayTitle>
        <Box sx={{ display: "flex", flexDirection: "column", gap: "10px", alignItems: "flex-start" }}>
          <Button variant="contained" size="large" href={href ?? startFreeHref(locale)} sx={{ height: 48, px: 2.5 }}>
            {buttonLabel}
          </Button>
          {micro && (
            <Typography
              variant="caption"
              component="span"
              sx={[{
                color: "text.secondary"
              }, (theme) => ({ fontFamily: theme.tokens.font.mono, fontWeight: 400, lineHeight: 1.5 })]}>
              {micro}
            </Typography>
          )}
        </Box>
      </Box>
    </PublicSection>
  );
}
