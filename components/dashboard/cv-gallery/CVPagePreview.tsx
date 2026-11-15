"use client";

import { useTranslations } from "next-intl";
import React from "react";
import { Box } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { CvMetadata } from "../cv-view/types/cv.types";
import { useCvThumbnail } from "@/hooks/useCvThumbnail";

/** Widths of the grey text lines on a CV page without a thumbnail, as a share of the page. */
const LINE_WIDTHS = ["92%", "86%", "95%", "70%", "0", "40%", "90%", "84%", "93%", "62%", "0", "38%", "88%", "91%", "76%"];

interface CVPagePreviewProps {
  cv: CvMetadata;
  /**
   * `tile`: the gallery's tray, cropped to the top of the page. `page`: a whole
   * sheet, typeset like the tile (a card's thumbnail). `small`: a whole page beside text.
   */
  size?: "tile" | "page" | "small";
  /** On the outer box (the tray for `tile`), e.g. for a parent's selected style. */
  className?: string;
  sx?: SxProps<Theme>;
}

/**
 * CVPagePreview Component
 *
 * A CV as a white sheet of paper: its thumbnail, or, before it has one, a
 * typeset page with its job title (else its name), its company and grey
 * lines, so every CV reads as a document. CV pages are white in every theme,
 * like the real thumbnails. `tile` fills the top of a card edge to edge and
 * crops the page to its top, where the name and headline are.
 */
const CVPagePreview: React.FC<CVPagePreviewProps> = ({ cv, size = "tile", className, sx }) => {
  const t = useTranslations("cv.gallery");
  // The list's signed URL, else the CV's own request.
  const { thumbnailUrl: hookThumbnailUrl } = useCvThumbnail(
    !cv.thumbnailUrl && cv.thumbnail_storage_location_key ? cv.id : null
  );
  const thumbnailUrl = cv.thumbnailUrl || hookThumbnailUrl;
  const heading = cv.job_title || cv.cv_name || t("untitled");
  const tile = size === "tile";
  // The job title, company and every line: large enough to read (tile and page), not beside text (small).
  const typeset = size !== "small";

  const page = (
    <Box
      aria-hidden
      sx={(theme) => ({
        width: "100%",
        aspectRatio: "210 / 297",
        bgcolor: theme.palette.common.white,
        // A sheet on its own (page, small); edge to edge in a card (tile).
        ...(!tile && {
          borderRadius: "2px",
          boxShadow: theme.tokens.shadow.sm,
        }),
        overflow: "hidden",
        flexShrink: 0,
      })}
    >
      {thumbnailUrl ? (
        <Box
          component="img"
          src={thumbnailUrl}
          alt=""
          // The gallery holds every CV: the pages out of sight load when they come near.
          loading="lazy"
          decoding="async"
          sx={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top", display: "block" }}
        />
      ) : (
        <Box sx={{ p: typeset ? "11% 10%" : "12%", display: "flex", flexDirection: "column", gap: typeset ? "5px" : "3px" }}>
          {/* Drawn from data attributes (CSS content): decoration, so the CV's name stays
              written once in the document, on the card's title. */}
          {typeset && (
            <>
              <Box
                component="span"
                data-text={heading}
                sx={(theme) => ({
                  // A drawing of a page at thumbnail scale, sized like the CV paper (components/landing/paper.ts).
                  fontSize: theme.typography.pxToRem(11),
                  fontWeight: 700,
                  lineHeight: 1.25,
                  color: theme.palette.grey[900],
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                  "&::before": { content: "attr(data-text)" },
                })}
              />
              {cv.company_name && (
                <Box
                  component="span"
                  data-text={cv.company_name}
                  sx={(theme) => ({
                    fontSize: theme.typography.pxToRem(8),
                    color: theme.palette.grey[600],
                    lineHeight: 1.3,
                    mb: "4px",
                    "&::before": { content: "attr(data-text)" },
                  })}
                />
              )}
            </>
          )}
          {(typeset ? LINE_WIDTHS : LINE_WIDTHS.slice(0, 9)).map((width, index) => (
            <Box
              key={index}
              sx={(theme) => ({
                height: typeset ? 4 : 2,
                width,
                borderRadius: 1,
                bgcolor: index === 5 || index === 11 ? theme.palette.grey[400] : theme.palette.grey[300],
              })}
            />
          ))}
        </Box>
      )}
    </Box>
  );

  if (!tile) {
    return (
      <Box className={className} sx={[size === "small" ? { width: 72 } : {}, ...(Array.isArray(sx) ? sx : [sx])]}>
        {page}
      </Box>
    );
  }

  return (
    <Box
      className={className}
      sx={[
        {
          // The top of the page, edge to edge: about the first 57% of an A4 sheet.
          aspectRatio: "5 / 4",
          overflow: "hidden",
          // Keeps a white page apart from a white card (light themes).
          borderBottom: 1,
          borderColor: "divider",
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {page}
    </Box>
  );
};

export default CVPagePreview;
