/**
 * DynamicComparisonView Component
 *
 * Universal comparison component for the schema-driven profile versioning UI.
 * Shows inline differences between two versions of a profile item.
 *
 * Features:
 * - Version selector dropdowns to choose which versions to compare
 * - Inline diff view showing only changed fields
 * - Side-by-side comparison with strikethrough for removed content
 * - Green highlight for additions, red for removals
 * - Compact view that only shows what changed
 * - Summary of changed fields count
 * - Mobile responsive (stacks vertically)
 *
 */

"use client";

import React, { useMemo, useState } from "react";
import {
  Box,
  Typography,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Stack,
  Chip,
  useTheme,
  useMediaQuery,
  alpha,
  SelectChangeEvent,
  Divider,
  Button,
  Paper,
} from "@mui/material";
import {
  ArrowForward as ArrowForwardIcon,
  Person as PersonIcon,
  SmartToy as SmartToyIcon,
  FileDownload as ImportIcon,
  CheckCircle as CheckCircleIcon,
  Remove as RemoveIcon,
  Add as AddIcon,
  Close as CloseIcon,
} from "@mui/icons-material";
import { format } from "date-fns";
import { isEqual } from "lodash";

import { FieldDefinition } from "@/types/profile-schema.types";
import { ItemVersion } from "@/types/profile-schema.types";
import { DynamicFieldView } from "./DynamicFieldView";
import { useUserSettingsStore } from "@/store/userSettingsStore";

export interface DynamicComparisonViewProps {
  /** All available versions for comparison */
  versions: ItemVersion[];

  /** Field definitions from schema */
  fields: FieldDefinition[];

  /** Initially selected old version ID (defaults to second newest) */
  initialOldVersionId?: string;

  /** Initially selected new version ID (defaults to newest) */
  initialNewVersionId?: string;

  /** Callback when version selection changes */
  onVersionChange?: (oldVersionId: string, newVersionId: string) => void;

  /** Callback when changes are applied (returns merged data) */
  onApplyChanges?: (mergedData: Record<string, unknown>) => void;

  /** Show advanced version selector (default: false) */
  showAdvancedMode?: boolean;

  /** Additional CSS class name */
  className?: string;
}

const creatorConfig = {
  USER: {
    icon: PersonIcon,
    label: "You",
    color: "primary" as const,
  },
  AGENT: {
    icon: SmartToyIcon,
    label: "AI",
    color: "info" as const,
  },
  IMPORT: {
    icon: ImportIcon,
    label: "Import",
    color: "secondary" as const,
  },
};

/**
 * DynamicComparisonView Component
 *
 * Renders a field-by-field comparison between two versions.
 */
