"use client";

import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";

export interface PaperImageProps {
  /** A site-relative image path; blank paper without one. */
  src?: string | null;
  alt: string;
  /** Loads at once (the first images on the page) instead of when scrolled near. */
  eager?: boolean;
  sx?: SxProps<Theme>;
}

/** One template page on CV paper (A4 ratio). A plain image, so the server HTML already has it. */
export default function PaperImage({ src, alt, eager = false, sx }: PaperImageProps) {
  return (
    <Box
      sx={[
        (theme) => ({ aspectRatio: "210 / 297", overflow: "hidden", bgcolor: theme.tokens.paper.bg }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {src && (
        <Box
          component="img"
          src={src}
          alt={alt}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          sx={{ display: "block", width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }}
        />
      )}
    </Box>
  );
}
