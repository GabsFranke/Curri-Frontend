"use client";

import React, { useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import { SxProps, Theme } from "@mui/material/styles";

interface VideoPlayerProps {
  src: string;
  poster?: string;
  maxWidth?: number | string;
  width?: number | string;
  aspectRatio?: string;
  preload?: "none" | "metadata" | "auto";
  /**
   * Load and play immediately instead of waiting for the video to approach the
   * viewport. Set this only for above-the-fold video, which is the LCP element
   * and must not be deferred.
   */
  eager?: boolean;
  sx?: SxProps<Theme>;
  containerSx?: SxProps<Theme>;
}

/**
 * VideoPlayer component for autoplay, looping, muted videos (GIF-like behavior)
 * Optimized for landing page demos.
 *
 * Below-the-fold video is deferred until it approaches the viewport. The
 * `autoPlay` attribute cannot be used to achieve this: it obliges the browser
 * to fetch enough data to begin playback, which overrides `preload="none"`, so
 * every video on a page downloads at once no matter what preload says. Instead
 * the source element is withheld until an IntersectionObserver reports the
 * container is near the viewport, and playback is then started from script.
 */
const VideoPlayer: React.FC<VideoPlayerProps> = ({
  src,
  poster,
  maxWidth,
  width = "100%",
  aspectRatio,
  preload = "metadata",
  eager = false,
  sx,
  containerSx,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [shouldLoad, setShouldLoad] = useState(eager);

  useEffect(() => {
    if (shouldLoad) return;

    const el = containerRef.current;
    if (!el) return;

    // Without IntersectionObserver, fall back to loading immediately rather
    // than leaving the viewer with a poster that never becomes a video.
    if (typeof IntersectionObserver === "undefined") {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      // Start fetching slightly before the video scrolls into view so it is
      // playing by the time it is actually looked at.
      { rootMargin: "300px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldLoad]);

  useEffect(() => {
    if (!shouldLoad) return;

    const video = videoRef.current;
    if (!video) return;

    video.load();
    // Autoplay can still be refused by the browser; the poster stays visible,
    // which is an acceptable resting state.
    void video.play().catch(() => undefined);
  }, [shouldLoad]);

  return (
    <Box
      ref={containerRef}
      sx={{
        width: width,
        maxWidth: maxWidth,
        mx: maxWidth ? "auto" : undefined,
        borderRadius: (theme) => `${theme.tokens.radius.lg}px`,
        overflow: "hidden",
        boxShadow: (theme) => theme.tokens.shadow.sm,
        bgcolor: "background.paper",
        ...containerSx,
      }}
    >
      <Box
        component="video"
        ref={videoRef}
        loop
        muted
        playsInline
        poster={poster}
        preload={eager ? preload : "none"}
        sx={{
          width: "100%",
          height: "auto",
          display: "block",
          aspectRatio: aspectRatio,
          filter: "contrast(1.05) saturate(1.1)",
          imageRendering: "crisp-edges",
          ...sx,
        }}
      >
        {shouldLoad ? <source src={src} type="video/mp4" /> : null}
        Your browser does not support the video tag.
      </Box>
    </Box>
  );
};

export default VideoPlayer;
