"use client";

import React, { memo, useState } from "react";
import {
  Box,
  Card,
  CardMedia,
  Typography,
  IconButton,
  Tooltip,
  Chip,
  useTheme,
  CircularProgress,
} from "@mui/material";
import {
  Edit as EditIcon,
  Visibility as PreviewIcon,
  ContentCopy as DuplicateIcon,
  CheckCircle as ApplyIcon,
  Delete as DeleteIcon,
  Image as ImageIcon,
} from "@mui/icons-material";
import { Template } from "@/types/style.types";
import { stylePatterns, getColorWithOpacity } from "@/styles/themeUtils";

interface TemplateThumbnailProps {
  template: Template;
  selected?: boolean;
  showActions?: boolean;
  size?: "small" | "medium" | "large";
  onSelect?: (template: Template) => void;
  onEdit?: (template: Template) => void;
  onPreview?: (template: Template) => void;
  onDuplicate?: (template: Template) => void;
  onDelete?: (template: Template) => void;
  onApply?: (template: Template) => void;
  isActionEnabled?: boolean;
}

// Fixed dimensions for consistent layout
const CARD_HEIGHT = "256.7px";
const BUTTON_SIZE = "24px";
const ICON_SIZE = "14px";

// Custom comparison function to prevent unnecessary re-renders
const arePropsEqual = (
  prevProps: TemplateThumbnailProps,
  nextProps: TemplateThumbnailProps
) => {
  return (
    prevProps.template === nextProps.template &&
    prevProps.selected === nextProps.selected &&
    prevProps.showActions === nextProps.showActions &&
    prevProps.size === nextProps.size &&
    prevProps.isActionEnabled === nextProps.isActionEnabled &&
    prevProps.onSelect === nextProps.onSelect &&
    prevProps.onEdit === nextProps.onEdit &&
    prevProps.onPreview === nextProps.onPreview &&
    prevProps.onDuplicate === nextProps.onDuplicate &&
    prevProps.onDelete === nextProps.onDelete &&
    prevProps.onApply === nextProps.onApply
  );
};

