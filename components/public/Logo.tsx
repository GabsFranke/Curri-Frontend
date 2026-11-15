"use client";

import { Link as LocaleLink } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import { focusRing } from "./constants";

export interface LogoMarkProps {
  /** md: 28px (nav, footer); sm: 20px (inline, chat avatars). */
  size?: "md" | "sm";
}

/** Curri's mark: a "C" on an amber circle. Decorative (hidden from screen readers). */
export function LogoMark({ size = "md" }: LogoMarkProps) {
  const box = size === "sm" ? 20 : 28;
  return (
    <Box
      component="span"
      aria-hidden
      sx={(theme) => ({
        typography: size === "sm" ? "caption" : "body1",
        flex: "none",
        width: box,
        height: box,
        borderRadius: "50%",
        bgcolor: "primary.main",
        color: "primary.contrastText",
        display: "grid",
        placeItems: "center",
        fontFamily: theme.tokens.font.display,
        fontWeight: 700,
        lineHeight: 1,
      })}
    >
      C
    </Box>
  );
}

/** The mark and the name, linking home. */
export default function Logo() {
  return (
    <Box
      component={LocaleLink}
      href="/"
      sx={(theme) => ({
        typography: "h5",
        display: "inline-flex",
        alignItems: "center",
        gap: "10px",
        flex: "none",
        fontFamily: theme.tokens.font.display,
        fontWeight: 650,
        letterSpacing: "-0.02em",
        lineHeight: 1,
        color: "text.primary",
        textDecoration: "none",
        borderRadius: `${theme.tokens.radius.sm}px`,
        "&:focus-visible": focusRing(theme),
      })}
    >
      <LogoMark />
      Curri
    </Box>
  );
}
