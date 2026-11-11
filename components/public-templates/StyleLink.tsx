"use client";

import NextLink from "next/link";
import Box from "@mui/material/Box";
import { focusRing } from "@/components/public";

/** A pill linking to a style's section, with how many templates use it in the mono font. */
export default function StyleLink({ href, name, count }: { href: string; name: string; count: number }) {
  return (
    <Box
      component={NextLink}
      href={href}
      sx={(theme) => ({
        typography: "body2",
        display: "inline-flex",
        alignItems: "baseline",
        gap: 1,
        px: 1.75,
        py: 0.75,
        fontWeight: 500,
        color: "text.primary",
        textDecoration: "none",
        border: 1,
        borderColor: "divider",
        borderRadius: `${theme.tokens.radius.pill}px`,
        bgcolor: "background.paper",
        transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        "&:hover": { borderColor: theme.palette.primary.line },
        "&:focus-visible": focusRing(theme),
        "& > span": { typography: "caption", fontFamily: theme.tokens.font.mono, color: "text.secondary" },
      })}
    >
      {name}
      <span>{count}</span>
    </Box>
  );
}
