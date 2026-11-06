"use client";

import React, { useCallback, useState } from "react";
import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import { REDUCED_MOTION } from "@/lib/motion";

/**
 * One template page: always the paper colour, never a spinner. An image the
 * browser already has shows at once; a new one fades in over the paper. A
 * template without an image yet (`src` empty) stays a blank page. A failed
 * image leaves the paper, and a new `src` is tried again.
 */
export default function TemplateSheet({
  src,
  alt = "",
  sx,
}: {
  src?: string | null;
  alt?: string;
  sx?: SxProps<Theme>;
}) {
  // The state belongs to one `src`: a new one starts unloaded and not failed.
  const [state, setState] = useState<{ src: string | null | undefined; loaded: boolean; failed: boolean }>({
    src,
    loaded: false,
    failed: false,
  });
  const current = state.src === src ? state : { src, loaded: false, failed: false };
  const measured = useCallback(
    (image: HTMLImageElement | null) => {
      if (image?.complete && image.naturalWidth > 0) setState({ src, loaded: true, failed: false });
    },
    [src]
  );
  return (
    <Box
      sx={[
        (theme) => ({
          aspectRatio: "210 / 297",
          overflow: "hidden",
          bgcolor: theme.tokens.paper.bg,
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {src && !current.failed && (
        <Box
          component="img"
          key={src}
          ref={measured}
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          onLoad={() => setState({ src, loaded: true, failed: false })}
          onError={() => setState({ src, loaded: false, failed: true })}
          sx={(theme) => ({
            display: "block",
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "top",
            opacity: current.loaded ? 1 : 0,
            transition: `opacity ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
            [REDUCED_MOTION]: { transition: "none" },
          })}
        />
      )}
    </Box>
  );
}
