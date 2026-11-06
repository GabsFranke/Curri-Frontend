"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import { keyframes } from "@mui/material/styles";
import { REDUCED_MOTION } from "@/lib/motion";

/** The gap between items, in px (the loop moves by half the track plus half a gap). */
const GAP = 16;

const scroll = keyframes`
  to { transform: translateX(calc(-50% - ${GAP / 2}px)); }
`;

export interface MarqueeProps {
  /** The id the page's Pause button points at (`aria-controls`). */
  id: string;
  /** The region's name for assistive tech. */
  label: string;
  /** Stops the loop (the Pause button); hovering or focusing inside stops it too. */
  paused: boolean;
  /** Seconds one trip of the loop takes. */
  duration: number;
  /** One copy of the items; called for the loop's second, hidden copy with `copy` true (its titles should not be headings). */
  children: (copy: boolean) => ReactNode;
  testId?: string;
}

/**
 * An endless row of cards under an edge mask, as on the home page's job band
 * and the templates band. The items are drawn twice, the second copy hidden
 * from assistive tech and the keyboard, so the loop has no seam. With reduced
 * motion it does not move: the row scrolls by hand and shows each item once.
 */
export default function Marquee({ id, label, paused, duration, children, testId }: MarqueeProps) {
  return (
    <Box
      id={id}
      role="region"
      aria-label={label}
      data-testid={testId}
      data-paused={paused}
      sx={(theme) => {
        const opaque = theme.palette.common.black;
        const mask = `linear-gradient(to right, transparent, ${opaque} 6%, ${opaque} 94%, transparent)`;
        return {
          mt: 4.5,
          overflow: "hidden",
          maskImage: mask,
          WebkitMaskImage: mask,
          "&:hover .track, &:focus-within .track, &[data-paused=true] .track": { animationPlayState: "paused" },
          [REDUCED_MOTION]: { overflowX: "auto", "& .track": { animation: "none" }, "& .copy": { display: "none" } },
        };
      }}
    >
      <Box
        className="track"
        sx={{ display: "flex", gap: `${GAP}px`, width: "max-content", py: "6px", animation: `${scroll} ${duration}s linear infinite` }}
      >
        {[false, true].map((copy) => (
          <Box
            key={String(copy)}
            className={copy ? "copy" : undefined}
            aria-hidden={copy || undefined}
            inert={copy || undefined}
            sx={{ display: "flex", gap: `${GAP}px` }}
          >
            {children(copy)}
          </Box>
        ))}
      </Box>
    </Box>
  );
}