export const DynamicComparisonView: React.FC<DynamicComparisonViewProps> = ({
  versions,
  fields,
  initialOldVersionId,
  initialNewVersionId,
  onVersionChange,
  onApplyChanges,
  showAdvancedMode = false,
  className,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  // Get advanced mode from global settings
  const { advancedMode: globalAdvancedMode } = useUserSettingsStore();

  // Track field-level decisions (fieldKey -> 'accept' | 'discard' | null)
  const [fieldDecisions, setFieldDecisions] = useState<
    Record<string, "accept" | "discard" | null>
  >({});

  // Local advanced mode toggle (respects global setting, can be overridden temporarily)
  const [advancedModeEnabled, setAdvancedModeEnabled] = useState(false);

  // Sync with global setting on mount and when it changes
  React.useEffect(() => {
    setAdvancedModeEnabled(showAdvancedMode || globalAdvancedMode);
  }, [showAdvancedMode, globalAdvancedMode]);

  // Sort versions by version number descending (newest first)
  const sortedVersions = useMemo(() => {
    return [...versions].sort((a, b) => b.version - a.version);
  }, [versions]);

  // Initialize selected versions
  const [oldVersionId, setOldVersionId] = useState<string>(() => {
    if (initialOldVersionId) return initialOldVersionId;
    // Default to second newest version
    return sortedVersions.length > 1
      ? sortedVersions[1].id
      : sortedVersions[0]?.id || "";
  });

  const [newVersionId, setNewVersionId] = useState<string>(() => {
    if (initialNewVersionId) return initialNewVersionId;
    // Default to newest version
    return sortedVersions[0]?.id || "";
  });

  // Get selected versions
  const oldVersion = useMemo(() => {
    return versions.find((v) => v.id === oldVersionId);
  }, [versions, oldVersionId]);

  const newVersion = useMemo(() => {
    return versions.find((v) => v.id === newVersionId);
  }, [versions, newVersionId]);

  // Calculate field changes
  const fieldChanges = useMemo(() => {
    if (!oldVersion || !newVersion) return [];

    // Helper to check if a value is effectively empty
    const isEmpty = (value: unknown): boolean => {
      if (value === null || value === undefined || value === "") return true;
      if (Array.isArray(value) && value.length === 0) return true;
      if (typeof value === "object" && Object.keys(value as object).length === 0) return true;
      return false;
    };

    return fields
      .filter((field) => field.showInComparison !== false)
      .map((field) => {
        const oldData = oldVersion.data as Record<string, unknown>;
        const newData = newVersion.data as Record<string, unknown>;
        const oldValue = oldData[field.key];
        const newValue = newData[field.key];
        const hasChanged = !isEqual(oldValue, newValue);

        return {
          field,
          oldValue,
          newValue,
          hasChanged,
          isBothEmpty: isEmpty(oldValue) && isEmpty(newValue),
        };
      });
  }, [oldVersion, newVersion, fields]);

  // Count changed fields (excluding both-empty fields)
  const changedFieldsCount = useMemo(() => {
    return fieldChanges.filter((fc) => fc.hasChanged && !fc.isBothEmpty).length;
  }, [fieldChanges]);

  // Filter to only show changed fields (excluding both-empty fields)
  const changedFields = useMemo(() => {
    return fieldChanges.filter((fc) => fc.hasChanged && !fc.isBothEmpty);
  }, [fieldChanges]);

  // Count accepted/discarded fields
  const acceptedCount = useMemo(() => {
    return Object.values(fieldDecisions).filter((d) => d === "accept").length;
  }, [fieldDecisions]);

  const discardedCount = useMemo(() => {
    return Object.values(fieldDecisions).filter((d) => d === "discard").length;
  }, [fieldDecisions]);

  const pendingCount = changedFieldsCount - acceptedCount - discardedCount;

  // Handle version selection changes
  const handleOldVersionChange = (event: SelectChangeEvent<string>) => {
    const newOldVersionId = event.target.value;
    setOldVersionId(newOldVersionId);
    setFieldDecisions({}); // Reset decisions when versions change
    if (onVersionChange) {
      onVersionChange(newOldVersionId, newVersionId);
    }
  };

  const handleNewVersionChange = (event: SelectChangeEvent<string>) => {
    const newNewVersionId = event.target.value;
    setNewVersionId(newNewVersionId);
    setFieldDecisions({}); // Reset decisions when versions change
    if (onVersionChange) {
      onVersionChange(oldVersionId, newNewVersionId);
    }
  };

  // Handle field-level accept/discard
  const handleAcceptField = (fieldKey: string) => {
    setFieldDecisions((prev) => ({ ...prev, [fieldKey]: "accept" }));
  };

  const handleDiscardField = (fieldKey: string) => {
    setFieldDecisions((prev) => ({ ...prev, [fieldKey]: "discard" }));
  };

  const handleResetField = (fieldKey: string) => {
    setFieldDecisions((prev) => {
      const updated = { ...prev };
      delete updated[fieldKey];
      return updated;
    });
  };

  // Handle accept all / discard all
  const handleAcceptAll = () => {
    const allDecisions: Record<string, "accept" | "discard" | null> = {};
    changedFields.forEach(({ field }) => {
      allDecisions[field.key] = "accept";
    });
    setFieldDecisions(allDecisions);
  };

  const handleDiscardAll = () => {
    const allDecisions: Record<string, "accept" | "discard" | null> = {};
    changedFields.forEach(({ field }) => {
      allDecisions[field.key] = "discard";
    });
    setFieldDecisions(allDecisions);
  };

  // Apply changes
  const handleApplyChanges = () => {
    if (!oldVersion || !newVersion || !onApplyChanges) return;

    // Start with old version data
    const mergedData = { ...(oldVersion.data as Record<string, unknown>) };

    // Apply accepted changes from new version
    changedFields.forEach(({ field, newValue }) => {
      const decision = fieldDecisions[field.key];
      if (decision === "accept") {
        mergedData[field.key] = newValue;
      }
      // If 'discard' or null, keep old value (already in mergedData)
    });

    onApplyChanges(mergedData);
  };

  // Format version label for dropdown (user-friendly)
  const formatVersionLabel = (version: ItemVersion) => {
    const config = creatorConfig[version.created_by];
    const timestamp = format(new Date(version.created_at), "MMM d, yyyy");

    // Determine friendly label
    let label = "";
    if (version.status === "ACTIVE") {
      label = "Current Version";
    } else if (version.status === "DRAFT") {
      label = config.label === "AI" ? "AI Suggestion" : "Your Draft";
    } else {
      label = `Previous Version`; // SUPERSEDED
    }

    return `${label} • ${timestamp}`;
  };

  // Render creator badge
  const renderCreatorBadge = (version: ItemVersion) => {
    const config = creatorConfig[version.created_by];
    const Icon = config.icon;

    return (
      <Chip
        icon={<Icon sx={{ fontSize: "0.875rem" }} />}
        label={config.label}
        size="small"
        color={config.color}
        sx={{
          height: 22,
          fontSize: "0.75rem",
          fontWeight: 500,
        }}
      />
    );
  };

  if (versions.length < 2) {
    return (
      <Box className={className} sx={{ p: 3, textAlign: "center" }}>
        <Typography variant="body2" color="text.secondary">
          At least two versions are required for comparison.
        </Typography>
      </Box>
    );
  }

  if (!oldVersion || !newVersion) {
    return (
      <Box className={className} sx={{ p: 3, textAlign: "center" }}>
        <Typography variant="body2" color="text.secondary">
          Unable to load selected versions.
        </Typography>
      </Box>
    );
  }

  return (
    <Box className={className}>
      {/* Header with version info and advanced toggle */}
      <Paper
        elevation={0}
        sx={{
          p: 2,
          mb: 2,
          bgcolor: alpha(theme.palette.primary.main, 0.03),
          border: 1,
          borderColor: "divider",
        }}
      >
        {advancedModeEnabled ? (
          // Advanced Mode: Show version selectors
          <Stack
            direction={isMobile ? "column" : "row"}
            spacing={2}
            alignItems={isMobile ? "stretch" : "center"}
            justifyContent="space-between"
            sx={{ width: "100%" }}
          >
            {/* Old Version Selector */}
            <FormControl sx={{ flex: 1, minWidth: isMobile ? "auto" : 200 }}>
              <InputLabel id="old-version-label">Compare From</InputLabel>
              <Select
                labelId="old-version-label"
                id="old-version-select"
                value={oldVersionId}
                label="Compare From"
                onChange={handleOldVersionChange}
                size="small"
              >
                {sortedVersions.map((version) => (
                  <MenuItem key={version.id} value={version.id}>
                    {formatVersionLabel(version)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            {/* Arrow Indicator */}
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "text.secondary",
                flexShrink: 0,
                px: 1,
              }}
            >
              <ArrowForwardIcon />
            </Box>

            {/* New Version Selector */}
            <FormControl sx={{ flex: 1, minWidth: isMobile ? "auto" : 200 }}>
              <InputLabel id="new-version-label">Compare To</InputLabel>
              <Select
                labelId="new-version-label"
                id="new-version-select"
                value={newVersionId}
                label="Compare To"
                onChange={handleNewVersionChange}
                size="small"
              >
                {sortedVersions.map((version) => (
                  <MenuItem key={version.id} value={version.id}>
                    {formatVersionLabel(version)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
        ) : (
          // Simple Mode: Show fixed labels with advanced toggle
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            spacing={2}
            sx={{ width: "100%" }}
          >
            <Stack
              direction="row"
              alignItems="center"
              spacing={2}
              sx={{ flex: 1, justifyContent: "space-between" }}
            >
              <Typography
                variant="body2"
                color="text.secondary"
                fontWeight={500}
              >
                {formatVersionLabel(oldVersion!)}
              </Typography>
              <ArrowForwardIcon
                sx={{
                  color: "text.secondary",
                  fontSize: "1.25rem",
                  flexShrink: 0,
                }}
              />
              <Typography
                variant="body2"
                color="text.secondary"
                fontWeight={500}
              >
                {formatVersionLabel(newVersion!)}
              </Typography>
            </Stack>

            {versions.length > 2 && (
              <Button
                size="small"
                onClick={() => setAdvancedModeEnabled(true)}
                sx={{ fontSize: "0.75rem", flexShrink: 0 }}
              >
                Compare Other Versions
              </Button>
            )}
          </Stack>
        )}
      </Paper>

      {/* Summary */}
      {changedFieldsCount === 0 ? (
        <Box sx={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          gap: 1.5, 
          p: 3,
          borderRadius: 1,
          bgcolor: alpha(theme.palette.success.main, 0.05),
          border: `1px solid ${alpha(theme.palette.success.main, 0.3)}`
        }}>
          <CheckCircleIcon sx={{ color: 'success.main' }} />
          <Typography variant="body2" fontWeight={500} color="text.secondary">
            No changes between these versions
          </Typography>
        </Box>
      ) : (
        <>
          {/* Changes Summary */}
          <Box sx={{ mb: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {changedFieldsCount === 1
                ? "1 field changed"
                : `${changedFieldsCount} fields changed`}
            </Typography>
          </Box>

          {/* Inline Diff View - Only Changed Fields */}
          <Stack spacing={1.5}>
            {changedFields.map(({ field, oldValue, newValue }) => {
              const decision = fieldDecisions[field.key];
              const isAccepted = decision === "accept";
              const isDiscarded = decision === "discard";
              const isPending = !decision;

              return (
                <Paper
                  key={field.key}
                  elevation={0}
                  sx={{
                    border: 2,
                    borderColor: isAccepted
                      ? "success.main"
                      : isDiscarded
                      ? "error.main"
                      : "divider",
                    borderRadius: 1,
                    overflow: "hidden",
                    transition: "all 0.2s ease-in-out",
                    ...(isAccepted && {
                      bgcolor: alpha(theme.palette.success.main, 0.02),
                    }),
                    ...(isDiscarded && {
                      bgcolor: alpha(theme.palette.error.main, 0.02),
                    }),
                  }}
                >
                  {/* Field Label */}
                  <Box
                    sx={{
                      px: 2,
                      py: 1,
                      bgcolor: isAccepted
                        ? alpha(theme.palette.success.main, 0.1)
                        : isDiscarded
                        ? alpha(theme.palette.error.main, 0.1)
                        : alpha(theme.palette.action.hover, 0.3),
                      borderBottom: 1,
                      borderColor: "divider",
                    }}
                  >
                    <Stack
                      direction="row"
                      alignItems="center"
                      justifyContent="space-between"
                      flexWrap="wrap"
                      gap={1}
                    >
                      <Typography variant="subtitle2" fontWeight={600}>
                        {field.label}
                      </Typography>

                      <Stack direction="row" spacing={0.5}>
                        {isAccepted && (
                          <Chip
                            icon={
                              <CheckCircleIcon sx={{ fontSize: "0.875rem" }} />
                            }
                            label="Accepted"
                            size="small"
                            color="success"
                            onDelete={() => handleResetField(field.key)}
                            sx={{ height: 24, fontWeight: 600 }}
                          />
                        )}
                        {isDiscarded && (
                          <Chip
                            icon={<CloseIcon sx={{ fontSize: "0.875rem" }} />}
                            label="Discarded"
                            size="small"
                            color="error"
                            onDelete={() => handleResetField(field.key)}
                            sx={{ height: 24, fontWeight: 600 }}
                          />
                        )}
                        {isPending && (
                          <>
                            <Button
                              size="small"
                              variant="contained"
                              color="success"
                              startIcon={
                                <CheckCircleIcon
                                  sx={{ fontSize: "0.875rem" }}
                                />
                              }
                              onClick={() => handleAcceptField(field.key)}
                              sx={{
                                minWidth: "auto",
                                px: 1.5,
                                py: 0.5,
                                fontSize: "0.75rem",
                              }}
                            >
                              Accept
                            </Button>
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              startIcon={
                                <CloseIcon sx={{ fontSize: "0.875rem" }} />
                              }
                              onClick={() => handleDiscardField(field.key)}
                              sx={{
                                minWidth: "auto",
                                px: 1.5,
                                py: 0.5,
                                fontSize: "0.75rem",
                              }}
                            >
                              Discard
                            </Button>
                          </>
                        )}
                      </Stack>
                    </Stack>
                  </Box>

                  {/* Inline Comparison */}
                  <Box sx={{ p: 2 }}>
                    <Stack
                      direction={isMobile ? "column" : "row"}
                      spacing={2}
                      divider={
                        !isMobile ? (
                          <Divider orientation="vertical" flexItem />
                        ) : (
                          <Divider orientation="horizontal" flexItem />
                        )
                      }
                    >
                      {/* Old Value (Removed) */}
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Stack
                          direction="row"
                          alignItems="center"
                          spacing={0.5}
                          mb={1}
                        >
                          <RemoveIcon
                            sx={{
                              fontSize: "1rem",
                              color: "error.main",
                            }}
                          />
                          <Typography
                            variant="caption"
                            color="error.main"
                            fontWeight={600}
                            sx={{
                              textTransform: "uppercase",
                              letterSpacing: 0.5,
                            }}
                          >
                            Old Value
                          </Typography>
                          {renderCreatorBadge(oldVersion)}
                        </Stack>
                        <Box
                          sx={{
                            p: 1.5,
                            bgcolor: alpha(theme.palette.error.main, 0.05),
                            borderRadius: 1,
                            border: 1,
                            borderColor: alpha(theme.palette.error.main, 0.2),
                            position: "relative",
                            "&::before": {
                              content: '""',
                              position: "absolute",
                              top: 0,
                              left: 0,
                              bottom: 0,
                              width: 3,
                              bgcolor: "error.main",
                            },
                          }}
                        >
                          <Box
                            sx={{
                              textDecoration: "line-through",
                              opacity: 0.7,
                            }}
                          >
                            <DynamicFieldView
                              field={field}
                              value={oldValue}
                              hideLabel
                              showEmpty
                              compact
                            />
                          </Box>
                        </Box>
                      </Box>

                      {/* New Value (Added) */}
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Stack
                          direction="row"
                          alignItems="center"
                          spacing={0.5}
                          mb={1}
                        >
                          <AddIcon
                            sx={{
                              fontSize: "1rem",
                              color: "success.main",
                            }}
                          />
                          <Typography
                            variant="caption"
                            color="success.main"
                            fontWeight={600}
                            sx={{
                              textTransform: "uppercase",
                              letterSpacing: 0.5,
                            }}
                          >
                            New Value
                          </Typography>
                          {renderCreatorBadge(newVersion)}
                        </Stack>
                        <Box
                          sx={{
                            p: 1.5,
                            bgcolor: alpha(theme.palette.success.main, 0.05),
                            borderRadius: 1,
                            border: 1,
                            borderColor: alpha(theme.palette.success.main, 0.2),
                            position: "relative",
                            "&::before": {
                              content: '""',
                              position: "absolute",
                              top: 0,
                              left: 0,
                              bottom: 0,
                              width: 3,
                              bgcolor: "success.main",
                            },
                          }}
                        >
                          <DynamicFieldView
                            field={field}
                            value={newValue}
                            hideLabel
                            showEmpty
                            compact
                          />
                        </Box>
                      </Box>
                    </Stack>
                  </Box>
                </Paper>
              );
            })}
          </Stack>

          {/* Action Bar */}
          <Paper
            elevation={0}
            sx={{
              mt: 3,
              p: 2,
              bgcolor: alpha(theme.palette.primary.main, 0.03),
              border: 1,
              borderColor: "divider",
            }}
          >
            <Stack spacing={2}>
              {/* Status Summary */}
              <Stack
                direction={isMobile ? "column" : "row"}
                spacing={2}
                alignItems={isMobile ? "stretch" : "center"}
                justifyContent="space-between"
              >
                <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
                  <Chip
                    icon={<CheckCircleIcon />}
                    label={`${acceptedCount} Accepted`}
                    size="small"
                    color="success"
                    variant={acceptedCount > 0 ? "filled" : "outlined"}
                  />
                  <Chip
                    icon={<CloseIcon />}
                    label={`${discardedCount} Discarded`}
                    size="small"
                    color="error"
                    variant={discardedCount > 0 ? "filled" : "outlined"}
                  />
                  <Chip
                    label={`${pendingCount} Pending`}
                    size="small"
                    color="default"
                    variant={pendingCount > 0 ? "filled" : "outlined"}
                  />
                </Stack>

                {/* Quick Actions */}
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={handleAcceptAll}
                    disabled={acceptedCount === changedFieldsCount}
                  >
                    Accept All
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={handleDiscardAll}
                    disabled={discardedCount === changedFieldsCount}
                  >
                    Discard All
                  </Button>
                </Stack>
              </Stack>

              {/* Apply Button */}
              <Box>
                <Button
                  fullWidth={isMobile}
                  variant="contained"
                  size="large"
                  onClick={handleApplyChanges}
                  disabled={pendingCount > 0 || !onApplyChanges}
                  startIcon={<CheckCircleIcon />}
                >
                  {acceptedCount === 0 && discardedCount > 0
                    ? "Keep Original (Discard All Changes)"
                    : `Apply ${acceptedCount} Change${
                        acceptedCount !== 1 ? "s" : ""
                      }`}
                </Button>
                {pendingCount > 0 ? (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ mt: 1, display: "block" }}
                  >
                    Please review all {pendingCount} pending field
                    {pendingCount !== 1 ? "s" : ""} before applying
                  </Typography>
                ) : acceptedCount === 0 ? (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ mt: 1, display: "block" }}
                  >
                    All changes will be discarded. Original data will be kept.
                  </Typography>
                ) : null}
              </Box>
            </Stack>
          </Paper>
        </>
      )}
    </Box>
  );
};

export default DynamicComparisonView;
