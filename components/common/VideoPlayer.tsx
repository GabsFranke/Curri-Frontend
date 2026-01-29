"use client";

import React from "react";
import Box from "@mui/material/Box";
import { SxProps, Theme } from "@mui/material/styles";

interface VideoPlayerProps {
  src: string;
  poster?: string;
  maxWidth?: number | string;
  width?: number | string;
  aspectRatio?: string;
  preload?: "none" | "metadata" | "auto";
  sx?: SxProps<Theme>;
  containerSx?: SxProps<Theme>;
}

/**
 * VideoPlayer component for autoplay, looping, muted videos (GIF-like behavior)
 * Optimized for landing page demos
 */
const VideoPlayer: React.FC<VideoPlayerProps> = ({
  src,
  poster,
  maxWidth,
  width = "100%",
  aspectRatio,
  preload = "metadata",
  sx,
  containerSx,
}) => {
  return (
    <Box
      sx={{
        width: width,
        maxWidth: maxWidth,
        mx: maxWidth ? "auto" : undefined,
        borderRadius: 2,
        overflow: "hidden",
        boxShadow: 3,
        bgcolor: "background.paper",
        ...containerSx,
      }}
    >
      <Box
        component="video"
        autoPlay
        loop
        muted
        playsInline
        poster={poster}
        preload={preload}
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
        <source src={src} type="video/mp4" />
        Your browser does not support the video tag.
      </Box>
    </Box>
  );
};

export default VideoPlayer;
