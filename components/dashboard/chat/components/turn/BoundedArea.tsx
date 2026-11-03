"use client";

/**
 * The one scroll area for expanded content in a turn: about 10 lines of body2 text,
 * then it scrolls. Only leaf content goes in it, never a container of other expandables.
 */
import React, { useLayoutEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";

/** A thin, quiet vertical scroller that keeps its scroll to itself. */
export const scrollerSx = (theme: Theme) => ({
  overflowY: "auto" as const,
  overscrollBehavior: "contain" as const,
  scrollbarWidth: "thin" as const,
  scrollbarColor: `${theme.palette.divider} transparent`,
  "&::-webkit-scrollbar": { width: 6 },
  "&::-webkit-scrollbar-thumb": { backgroundColor: theme.palette.divider, borderRadius: `${theme.tokens.radius.pill}px` },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
});

interface BoundedAreaProps {
  /** Names the area for screen readers once it scrolls. */
  label: string;
  id?: string;
  children: React.ReactNode;
}

export default function BoundedArea({ label, id, children }: BoundedAreaProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (el) setScrolls(el.scrollHeight > el.clientHeight);
  }, [children]);

  return (
    <Box
      ref={ref}
      id={id}
      data-testid="bounded-area"
      tabIndex={scrolls ? 0 : undefined}
      role={scrolls ? "region" : undefined}
      aria-label={scrolls ? label : undefined}
      sx={(theme) => ({ ...scrollerSx(theme), maxHeight: theme.spacing(28), minWidth: 0 })}
    >
      {children}
    </Box>
  );
}