const TemplateThumbnail: React.FC<TemplateThumbnailProps> = memo(
  ({
    template,
    selected = false,
    showActions = true,
    size = "medium",
    onSelect,
    onEdit,
    onPreview,
    onDuplicate,
    onDelete,
    onApply,
    isActionEnabled = false,
  }) => {
    const theme = useTheme();
    const [imageLoading, setImageLoading] = useState(true);
    const [imageError, setImageError] = useState(false);

    // Use the template's preview image if available
    const previewImageUrl = template.preview_image_url;
    const hasPreviewImage = !!previewImageUrl;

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

    const handleEdit = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (onEdit) {
        onEdit(template);
      }
    };

    const handlePreview = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (onPreview) {
        onPreview(template);
      }
    };

    const handleDuplicate = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (onDuplicate) {
        onDuplicate(template);
      }
    };

    const handleDelete = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (onDelete) {
        onDelete(template);
      }
    };

    const handleApply = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (onApply) {
        onApply(template);
      }
    };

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
          transition: "all 0.2s ease-in-out",
          border: selected ? "2px solid" : "1px solid",
          borderColor: selected ? "primary.main" : "divider",
          bgcolor: selected
            ? getColorWithOpacity(theme, "primary.main", 0.04)
            : "background.paper",
          "&:hover": {
            transform: "translateY(-2px)",
            boxShadow: theme.shadows[4],
            borderColor: selected ? "primary.main" : "primary.light",
          },
          "&:hover .template-info-overlay": {
            transform: "translateY(0)",
            opacity: 1,
            pointerEvents: "auto",
          },
        }}
        onClick={handleSelect}
      >
        {/* Template Preview Image */}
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
              {imageLoading && (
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
                    bgcolor: "grey.50",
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
              <ImageIcon sx={{ fontSize: 40, opacity: 0.3 }} />
              <Typography variant="caption" color="text.disabled">
                {imageError ? "Preview unavailable" : "Generating preview..."}
              </Typography>
            </Box>
          )}
        </Box>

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
            transition:
              "transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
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
              color: theme.palette.common.black,
              textShadow: "0 0 8px rgba(255, 255, 255, 0.9)",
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
                  <Chip
                    key={styleId}
                    label={styleId}
                    size="small"
                    variant="outlined"
                    sx={{
                      fontSize: "9px",
                      height: "18px",
                      maxWidth: 80,
                      bgcolor: "transparent",
                      borderColor: "#000000",
                      color: "#000000",
                      textShadow: "0 0 1px rgba(0, 0, 0, 0.9)",
                      "& .MuiChip-label": {
                        textShadow: "0 0 1px rgba(0, 0, 0, 0.9)",
                      },
                    }}
                  />
                ))}
                {template.styleIds.length > 3 && (
                  <Chip
                    label={`+${template.styleIds.length - 3}`}
                    size="small"
                    variant="outlined"
                    sx={{
                      fontSize: "9px",
                      height: "14px",
                      bgcolor: "transparent",
                      borderColor: "#000000",
                      color: "#000000",
                      textShadow: "0 0 1px rgba(0, 0, 0, 0.9)",
                      "& .MuiChip-label": {
                        textShadow: "0 0 1px rgba(0, 0, 0, 0.9)",
                      },
                    }}
                  />
                )}
              </>
            ) : (
              <Typography
                variant="caption"
                sx={{
                  fontSize: "0.625rem",
                  color: "#000000",
                  textShadow: "0 0 8px rgba(255, 255, 255, 0.9)",
                }}
              >
                No styles
              </Typography>
            )}
            {template.is_public && (
              <Chip
                label="Public"
                size="small"
                variant="filled"
                sx={{
                  fontSize: { xs: "0.625rem", sm: "0.65rem" },
                  height: { xs: 18, sm: 20 },
                  bgcolor: theme.palette.primary.main,
                  color: theme.palette.primary.contrastText,
                }}
              />
            )}
          </Box>

          {/* Action Buttons */}
          {showActions && (
            <Box
              sx={{
                display: "flex",
                gap: 0.5,
                width: "100%",
                justifyContent: "space-between",
                pt: 0.5,
              }}
            >
              {onApply && (
                <Tooltip
                  title={
                    isActionEnabled ? "Apply to Active CV" : "No CV Selected"
                  }
                >
                  <IconButton
                    size="small"
                    onClick={handleApply}
                    disabled={!isActionEnabled}
                    sx={{
                      color: "#000000",
                      filter: "drop-shadow(0 0 4px rgba(255, 255, 255, 0.9))",
                      width: BUTTON_SIZE,
                      height: BUTTON_SIZE,
                      p: 0,
                      "&.MuiIconButton-sizeSmall .MuiSvgIcon-root": {
                        fontSize: ICON_SIZE,
                      },
                      "&:hover": {
                        bgcolor: getColorWithOpacity(
                          theme,
                          "success.main",
                          0.6
                        ),
                      },
                      "&:disabled": {
                        color: "rgba(0, 0, 0, 0.3)",
                        filter: "drop-shadow(0 0 4px rgba(255, 255, 255, 0.5))",
                      },
                    }}
                  >
                    <ApplyIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
              {onPreview && (
                <Tooltip title="Preview">
                  <IconButton
                    size="small"
                    onClick={handlePreview}
                    sx={{
                      color: "#000000",
                      filter: "drop-shadow(0 0 4px rgba(255, 255, 255, 0.9))",
                      width: BUTTON_SIZE,
                      height: BUTTON_SIZE,
                      "&.MuiIconButton-sizeSmall .MuiSvgIcon-root": {
                        fontSize: ICON_SIZE,
                      },
                      "&:hover": {
                        bgcolor: getColorWithOpacity(
                          theme,
                          "primary.main",
                          0.6
                        ),
                      },
                    }}
                  >
                    <PreviewIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}

              {onEdit && (
                <Tooltip
                  title={
                    template.is_public ? "Cannot edit public templates" : "Edit"
                  }
                >
                  <IconButton
                    size="small"
                    onClick={handleEdit}
                    disabled={template.is_public}
                    sx={{
                      color: "#000000",
                      filter: "drop-shadow(0 0 4px rgba(255, 255, 255, 0.9))",
                      width: BUTTON_SIZE,
                      height: BUTTON_SIZE,
                      "&.MuiIconButton-sizeSmall .MuiSvgIcon-root": {
                        fontSize: ICON_SIZE,
                      },
                      "&:hover": !template.is_public
                        ? {
                            bgcolor: getColorWithOpacity(
                              theme,
                              "primary.main",
                              0.6
                            ),
                          }
                        : {},
                      "&:disabled": {
                        color: "rgba(0, 0, 0, 0.3)",
                        filter: "drop-shadow(0 0 4px rgba(255, 255, 255, 0.5))",
                      },
                    }}
                  >
                    <EditIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}

              {onDuplicate && (
                <Tooltip title="Duplicate">
                  <IconButton
                    size="small"
                    onClick={handleDuplicate}
                    sx={{
                      color: "#000000",
                      filter: "drop-shadow(0 0 4px rgba(255, 255, 255, 0.9))",
                      width: BUTTON_SIZE,
                      height: BUTTON_SIZE,
                      "&.MuiIconButton-sizeSmall .MuiSvgIcon-root": {
                        fontSize: ICON_SIZE,
                      },
                      "&:hover": {
                        bgcolor: getColorWithOpacity(
                          theme,
                          "secondary.main",
                          0.6
                        ),
                      },
                    }}
                  >
                    <DuplicateIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}

              {onDelete && (
                <Tooltip
                  title={
                    template.is_public
                      ? "Cannot delete public templates"
                      : "Delete"
                  }
                >
                  <IconButton
                    size="small"
                    onClick={handleDelete}
                    disabled={template.is_public}
                    sx={{
                      color: "#000000",
                      filter: "drop-shadow(0 0 4px rgba(255, 255, 255, 0.9))",
                      width: BUTTON_SIZE,
                      height: BUTTON_SIZE,
                      "&.MuiIconButton-sizeSmall .MuiSvgIcon-root": {
                        fontSize: ICON_SIZE,
                      },
                      "&:hover": !template.is_public
                        ? {
                            bgcolor: getColorWithOpacity(
                              theme,
                              "error.main",
                              0.6
                            ),
                          }
                        : {},
                      "&:disabled": {
                        color: "rgba(0, 0, 0, 0.3)",
                        filter: "drop-shadow(0 0 4px rgba(255, 255, 255, 0.5))",
                      },
                    }}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Tooltip>
              )}
            </Box>
          )}
        </Box>
      </Card>
    );
  },
  arePropsEqual
);

TemplateThumbnail.displayName = "TemplateThumbnail";

export default TemplateThumbnail;
