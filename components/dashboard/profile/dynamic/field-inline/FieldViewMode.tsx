/**
 * View mode renderer for DynamicFieldInline
 */

"use client";

import React from "react";
import {
  Box,
  Typography,
  Chip,
  Link as MuiLink,
  useTheme,
  Stack,
  Tooltip,
} from "@mui/material";
import {
  Edit as EditIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  CalendarToday as CalendarIcon,
  Email as EmailIcon,
  Phone as PhoneIcon,
  Language as UrlIcon,
  OpenInNew as OpenInNewIcon,
} from "@mui/icons-material";

import { FieldDefinition } from "@/types/profile-schema.types";
import { ProfileLink } from "@/store/profileSlices/types";
import { HighlightsViewMode } from "./highlights/HighlightsViewMode";
import { LinksViewMode } from "./links/LinksViewMode";
import { MetadataViewMode } from "./metadata";

interface FieldViewModeProps {
  field: FieldDefinition;
  value: unknown;
  formattedValue: React.ReactNode;
  isEmpty: boolean;
  showEmpty: boolean;
  disabled: boolean;
  compact: boolean;
  hideLabel: boolean;
  onEdit: () => void;
  onChange?: (value: unknown) => Promise<void>;
}

export const FieldViewMode: React.FC<FieldViewModeProps> = ({
  field,
  value,
  formattedValue,
  isEmpty,
  showEmpty,
  disabled,
  compact,
  hideLabel,
  onEdit,
  onChange,
}) => {
  const theme = useTheme();

  // Stable handler for async updates
  const handleAsyncChange = React.useCallback(
    async (newValue: unknown) => {
      if (onChange) {
        await onChange(newValue);
      }
    },
    [onChange]
  );

  const renderFieldContent = () => {
    switch (field.type) {
      case "boolean":
        return (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            {value ? (
              <CheckCircleIcon color="success" fontSize="small" />
            ) : (
              <CancelIcon color="error" fontSize="small" />
            )}
            <Typography
              variant="body2"
              color="text.primary"
              sx={{ fontSize: "0.875rem" }}
            >
              {formattedValue}
            </Typography>
          </Box>
        );

      case "email":
        return (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <EmailIcon fontSize="small" color="action" />
            <MuiLink
              href={`mailto:${value}`}
              variant="body2"
              color="primary"
              onClick={(e) => e.stopPropagation()}
              sx={{
                textDecoration: "none",
                "&:hover": { textDecoration: "underline" },
                fontSize: "0.875rem",
              }}
            >
              {formattedValue}
            </MuiLink>
          </Box>
        );

      case "phone":
        return (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <PhoneIcon fontSize="small" color="action" />
            <MuiLink
              href={`tel:${value}`}
              variant="body2"
              color="primary"
              onClick={(e) => e.stopPropagation()}
              sx={{
                textDecoration: "none",
                "&:hover": { textDecoration: "underline" },
                fontSize: "0.875rem",
              }}
            >
              {formattedValue}
            </MuiLink>
          </Box>
        );

      case "url":
        return (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <UrlIcon fontSize="small" color="action" />
            <MuiLink
              href={String(value)}
              target="_blank"
              rel="noopener noreferrer"
              variant="body2"
              color="primary"
              onClick={(e) => e.stopPropagation()}
              sx={{
                textDecoration: "none",
                "&:hover": { textDecoration: "underline" },
                fontSize: "0.875rem",
              }}
            >
              {formattedValue}
            </MuiLink>
            <Tooltip title="Open in new tab">
              <OpenInNewIcon sx={{ fontSize: 12, color: "action.active" }} />
            </Tooltip>
          </Box>
        );

      case "date":
      case "dateRange":
        return (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <CalendarIcon fontSize="small" color="action" />
            <Typography
              variant="body2"
              color="text.primary"
              sx={{ fontSize: "0.875rem" }}
            >
              {formattedValue}
            </Typography>
          </Box>
        );

      case "multiSelect":
        return (
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            {Array.isArray(value) &&
              value.map((val, index) => {
                const option = field.options?.find((opt) => opt.value === val);
                return (
                  <Chip
                    key={index}
                    label={option?.label || val}
                    size="small"
                    variant="outlined"
                    sx={{ mb: 0.5 }}
                  />
                );
              })}
          </Stack>
        );

      case "select":
        return <Chip label={formattedValue} size="small" variant="outlined" />;

      case "highlights":
        // Use the new HighlightsViewMode component with inline editing
        // Highlights handles its own editing inline, no need to switch to edit mode
        return (
          <HighlightsViewMode
            value={(value as string[]) || []}
            compact={compact}
            readOnly={disabled || !onChange}
            onChange={onChange ? handleAsyncChange : undefined}
          />
        );

      case "links":
        // Use the new LinksViewMode component with inline editing
        // Links handles its own editing inline, no need to switch to edit mode
        return (
          <LinksViewMode
            value={(value as ProfileLink[]) || []}
            compact={compact}
            readOnly={disabled || !onChange}
            onChange={onChange ? handleAsyncChange : undefined}
          />
        );

      case "metadata":
        // Use the new MetadataViewMode component with inline editing
        // Metadata handles its own editing inline, no need to switch to edit mode
        return (
          <MetadataViewMode
            value={value as Record<string, unknown>}
            compact={compact}
            readOnly={disabled || !onChange}
            onChange={onChange ? handleAsyncChange : undefined}
          />
        );

      case "textarea":
      case "richText":
        return (
          <Typography
            variant="body2"
            color="text.primary"
            sx={{
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
              fontSize: "0.875rem",
              lineHeight: 1.5,
            }}
          >
            {formattedValue}
          </Typography>
        );

      case "text":
      case "number":
      default:
        return (
          <Typography
            variant="body2"
            color="text.primary"
            sx={{ fontSize: "0.875rem" }}
          >
            {formattedValue}
          </Typography>
        );
    }
  };

  // Metadata, highlights, and links fields handle their own inline editing, don't trigger edit mode
  const isInlineEditable =
    field.type === "metadata" ||
    field.type === "highlights" ||
    field.type === "links";
  const shouldShowEditIcon = !disabled && !isInlineEditable;
  const shouldTriggerEdit = !disabled && !isInlineEditable;

  return (
    <Box
      sx={{
        py: compact ? 0.5 : 1,
        px: 0.5,
        borderRadius: 0.5,
        transition: "all 0.15s ease-in-out",
        cursor: disabled || isInlineEditable ? "default" : "pointer",
        position: "relative",
        ...(!disabled &&
          !isInlineEditable && {
            "&:hover": {
              bgcolor: "action.hover",
              "& .edit-icon": {
                opacity: 1,
              },
            },
          }),
      }}
      onClick={() => shouldTriggerEdit && onEdit()}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          mb: 0.5,
        }}
      >
        {!hideLabel && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{
              fontWeight: 600,
              fontSize: "0.65rem",
              textTransform: "uppercase",
              letterSpacing: 0.5,
            }}
          >
            {field.label}
            {field.required && (
              <span style={{ color: theme.palette.error.main }}> *</span>
            )}
          </Typography>
        )}
        {shouldShowEditIcon && (
          <EditIcon
            className="edit-icon"
            sx={{
              fontSize: 14,
              color: "action.active",
              opacity: 0,
              transition: "opacity 0.15s ease-in-out",
            }}
          />
        )}
      </Box>

      {isEmpty && showEmpty && !isInlineEditable ? (
        <Typography
          variant="body2"
          color="text.disabled"
          sx={{ fontStyle: "italic", fontSize: "0.875rem" }}
        >
          {field.placeholder || "Not provided"}
        </Typography>
      ) : isEmpty && !isInlineEditable ? null : (
        renderFieldContent()
      )}
    </Box>
  );
};
