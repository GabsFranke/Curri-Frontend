"use client";

import React, { useState } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Modal from "@mui/material/Modal";
import { createTokens } from "@/styles/tokens";

/** The radius of an image, read from the tokens: the blog's tests render it without a theme. */
const RADIUS = `${createTokens("dark").radius.lg}px`;

type ZoomableImageProps = React.ImgHTMLAttributes<HTMLImageElement> & {
  src: string;
  alt: string;
};

/**
 * A blog image that opens full size over the page when clicked: screenshots
 * are shrunk to the article's width, too small to read there. The overlay
 * shows the stored file as large as the window allows; Esc, a click
 * anywhere or a scroll closes it. The image itself keeps every attribute it
 * is given (width and height reserve its space, loading, fetchPriority), and
 * its parent styles its size; this rounds its corners.
 */
export default function ZoomableImage({ src, alt, ...imgProps }: ZoomableImageProps) {
  const t = useTranslations("pages");
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <ButtonBase
        onClick={() => setOpen(true)}
        aria-label={alt ? t("blog.zoom.openWithAlt", { alt }) : t("blog.zoom.open")}
        sx={{
          display: "block",
          width: "100%",
          cursor: "zoom-in",
          borderRadius: RADIUS,
          "& img": { borderRadius: RADIUS },
          "&.Mui-focusVisible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- served as stored through the /blog/images rewrite; its width and height attributes reserve its space */}
        <img src={src} alt={alt} {...imgProps} />
      </ButtonBase>
      <Modal open={open} onClose={close} slotProps={{ backdrop: { sx: { bgcolor: "rgba(0, 0, 0, 0.85)" } } }}>
        <Box
          role="dialog"
          aria-modal="true"
          aria-label={alt || t("blog.zoom.image")}
          tabIndex={-1}
          onClick={close}
          onWheel={close}
          sx={{
            position: "fixed",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            p: { xs: 1, md: 3 },
            cursor: "zoom-out",
            outline: "none",
          }}
        >
          <Box
            component="img"
            src={src}
            alt={alt}
            sx={{ display: "block", maxWidth: "100%", maxHeight: "100%", objectFit: "contain", borderRadius: RADIUS }}
          />
        </Box>
      </Modal>
    </>
  );
}
