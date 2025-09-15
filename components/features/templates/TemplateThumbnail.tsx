"use client";

import React from "react";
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

const getThumbnailDimensions = (size: "small" | "medium" | "large") => {
  switch (size) {
    case "small":
      return { width: 180, height: 240 };
    case "large":
      return { width: 260, height: 320 };
    default: // medium
      return { width: 220, height: 280 };
  }
};

const TemplateThumbnail: React.FC<TemplateThumbnailProps> = ({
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
  const { width, height } = getThumbnailDimensions(size);

  // Generate a placeholder image URL or use the template's preview image
  const previewImageUrl =
    template.preview_image_url ||
    `https://via.placeholder.com/${width}x${Math.round(
      height * 0.7
    )}/f8fafc/64748b?text=${encodeURIComponent(template.name)}`;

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
        width,
        height,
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
      <CardMedia
        component="img"
        height={Math.round(height * 0.55)}
        image={previewImageUrl}
        alt={`${template.name} template preview`}
        sx={{
          objectFit: "cover",
          bgcolor: "grey.50",
        }}
      />

      {/* Template Info */}
      <CardContent
        sx={{
          height: Math.round(height * 0.45),
          p: 1.5,
          pb: "12px !important",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        {/* Template Name & Styles */}
        <Box>
          <Typography
            variant="subtitle2"
            fontWeight={selected ? 600 : 500}
            color={selected ? "primary.main" : "text.primary"}
            sx={{
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              mb: 0.5,
            }}
          >
            {template.name}
          </Typography>

          <Box sx={{ display: "flex", gap: 0.5, mb: 0.5, flexWrap: "wrap" }}>
            {template.styles &&
              template.styles.length > 0 &&
              template.styles.map((style) => (
                <Chip
                  key={style.id}
                  label={style.name}
                  size="small"
                  variant="outlined"
                  sx={{
                    fontSize: "0.65rem",
                    height: 20,
                  }}
                />
              ))}
            {template.is_public && (
              <Chip
                label="Public"
                size="small"
                variant="filled"
                color="info"
                sx={{
                  fontSize: "0.65rem",
                  height: 20,
                }}
              />
            )}
          </Box>

          {template.description && (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
                lineHeight: 1.3,
              }}
            >
              {template.description}
            </Typography>
          )}
        </Box>

        {/* Action Buttons */}
        {showActions && (
          <Box
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              mt: 1,
              borderTop: "1px solid",
              borderColor: "divider",
            }}
          >
            <Box sx={{ display: "flex", gap: 1 }}>
              {onPreview && (
                <Tooltip title="Preview">
                  <IconButton
                    size="small"
                    onClick={handlePreview}
                    sx={{
                      p: 0.75,
                      bgcolor: "action.hover",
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
                    template.is_public ? "Cannot edit public templates" : "Edit"
                  }
                >
                  <span>
                    <IconButton
                      size="small"
                      onClick={handleEdit}
                      disabled={template.is_public}
                      sx={{
                        p: 0.75,
                        bgcolor: "action.hover",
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
                  </span>
                </Tooltip>
              )}

              {onDuplicate && (
                <Tooltip title="Duplicate">
                  <IconButton
                    size="small"
                    onClick={handleDuplicate}
                    sx={{
                      p: 0.75,
                      bgcolor: "action.hover",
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
                  <span>
                    <IconButton
                      size="small"
                      onClick={handleDelete}
                      disabled={template.is_public}
                      sx={{
                        p: 0.75,
                        bgcolor: "action.hover",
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
                  </span>
                </Tooltip>
              )}

              {onApply && (
                <Tooltip
                  title={
                    isActionEnabled ? "Apply to Active CV" : "No CV Selected"
                  }
                >
                  <span>
                    <IconButton
                      size="small"
                      onClick={handleApply}
                      disabled={!isActionEnabled}
                      sx={{
                        p: 0.75,
                        bgcolor: "action.hover",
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
                  </span>
                </Tooltip>
              )}
            </Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
};

export default TemplateThumbnail;
