/**
 * DynamicFieldView Component
 *
 * Universal field component for view mode in the schema-driven profile versioning UI.
 * Renders field values in read-only format based on field type from schema definitions.
 *
 * Supports all field types:
 * - text, textarea, email, phone, url
 * - date, dateRange
 * - select, multiSelect
 * - number, boolean
 * - richText
 * - highlights (array of strings)
 * - links (array of key-value pairs)
 * - metadata (JSON object)
 *
 * Features:
 * - Format dates, links, and other special types
 * - Handle empty values gracefully
 * - Consistent MUI theme styling
 * - Mobile responsive
 * - Accessibility support
 *
 * @see frontend/types/profile-schema.types.ts
 */

"use client";

import React, { useMemo } from "react";
import {
  Box,
  Typography,
  Chip,
  Link as MuiLink,
  useTheme,
  useMediaQuery,
  Stack,
} from "@mui/material";
import {
  CheckCircle as CheckIcon,
  Cancel as CancelIcon,
  Link as LinkIcon,
  CalendarToday as CalendarIcon,
  Email as EmailIcon,
  Phone as PhoneIcon,
  Language as UrlIcon,
} from "@mui/icons-material";
import { format, parseISO, isValid } from "date-fns";

import { FieldDefinition } from "@/types/profile-schema.types";
import { ProfileLink } from "@/store/profileSlices/types";

export interface DynamicFieldViewProps {
  /** Field definition from schema */
  field: FieldDefinition;

  /** Current field value */
  value: unknown;

  /** Whether to show in compact mode (smaller spacing) */
  compact?: boolean;

  /** Additional CSS class name */
  className?: string;

  /** Whether to hide the label */
  hideLabel?: boolean;

  /** Whether to show empty state */
  showEmpty?: boolean;
}

/**
 * DynamicFieldView Component
 *
 * Renders the field value in read-only format based on field type.
 */
export const DynamicFieldView: React.FC<DynamicFieldViewProps> = ({
  field,
  value,
  compact = false,
  className,
  hideLabel = false,
  showEmpty = true,
}) => {
  const theme = useTheme();
  const _isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  // Check if value is empty
  const isEmpty = useMemo(() => {
    if (value === null || value === undefined) return true;
    if (typeof value === "string" && value.trim() === "") return true;
    if (Array.isArray(value) && value.length === 0) return true;
    if (typeof value === "object" && Object.keys(value).length === 0)
      return true;
    return false;
  }, [value]);

  // Format the value based on field type
  const formattedValue = useMemo((): React.ReactNode => {
    if (isEmpty) return null;

    // Use custom format function if provided
    if (field.format) {
      try {
        return field.format(value);
      } catch (error) {
        console.error(`Error formatting field ${field.key}:`, error);
        return String(value);
      }
    }

    // Default formatting based on field type
    switch (field.type) {
      case "date":
        return formatDate(value);

      case "dateRange":
        return formatDateRange(value);

      case "boolean":
        return value ? "Yes" : "No";

      case "multiSelect":
        return Array.isArray(value) ? value.join(", ") : String(value);

      case "select":
        // Find the label for the selected value
        const option = field.options?.find((opt) => opt.value === value);
        return option?.label || String(value);

      case "number":
        return typeof value === "number"
          ? value.toLocaleString()
          : String(value);

      case "email":
      case "phone":
      case "url":
      case "text":
      case "textarea":
      case "richText":
      default:
        return String(value);
    }
  }, [value, field, isEmpty]);

  // Render empty state
  if (isEmpty && !showEmpty) {
    return null;
  }

  if (isEmpty) {
    return (
      <Box className={className} sx={{ py: compact ? 0.5 : 1 }}>
        {!hideLabel && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", mb: 0.5, fontWeight: 500 }}
          >
            {field.label}
          </Typography>
        )}
        <Typography
          variant="body2"
          color="text.disabled"
          sx={{ fontStyle: "italic" }}
        >
          Not provided
        </Typography>
      </Box>
    );
  }

  // Render based on field type
  return (
    <Box className={className} sx={{ py: compact ? 0.5 : 1 }}>
      {!hideLabel && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", mb: 0.5, fontWeight: 500 }}
        >
          {field.label}
        </Typography>
      )}

      {renderFieldValue()}
    </Box>
  );

  /**
   * Render the field value based on type
   */
  function renderFieldValue() {
    switch (field.type) {
      case "boolean":
        return (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            {value ? (
              <CheckIcon color="success" fontSize="small" />
            ) : (
              <CancelIcon color="error" fontSize="small" />
            )}
            <Typography variant="body2" color="text.primary">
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
              sx={{
                textDecoration: "none",
                "&:hover": { textDecoration: "underline" },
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
              sx={{
                textDecoration: "none",
                "&:hover": { textDecoration: "underline" },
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
              sx={{
                textDecoration: "none",
                "&:hover": { textDecoration: "underline" },
              }}
            >
              {formattedValue}
            </MuiLink>
          </Box>
        );

      case "date":
        return (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <CalendarIcon fontSize="small" color="action" />
            <Typography variant="body2" color="text.primary">
              {formattedValue}
            </Typography>
          </Box>
        );

      case "dateRange":
        return (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <CalendarIcon fontSize="small" color="action" />
            <Typography variant="body2" color="text.primary">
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
                  <Typography variant="body2" color="text.primary">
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
                    sx={{
                      textDecoration: "none",
                      "&:hover": { textDecoration: "underline" },
                    }}
                  >
                    {link.key || link.value}
                  </MuiLink>
                </Box>
              ))}
          </Stack>
        );

      case "metadata":
        // Use the enhanced MetadataViewMode component with recursive rendering
        const MetadataViewMode = React.lazy(() =>
          import("./field-inline/metadata").then((m) => ({
            default: m.MetadataViewMode,
          }))
        );
        return (
          <React.Suspense
            fallback={
              <Box sx={{ p: 1.5, bgcolor: "action.hover", borderRadius: 1 }}>
                <Typography variant="body2" color="text.secondary">
                  Loading metadata...
                </Typography>
              </Box>
            }
          >
            <MetadataViewMode
              value={value as Record<string, unknown>}
              compact={compact}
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
            }}
          >
            {formattedValue}
          </Typography>
        );

      case "text":
      case "number":
      default:
        return (
          <Typography variant="body2" color="text.primary">
            {formattedValue}
          </Typography>
        );
    }
  }
};

/**
 * Format a date value
 */
function formatDate(value: unknown): string {
  if (!value) return "";

  try {
    const date = typeof value === "string" ? parseISO(value) : (value as Date);
    if (isValid(date)) {
      return format(date, "MMM d, yyyy");
    }
  } catch (error) {
    console.error("Error formatting date:", error);
  }

  return String(value);
}

/**
 * Format a date range value
 */
function formatDateRange(value: unknown): string {
  if (!value || typeof value !== "object") return "";

  const dateRange = value as { start_date?: unknown; end_date?: unknown };
  const { start_date, end_date } = dateRange;

  if (!start_date) return "";

  try {
    const start = formatDate(start_date);
    const end = end_date ? formatDate(end_date) : "Present";
    return `${start} - ${end}`;
  } catch (error) {
    console.error("Error formatting date range:", error);
    return `${start_date} - ${end_date || "Present"}`;
  }
}

export default DynamicFieldView;
