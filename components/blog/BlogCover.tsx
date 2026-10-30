"use client";

import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import { LogoMark } from "@/components/public";

interface BlogCoverProps {
  /** The post's cover image; without one, a plain branded panel. */
  src: string | null;
  alt: string | null;
  /** Above the fold (the featured card): loaded first rather than lazily. */
  priority?: boolean;
  sx?: SxProps<Theme>;
}

/** Every cover's shape, image or panel. */
const COVER_RATIO = "16 / 9";

/**
 * A post card's cover: the post's image cropped to 16:9, or, for a post
 * without one, the accent tint with a fine grid and Curri's mark
 * (decorative, hidden from screen readers).
 */
export default function BlogCover({ src, alt, priority = false, sx }: BlogCoverProps) {
  const extra = Array.isArray(sx) ? sx : [sx];
  if (src) {
    return (
      <Box
        component="img"
        src={src}
        alt={alt ?? ""}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        sx={[
          {
            display: "block",
            width: "100%",
            aspectRatio: COVER_RATIO,
            objectFit: "cover",
            bgcolor: "background.default",
          },
          ...extra,
        ]}
      />
    );
  }
  return (
    <Box
      aria-hidden
      data-testid="blog-cover-fallback"
      sx={[
        (theme) => ({
          position: "relative",
          display: "grid",
          placeItems: "center",
          width: "100%",
          aspectRatio: COVER_RATIO,
          bgcolor: "primary.soft",
          // The grid fades out toward the edges, around the mark.
          "&::before": {
            content: '""',
            position: "absolute",
            inset: 0,
            backgroundImage: `linear-gradient(${theme.palette.divider} 1px, transparent 1px), linear-gradient(90deg, ${theme.palette.divider} 1px, transparent 1px)`,
            backgroundSize: "24px 24px",
            backgroundPosition: "center",
            maskImage: `radial-gradient(closest-side, ${theme.palette.text.primary}, transparent)`,
          },
          "& > *": { position: "relative", transform: "scale(1.6)" },
        }),
        ...extra,
      ]}
    >
      <LogoMark />
    </Box>
  );
}
