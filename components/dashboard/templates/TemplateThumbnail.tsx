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
  FileOpen as FileOpenIcon,
  ContentCopy as DuplicateIcon,
  CheckCircle as ApplyIcon,
  Delete as DeleteIcon,
  Image as ImageIcon,
  Chat as ChatIcon,
} from "@mui/icons-material";
import { Template } from "@/types/style.types";
import { stylePatterns, getColorWithOpacity } from "@/styles/themeUtils";
import { useTemplateThumbnail } from "@/hooks/useTemplateThumbnail";
import { useChatContextStore } from "@/store/chatContextStore";
import { useUiStore } from "@/store/uiStore";
import { useSnackbar } from "@/hooks/useSnackbar";

interface TemplateThumbnailProps {
  template: Template;
  selected?: boolean;
  showActions?: boolean;
  size?: "small" | "medium" | "large";
  onSelect?: (template: Template) => void;
  onOpen?: (template: Template) => void;
  onDuplicate?: (template: Template) => void;
  onDelete?: (template: Template) => void;
  onApply?: (template: Template) => void;
  isActionEnabled?: boolean;
  /** `image`: the preview alone, for a card that shows the name and actions itself (the Templates gallery). */
  variant?: "card" | "image";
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
    prevProps.variant === nextProps.variant &&
    prevProps.onSelect === nextProps.onSelect &&
    prevProps.onOpen === nextProps.onOpen &&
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
    onOpen,
    onDuplicate,
    onDelete,
    onApply,
    isActionEnabled = false,
    variant = "card",
  }) => {
    const theme = useTheme();
    const [imageLoading, setImageLoading] = useState(true);
    const [imageError, setImageError] = useState(false);
    const addTemplateToContext = useChatContextStore(
      (state) => state.addTemplateToContext
    );
    const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
    const { showSnackbar } = useSnackbar();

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

    const handleOpen = (e: React.MouseEvent) => {
      e.stopPropagation();
      if (onOpen) {
        onOpen(template);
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

    const handleAddToChat = (e: React.MouseEvent) => {
      e.stopPropagation();
      addTemplateToContext({
        id: template.id,
        name: template.name,
        description: template.description,
      });
      setChatDrawerOpen(true);
      showSnackbar(`Added "${template.name}" to chat context`, "success");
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
              <Tooltip title="Add to Chat">
                <IconButton
                  size="small"
                  onClick={handleAddToChat}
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
                      bgcolor: getColorWithOpacity(theme, "info.main", 0.6),
                    },
                  }}
                >
                  <ChatIcon fontSize="small" />
                </IconButton>
              </Tooltip>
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
              {onOpen && (
                <Tooltip title="Open">
                  <IconButton
                    size="small"
                    onClick={handleOpen}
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
                    <FileOpenIcon fontSize="small" />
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
                          "grey.500",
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
