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
  Link as LinkIcon,
  CalendarToday as CalendarIcon,
  Email as EmailIcon,
  Phone as PhoneIcon,
  Language as UrlIcon,
  OpenInNew as OpenInNewIcon,
} from "@mui/icons-material";

import { FieldDefinition } from "@/types/profile-schema.types";
import { ProfileLink } from "@/store/profileSlices/types";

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
        return (
          <Box
            component="ul"
            sx={{
              m: 0,
              pl: 2.5,
              "& li": {
                mb: 0.5,
                "&:last-child": { mb: 0 },
              },
            }}
          >
            {Array.isArray(value) &&
              value.map((highlight, index) => (
                <li key={index}>
                  <Typography
                    variant="body2"
                    color="text.primary"
                    sx={{ fontSize: "0.875rem" }}
                  >
                    {highlight}
                  </Typography>
                </li>
              ))}
          </Box>
        );

      case "links":
        return (
          <Stack spacing={0.5}>
            {Array.isArray(value) &&
              value.map((link: ProfileLink, index) => (
                <Box
                  key={index}
                  sx={{ display: "flex", alignItems: "center", gap: 1 }}
                >
                  <LinkIcon fontSize="small" color="action" />
                  <MuiLink
                    href={link.value}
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
                    {link.key || link.value}
                  </MuiLink>
                </Box>
              ))}
          </Stack>
        );

      case "metadata":
        // Use the new MetadataViewMode component with inline editing
        // Metadata handles its own editing inline, no need to switch to edit mode
        const MetadataViewMode = React.lazy(() =>
          import("./metadata").then((m) => ({ default: m.MetadataViewMode }))
        );
        return (
          <React.Suspense
            fallback={
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ fontSize: "0.875rem" }}
                >
                  Loading...
                </Typography>
              </Box>
            }
          >
            <MetadataViewMode
              value={value as Record<string, unknown>}
              compact={compact}
              readOnly={disabled || !onChange}
              onChange={
                onChange
                  ? async (newValue) => {
                      await onChange(newValue);
                    }
                  : undefined
              }
            />
          </React.Suspense>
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

  // Metadata fields handle their own inline editing, don't trigger edit mode
  const isMetadata = field.type === "metadata";
  const shouldShowEditIcon = !disabled && !isMetadata;
  const shouldTriggerEdit = !disabled && !isMetadata;

  return (
    <Box
      sx={{
        py: compact ? 0.5 : 1,
        px: 0.5,
        borderRadius: 0.5,
        transition: "all 0.15s ease-in-out",
        cursor: disabled || isMetadata ? "default" : "pointer",
        position: "relative",
        ...(!disabled &&
          !isMetadata && {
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

      {isEmpty && showEmpty && !isMetadata ? (
        <Typography
          variant="body2"
          color="text.disabled"
          sx={{ fontStyle: "italic", fontSize: "0.875rem" }}
        >
          {field.placeholder || "Not provided"}
        </Typography>
      ) : isEmpty && !isMetadata ? null : (
        renderFieldContent()
      )}
    </Box>
  );
};
