"use client";

import React, { memo } from "react";
import {
  Box,
  Card,
  CardContent,
  CardMedia,
  Typography,
  IconButton,
  Tooltip,
  Chip,
  useTheme,
} from "@mui/material";
import {
  Edit as EditIcon,
  Visibility as PreviewIcon,
  ContentCopy as DuplicateIcon,
  CheckCircle as ApplyIcon,
  Delete as DeleteIcon,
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

// Fixed image height percentage for consistent layout
const IMAGE_HEIGHT_PERCENTAGE = 60;
const CARD_HEIGHT = "240px";
const CARD_CONTENT_HEIGHT = "110px";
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

    // Generate a placeholder image URL or use the template's preview image
    const previewImageUrl =
      template.preview_image_url ||
      `https://via.placeholder.com/300x400/f8fafc/64748b?text=${encodeURIComponent(
        template.name
      )}`;

    const handleSelect = () => {
      if (onSelect) {
        onSelect(template);
      }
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
        }}
        onClick={handleSelect}
      >
        {/* Template Preview Image */}
        <Box
          sx={{
            position: "relative",
            height: `${IMAGE_HEIGHT_PERCENTAGE}%`,
            overflow: "hidden",
          }}
        >
          <CardMedia
            component="img"
            image={previewImageUrl}
            alt={`${template.name} template preview`}
            sx={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              bgcolor: "grey.50",
            }}
          />
        </Box>

        {/* Template Info */}
        <CardContent
          sx={{
            p: 1,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            height: CARD_CONTENT_HEIGHT,
            "&:last-child": {
              pb: 1,
            },
          }}
        >
          {/* Template Name & Styles */}
          <Typography
            variant={size === "small" ? "body2" : "subtitle2"}
            fontWeight={selected ? 600 : 500}
            color={selected ? "primary.main" : "text.primary"}
            sx={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              mb: 0.5,
              width: "90%",
              textAlign: "center",
            }}
          >
            {template.name}
          </Typography>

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
                    }}
                  />
                )}
              </>
            ) : (
              <Typography
                variant="caption"
                color="text.disabled"
                sx={{ fontSize: "0.625rem" }}
              >
                No styles
              </Typography>
            )}
            {template.is_public && (
              <Chip
                label="Public"
                size="small"
                variant="filled"
                color="info"
                sx={{
                  fontSize: { xs: "0.625rem", sm: "0.65rem" },
                  height: { xs: 18, sm: 20 },
                }}
              />
            )}
          </Box>
          {/* 
          {template.description && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                display: "-webkit-box",
                WebkitLineClamp: { xs: 1, sm: 2 },
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
                lineHeight: 1.3,
                fontSize: { xs: "0.6875rem", sm: "0.75rem" },
              }}
            >
              {template.description}
            </Typography>
          )} */}

          {/* Action Buttons */}
          {showActions && (
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                mt: 1,
                pt: 1,
                borderTop: "1px solid",
                borderColor: "divider",
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  gap: 0.5,
                  width: "100%",
                  justifyContent: "space-between",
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
                        bgcolor: "action.hover",
                        width: BUTTON_SIZE,
                        height: BUTTON_SIZE,
                        p: 0,
                        "&.MuiIconButton-sizeSmall .MuiSvgIcon-root": {
                          fontSize: ICON_SIZE,
                        },
                        "&:hover": {
                          bgcolor: "success.light",
                          color: "success.main",
                        },
                        "&:disabled": {
                          bgcolor: "action.disabledBackground",
                          color: "action.disabled",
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
                        bgcolor: "action.hover",
                        width: BUTTON_SIZE,
                        height: BUTTON_SIZE,
                        "&.MuiIconButton-sizeSmall .MuiSvgIcon-root": {
                          fontSize: ICON_SIZE,
                        },
                        "&:hover": {
                          bgcolor: "primary.light",
                          color: "primary.main",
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
                      template.is_public
                        ? "Cannot edit public templates"
                        : "Edit"
                    }
                  >
                    <IconButton
                      size="small"
                      onClick={handleEdit}
                      disabled={template.is_public}
                      sx={{
                        bgcolor: "action.hover",
                        width: BUTTON_SIZE,
                        height: BUTTON_SIZE,
                        "&.MuiIconButton-sizeSmall .MuiSvgIcon-root": {
                          fontSize: ICON_SIZE,
                        },
                        "&:hover": !template.is_public
                          ? {
                              bgcolor: "primary.light",
                              color: "primary.main",
                            }
                          : {},
                        "&:disabled": {
                          bgcolor: "action.disabledBackground",
                          color: "action.disabled",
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
                        bgcolor: "action.hover",
                        width: BUTTON_SIZE,
                        height: BUTTON_SIZE,
                        "&.MuiIconButton-sizeSmall .MuiSvgIcon-root": {
                          fontSize: ICON_SIZE,
                        },
                        "&:hover": {
                          bgcolor: "secondary.light",
                          color: "secondary.main",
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
                        bgcolor: "action.hover",
                        width: BUTTON_SIZE,
                        height: BUTTON_SIZE,
                        "&.MuiIconButton-sizeSmall .MuiSvgIcon-root": {
                          fontSize: ICON_SIZE,
                        },
                        "&:hover": !template.is_public
                          ? {
                              bgcolor: "error.light",
                              color: "error.main",
                            }
                          : {},
                        "&:disabled": {
                          bgcolor: "action.disabledBackground",
                          color: "action.disabled",
                        },
                      }}
                    >
                      <DeleteIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                )}
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>
    );
  },
  arePropsEqual
);

TemplateThumbnail.displayName = "TemplateThumbnail";

export default TemplateThumbnail;
