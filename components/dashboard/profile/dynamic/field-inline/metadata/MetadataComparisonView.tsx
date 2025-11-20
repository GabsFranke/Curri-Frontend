/**
 * MetadataComparisonView Component
 *
 * Side-by-side comparison of metadata objects for version comparison.
 * Shows added, removed, and changed fields.
 */

"use client";

import React from "react";
import { Box, Typography, Stack, Chip } from "@mui/material";
import {
  Add as AddIcon,
  Remove as RemoveIcon,
  Edit as EditIcon,
} from "@mui/icons-material";

interface MetadataComparisonViewProps {
  oldValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
}

type ChangeType = "added" | "removed" | "modified" | "unchanged";

interface FieldChange {
  key: string;
  oldValue?: unknown;
  newValue?: unknown;
  type: ChangeType;
}

export const MetadataComparisonView: React.FC<MetadataComparisonViewProps> = ({
  oldValue,
  newValue,
}) => {
  const safeOldValue = oldValue || {};
  const safeNewValue = newValue || {};
  const changes = computeChanges(safeOldValue, safeNewValue);

  // Check if both are empty
  const bothEmpty =
    Object.keys(safeOldValue).length === 0 &&
    Object.keys(safeNewValue).length === 0;

  if (bothEmpty) {
    return (
      <Box
        sx={{
          py: 1.5,
          px: 2,
          bgcolor: "action.hover",
          borderRadius: 1,
          border: "1px dashed",
          borderColor: "divider",
          textAlign: "center",
        }}
      >
        <Typography
          variant="body2"
          color="text.disabled"
          sx={{ fontStyle: "italic", fontSize: "0.875rem" }}
        >
          No metadata in either version
        </Typography>
      </Box>
    );
  }

  if (changes.length === 0) {
    return (
      <Typography
        variant="body2"
        color="text.disabled"
        sx={{ fontStyle: "italic", fontSize: "0.875rem" }}
      >
        No changes
      </Typography>
    );
  }

  return (
    <Stack spacing={0.75}>
      {changes.map((change) => (
        <Box
          key={change.key}
          sx={{
            display: "flex",
            alignItems: "flex-start",
            gap: 1,
            py: 0.75,
            px: 1,
            borderRadius: 0.5,
            bgcolor: getBackgroundColor(change.type),
            border: "1px solid",
            borderColor: getBorderColor(change.type),
          }}
        >
          {/* Change Icon */}
          <Box sx={{ pt: 0.25 }}>
            {change.type === "added" && (
              <AddIcon sx={{ fontSize: 16, color: "success.main" }} />
            )}
            {change.type === "removed" && (
              <RemoveIcon sx={{ fontSize: 16, color: "error.main" }} />
            )}
            {change.type === "modified" && (
              <EditIcon sx={{ fontSize: 16, color: "warning.main" }} />
            )}
          </Box>

          {/* Key */}
          <Typography
            variant="caption"
            sx={{
              fontWeight: 600,
              color: "primary.main",
              minWidth: 100,
              flexShrink: 0,
              fontFamily: "monospace",
              pt: 0.25,
            }}
          >
            {change.key}:
          </Typography>

          {/* Values */}
          <Box sx={{ flex: 1 }}>
            {change.type === "modified" ? (
              <Stack spacing={0.5}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                  <Chip
                    label="Old"
                    size="small"
                    sx={{ height: 18, fontSize: "0.65rem" }}
                  />
                  <Typography
                    variant="body2"
                    sx={{
                      fontSize: "0.875rem",
                      color: "text.secondary",
                      textDecoration: "line-through",
                      fontFamily: isObject(change.oldValue)
                        ? "monospace"
                        : "inherit",
                    }}
                  >
                    {formatValue(change.oldValue)}
                  </Typography>
                </Box>
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                  <Chip
                    label="New"
                    size="small"
                    color="primary"
                    sx={{ height: 18, fontSize: "0.65rem" }}
                  />
                  <Typography
                    variant="body2"
                    sx={{
                      fontSize: "0.875rem",
                      fontWeight: 500,
                      fontFamily: isObject(change.newValue)
                        ? "monospace"
                        : "inherit",
                    }}
                  >
                    {formatValue(change.newValue)}
                  </Typography>
                </Box>
              </Stack>
            ) : (
              <Typography
                variant="body2"
                sx={{
                  fontSize: "0.875rem",
                  wordBreak: "break-word",
                  fontFamily: isObject(change.newValue || change.oldValue)
                    ? "monospace"
                    : "inherit",
                }}
              >
                {formatValue(change.newValue || change.oldValue)}
              </Typography>
            )}
          </Box>
        </Box>
      ))}
    </Stack>
  );
};

/**
 * Compute changes between two metadata objects
 */
function computeChanges(
  oldObj: Record<string, unknown>,
  newObj: Record<string, unknown>
): FieldChange[] {
  const changes: FieldChange[] = [];
  const allKeys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);

  allKeys.forEach((key) => {
    const oldVal = oldObj[key];
    const newVal = newObj[key];

    if (!(key in oldObj)) {
      changes.push({ key, newValue: newVal, type: "added" });
    } else if (!(key in newObj)) {
      changes.push({ key, oldValue: oldVal, type: "removed" });
    } else if (JSON.stringify(oldVal) !== JSON.stringify(newVal)) {
      changes.push({
        key,
        oldValue: oldVal,
        newValue: newVal,
        type: "modified",
      });
    } else {
      changes.push({
        key,
        oldValue: oldVal,
        newValue: newVal,
        type: "unchanged",
      });
    }
  });

  // Sort: added, modified, removed, unchanged
  return changes.sort((a, b) => {
    const order = { added: 0, modified: 1, removed: 2, unchanged: 3 };
    return order[a.type] - order[b.type];
  });
}

/**
 * Get background color based on change type
 */
function getBackgroundColor(type: ChangeType): string {
  switch (type) {
    case "added":
      return "success.lighter";
    case "removed":
      return "error.lighter";
    case "modified":
      return "warning.lighter";
    default:
      return "action.hover";
  }
}

/**
 * Get border color based on change type
 */
function getBorderColor(type: ChangeType): string {
  switch (type) {
    case "added":
      return "success.light";
    case "removed":
      return "error.light";
    case "modified":
      return "warning.light";
    default:
      return "divider";
  }
}

/**
 * Format a value for display
 */
function formatValue(val: unknown): string {
  if (val === null) return "null";
  if (val === undefined) return "undefined";
  if (typeof val === "boolean") return val ? "true" : "false";
  if (typeof val === "string") return val;
  if (typeof val === "number") return val.toString();
  if (Array.isArray(val)) return `[${val.length} items]`;
  if (typeof val === "object") return JSON.stringify(val, null, 2);
  return String(val);
}

/**
 * Check if value is an object
 */
function isObject(val: unknown): boolean {
  return val !== null && typeof val === "object";
}
