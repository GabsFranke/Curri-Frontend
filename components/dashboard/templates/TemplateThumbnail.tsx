"use client";

import React, { memo, useState } from "react";
import { Box, Card, CardMedia, Typography, Chip, useTheme, CircularProgress } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { Image as ImageIcon } from "@mui/icons-material";
import { Template } from "@/types/style.types";
import { stylePatterns } from "@/styles/themeUtils";
import { useTemplateThumbnail } from "@/hooks/useTemplateThumbnail";

interface TemplateThumbnailProps {
  template: Template;
  selected?: boolean;
  size?: "small" | "medium" | "large";
  onSelect?: (template: Template) => void;
  /** `image`: the preview alone, for a card that shows the name and actions itself (the Templates gallery). */
  variant?: "card" | "image";
}

// Fixed dimensions for consistent layout
const CARD_HEIGHT = "256.7px";

// Custom comparison function to prevent unnecessary re-renders
const arePropsEqual = (
  prevProps: TemplateThumbnailProps,
  nextProps: TemplateThumbnailProps
) => {
  return (
    prevProps.template === nextProps.template &&
    prevProps.selected === nextProps.selected &&
    prevProps.size === nextProps.size &&
    prevProps.variant === nextProps.variant &&
    prevProps.onSelect === nextProps.onSelect
  );
};

/**
 * A template's page preview: alone (`image`), or as a card whose name and
 * style tags slide up over the page on hover (the New CV template picker).
 */
const TemplateThumbnail: React.FC<TemplateThumbnailProps> = memo(
  ({
    template,
    selected = false,
    size = "medium",
    onSelect,
    variant = "card",
  }) => {
    const theme = useTheme();
    const [imageLoading, setImageLoading] = useState(true);
    const [imageError, setImageError] = useState(false);

    // Use thumbnail URL from template data (included in list response)
    // Fallback to hook for backward compatibility if not present
    const { thumbnailUrl: hookThumbnailUrl, isLoading: isFetchingUrl } = useTemplateThumbnail(
      !template.thumbnailUrl && template.preview_image_url ? template.id : null
    );
    const thumbnailUrl = template.thumbnailUrl || hookThumbnailUrl;

    const previewImageUrl = thumbnailUrl;
    const hasPreviewImage = !!thumbnailUrl;

    const handleSelect = () => {
      if (onSelect) {
        onSelect(template);
      }
    };

    const handleImageLoad = () => {
      setImageLoading(false);
      setImageError(false);
    };

    const handleImageError = () => {
      setImageLoading(false);
      setImageError(true);
    };

    // The page preview: the image, a spinner while it loads, or a note when there is none.
    const preview = (
      <Box
        sx={{
          position: "relative",
          width: "100%",
          height: "100%",
          overflow: "hidden",
        }}
      >
        {hasPreviewImage && !imageError ? (
          <>
            {(imageLoading || isFetchingUrl) && (
              <Box
                sx={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  bgcolor: theme.tokens.paper.bg,
                  zIndex: 1,
                }}
              >
                <CircularProgress size={24} />
              </Box>
            )}
            <CardMedia
              component="img"
              image={previewImageUrl}
              alt={`${template.name} template preview`}
              onLoad={handleImageLoad}
              onError={handleImageError}
              loading="lazy"
              sx={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                opacity: imageLoading ? 0 : 1,
                // High-quality downscaling for 2x retina images
                imageRendering: "auto", // Let browser use best algorithm
                transition: "opacity 0.2s ease-in-out",
                // Force hardware acceleration for smooth rendering
                transform: "translateZ(0)",
                willChange: "opacity",
              }}
            />
          </>
        ) : (
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 1,
              color: "text.disabled",
              p: 2,
              textAlign: "center",
              height: "100%",
            }}
          >
            <ImageIcon sx={{ fontSize: theme.typography.h1.fontSize, opacity: 0.3 }} />
            <Typography variant="caption" color="text.disabled">
              {imageError ? "Preview unavailable" : "Generating preview..."}
            </Typography>
          </Box>
        )}
      </Box>
    );

    if (variant === "image") return preview;

    const { paper, motion, shadow } = theme.tokens;
    // The overlay's text sits on the page itself: paper ink, haloed in the paper colour.
    const onPaper = { color: paper.ink, textShadow: `0 0 8px ${alpha(paper.bg, 0.9)}` };
    const tagSx = {
      typography: "caption",
      height: 18,
      bgcolor: "transparent",
      borderColor: paper.ink,
      color: paper.ink,
    } as const;

    return (
      <Card
        sx={{
          ...stylePatterns.card(theme),
          display: "flex",
          flexDirection: "column",
          height: CARD_HEIGHT,
          cursor: onSelect ? "pointer" : "default",
          position: "relative",
          overflow: "hidden",
          transition: `transform ${motion.base}ms ${motion.easing}, box-shadow ${motion.base}ms ${motion.easing}, border-color ${motion.base}ms ${motion.easing}`,
          border: selected ? "2px solid" : "1px solid",
          borderColor: selected ? "primary.main" : "divider",
          bgcolor: selected ? theme.palette.primary.soft : "background.paper",
          "&:hover": {
            transform: "translateY(-2px)",
            boxShadow: shadow.md,
            borderColor: selected ? "primary.main" : theme.palette.primary.line,
          },
          "&:hover .template-info-overlay": {
            transform: "translateY(0)",
            opacity: 1,
            pointerEvents: "auto",
          },
        }}
        onClick={handleSelect}
      >
        {preview}

        {/* Template Info Overlay - Slides up on hover */}
        <Box
          className="template-info-overlay"
          sx={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            p: 1.5,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 1,
            transform: "translateY(100%)",
            opacity: 0,
            transition: `transform ${motion.slow}ms ${motion.easing}, opacity ${motion.slow}ms ${motion.easing}`,
            zIndex: 2,
            backdropFilter: "blur(1px)",
            pointerEvents: "none",
          }}
        >
          {/* Template Name */}
          <Typography
            variant={size === "small" ? "body2" : "subtitle2"}
            fontWeight={600}
            sx={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              width: "90%",
              textAlign: "center",
              ...onPaper,
            }}
          >
            {template.name}
          </Typography>

          {/* Style Chips */}
          <Box
            sx={{
              display: "flex",
              gap: 0.5,
              flexWrap: "nowrap",
              width: "100%",
              justifyContent: "center",
              overflow: "clip",
            }}
          >
            {template.styleIds && template.styleIds.length > 0 ? (
              <>
                {template.styleIds.slice(0, 3).map((styleId) => (
                  <Chip key={styleId} label={styleId} size="small" variant="outlined" sx={{ ...tagSx, maxWidth: 80 }} />
                ))}
                {template.styleIds.length > 3 && (
                  <Chip label={`+${template.styleIds.length - 3}`} size="small" variant="outlined" sx={tagSx} />
                )}
              </>
            ) : (
              <Typography variant="caption" sx={onPaper}>
                No styles
              </Typography>
            )}
            {template.is_public && (
              <Chip
                label="Public"
                size="small"
                variant="filled"
                sx={{
                  typography: "caption",
                  height: { xs: 18, sm: 20 },
                  bgcolor: theme.palette.primary.main,
                  color: theme.palette.primary.contrastText,
                }}
              />
            )}
          </Box>
        </Box>
      </Card>
    );
  },
  arePropsEqual
);

TemplateThumbnail.displayName = "TemplateThumbnail";

export default TemplateThumbnail;
