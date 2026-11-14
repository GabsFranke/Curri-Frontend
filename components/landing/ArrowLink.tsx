import type { ReactNode } from "react";
import NextLink from "next/link";
import { Link as LocaleLink } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import { focusRing } from "@/components/public";
import { isLocalizablePath } from "@/lib/i18n/seo";

export interface ArrowLinkProps {
  href: string;
  children: ReactNode;
}

/** A text link with an accent arrow that nudges right on hover ("Browse all jobs ->"). */
export default function ArrowLink({ href, children }: ArrowLinkProps) {
  return (
    <Box
      component={isLocalizablePath(href) ? LocaleLink : NextLink}
      href={href}
      sx={(theme) => ({
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        py: 1.5,
        px: 0.5,
        fontWeight: 600,
        color: "text.primary",
        textDecoration: "none",
        borderRadius: `${theme.tokens.radius.sm}px`,
        "& > span": {
          color: "primary.text",
          transition: `transform ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
        },
        "&:hover > span": { transform: "translateX(3px)" },
        "&:focus-visible": focusRing(theme),
      })}
    >
      {children}
      <span aria-hidden>→</span>
    </Box>
  );
}
