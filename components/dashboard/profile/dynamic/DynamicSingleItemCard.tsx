/**
 * DynamicSingleItemCard Component
 *
 * Specialized card component for single-item profile sections (AboutMe, SkillsSummary).
 * Extends DynamicItemCard functionality but removes delete button and uses full-width layout.
 *
 * Key Differences from DynamicItemCard:
 * - No delete button (single items cannot be deleted)
 * - Full-width layout (not in a list)
 * - Handles empty state for first-time creation
 * - Simplified action bar (no delete option)
 *
 * Features:
 * - Three display modes: view, edit, compare
 * - State badges for draft/conflict states
 * - Integrated version timeline
 * - Context-aware action bar
 * - Smooth transitions between modes
 * - Validation before save
 * - Mobile responsive
 *
 */

"use client";

import React, { useState, useMemo, useCallback } from "react";
import {
  Box,
  Card,
  CardContent,
  CardActions,
  Typography,
  Button,
  Stack,
  Chip,
  Grid,
  useTheme,
  alpha,
  CircularProgress,
  IconButton,
} from "@mui/material";
import {
  Close as CloseIcon,
  Compare as CompareIcon,
  Check as CheckIcon,
  Warning as WarningIcon,
} from "@mui/icons-material";

import {
  ProfileItem,
  SectionSchema,
  ValidationError,
  ItemDisplayMode,
  ItemVersion,
  isDraftItem,
  isAgentCreated,
} from "@/types/profile-schema.types";
import { DynamicFieldInline } from "./DynamicFieldInline";
import { VersionTimeline } from "./VersionTimeline";
import { DynamicComparisonView } from "./DynamicComparisonView";
import { useVersionStore } from "@/store/versionStore";
import { useSnackbar } from "@/hooks/useSnackbar";
import logger from "@/lib/logger";
import ConfirmationDialog from "@/components/common/ConfirmationDialog";
import {
  getStateBadgeConfig,
  getCardStyle,
  getCardHoverStyle,
  determineVisualState,
  getStateAriaLabel,
} from "./draftVisualStates";

export interface DynamicSingleItemCardProps<T = Record<string, unknown>> {
  /** Profile item with version metadata (null for empty state) */
  item: ProfileItem<T> | null;

  /** Section schema definition */
  schema: SectionSchema<T & Record<string, unknown>>;

  /** Version history for the item (optional, will use version store cache if not provided) */
  versions?: ItemVersion[];

  /** Callback when item is created (for first-time creation) */
  onCreate?: (data: T) => Promise<void>;

  /** Callback when item is updated */
  onUpdate?: (data: T) => Promise<void>;

  /** Callback when draft is accepted */
  onAccept?: () => Promise<void>;

  /** Callback when draft is rejected */
  onReject?: () => Promise<void>;

  /** Callback when conflict is resolved */
  onResolveConflict?: (chosenVersionId: string) => Promise<void>;

  /** Callback to trigger data revalidation */
  onRevalidate?: () => Promise<unknown>;

  /** Whether the card is in a loading state */
  loading?: boolean;

  /** Additional CSS class name */
  className?: string;
}

// Creator config is now imported from draftVisualStates

/**
 * DynamicSingleItemCard Component
 *
 * Renders a single-item profile section card with view, edit, and compare modes.
 * Handles empty state for first-time creation.
 */
export const DynamicSingleItemCard = <T = Record<string, unknown>,>({
  item,
  schema,
  versions: versionsProp,
  onCreate,
  onUpdate,
  onAccept,
  onReject,
  onResolveConflict: _onResolveConflict,
  onRevalidate,
  loading = false,
  className,
}: DynamicSingleItemCardProps<T>) => {
  const theme = useTheme();

  // Local state
  const [mode, setMode] = useState<ItemDisplayMode>("view");
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>(
    []
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [showAllFields, setShowAllFields] = useState(false);

  // Version store
  const { versionCache } = useVersionStore();

  // Snackbar for notifications
  const { showSnackbar } = useSnackbar();

  // Get version history from prop or cache
  const versions = useMemo(() => {
    if (!item) return [];
    // Use prop if provided, otherwise fall back to cache
    if (versionsProp) return versionsProp;
    return versionCache[item.version.canonical_id]?.versions || [];
  }, [versionsProp, versionCache, item]);

  // Version history is now loaded in bulk by DynamicSection parent component
  // No need to load individually here

  // Determine item state
  const isEmpty = !item;
  const isDraft = item ? isDraftItem(item) : false;
  const isConflict = item?.hasConflicts || false;

  // Check if there are meaningful versions to compare (must have a draft)
  const hasComparableVersions = useMemo(() => {
    return versions.some((v) => v.status === "DRAFT") && versions.length > 1;
  }, [versions]);

  // Auto-exit compare mode if versions become unavailable
  React.useEffect(() => {
    if (mode === "compare" && !hasComparableVersions) {
      setMode("view");
    }
  }, [mode, hasComparableVersions]);

  // Determine visual state
  const visualState = item
    ? determineVisualState(
        isDraft,
        isConflict,
        isAgentCreated(item),
        mode === "edit",
        item.hasDrafts // Pass hasDrafts to show "pending changes" state
      )
    : "active";

  // Handle mode changes
  const handleEnterCompareMode = useCallback(() => {
    setMode("compare");
  }, []);

  const handleExitCompareMode = useCallback(() => {
    setMode("view");
  }, []);

  // Handle field changes (inline editing)
  const handleFieldChange = useCallback(
    async (fieldKey: string, value: unknown) => {
      const newData = item
        ? {
            ...item.data,
            [fieldKey]: value,
          }
        : ({ [fieldKey]: value } as T);

      // Only validate the specific field being edited, not the entire item
      // This allows partial completion of items without blocking further edits
      const fieldDef = schema.fields.find((f) => f.key === fieldKey);
      if (fieldDef) {
        // Required validation for this field only
        if (
          fieldDef.required &&
          (value === null || value === undefined || value === "")
        ) {
          const error = `${fieldDef.label} is required`;
          showSnackbar(error, "warning");
          throw new Error(error);
        }

        // Custom validation rules for this field only
        if (fieldDef.validation) {
          for (const rule of fieldDef.validation) {
            if (rule.validator && !rule.validator(value)) {
              showSnackbar(rule.message, "warning");
              throw new Error(rule.message);
            }
          }
        }
      }

      setSaving(true);
      setError(null);

      try {
        // Use onCreate for new items, onUpdate for existing items
        if (item) {
          if (onUpdate) {
            await onUpdate(newData);
          }
        } else {
          if (onCreate) {
            await onCreate(newData);
          }
        }
        // Clear only errors for this field
        setValidationErrors((prev) => prev.filter((e) => e.field !== fieldKey));
        showSnackbar(
          item ? "Field updated successfully" : "Item created successfully",
          "success"
        );
      } catch (err) {
        logger.error("[DynamicSingleItemCard] Error saving field:", err);
        const errorMessage =
          err instanceof Error ? err.message : "Failed to save changes";
        setError(errorMessage);
        showSnackbar(errorMessage, "error");
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [item, schema.fields, onCreate, onUpdate, showSnackbar]
  );

  // Handle accept draft
  const handleAccept = useCallback(async () => {
    setSaving(true);
    setError(null);

    try {
      if (onAccept) {
        await onAccept();
      }
      showSnackbar("Draft accepted successfully", "success");
    } catch (err) {
      logger.error("[DynamicSingleItemCard] Error accepting draft:", err);
      const errorMessage =
        err instanceof Error ? err.message : "Failed to accept draft";
      setError(errorMessage);
      showSnackbar(errorMessage, "error");
    } finally {
      setSaving(false);
    }
  }, [onAccept, showSnackbar]);

  // Handle reject draft
  const handleRejectClick = useCallback(() => {
    setShowRejectDialog(true);
  }, []);

  const handleRejectConfirm = useCallback(async () => {
    setShowRejectDialog(false);
    setSaving(true);
    setError(null);

    try {
      if (onReject) {
        await onReject();
      }
      showSnackbar("Draft rejected successfully", "success");
    } catch (err) {
      logger.error("[DynamicSingleItemCard] Error rejecting draft:", err);
      const errorMessage =
        err instanceof Error ? err.message : "Failed to reject draft";
      setError(errorMessage);
      showSnackbar(errorMessage, "error");
    } finally {
      setSaving(false);
    }
  }, [onReject, showSnackbar]);

  const handleRejectCancel = useCallback(() => {
    setShowRejectDialog(false);
  }, []);

  // Get card styling based on state
  const cardStyle = useMemo(() => {
    return getCardStyle(visualState, theme);
  }, [visualState, theme]);

  // Render state badge
  const renderStateBadge = () => {
    const badgeConfig = getStateBadgeConfig(visualState);

    if (!badgeConfig) {
      return null;
    }

    const Icon = badgeConfig.icon;

    return (
      <Chip
        icon={<Icon sx={{ fontSize: "0.875rem" }} />}
        label={badgeConfig.label}
        size="small"
        color={badgeConfig.color}
        variant={badgeConfig.variant}
        sx={{ fontWeight: 600 }}
      />
    );
  };

  // Creator badge removed for simplification

  // Render action bar based on mode and state
  const renderActionBar = () => {
    // Compare mode
    if (mode === "compare") {
      return (
        <Button
          size="small"
          startIcon={<CloseIcon />}
          onClick={handleExitCompareMode}
          disabled={saving || loading}
        >
          Back to View
        </Button>
      );
    }

    // View mode - conflict state
    if (isConflict) {
      return (
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button
            size="small"
            variant="contained"
            color="error"
            startIcon={<WarningIcon />}
            onClick={() => {
              // TODO: Open conflict resolution dialog
              logger.info("[DynamicSingleItemCard] Resolve conflict clicked");
            }}
            disabled={saving || loading}
          >
            Resolve Conflict
          </Button>
        </Stack>
      );
    }

    // View mode - draft state
    if (isDraft) {
      return (
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button
            size="small"
            variant="contained"
            color="success"
            startIcon={saving ? <CircularProgress size={16} /> : <CheckIcon />}
            onClick={handleAccept}
            disabled={saving || loading}
          >
            Accept
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="error"
            startIcon={<CloseIcon />}
            onClick={handleRejectClick}
            disabled={saving || loading}
          >
            Reject
          </Button>
          {hasComparableVersions && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<CompareIcon />}
              onClick={handleEnterCompareMode}
              disabled={saving || loading}
            >
              Compare
            </Button>
          )}
        </Stack>
      );
    }

    // View mode - active state
    return (
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        {!isEmpty && hasComparableVersions && !isDraft && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<CompareIcon />}
            onClick={handleEnterCompareMode}
            disabled={saving || loading}
          >
            Compare
          </Button>
        )}
      </Stack>
    );
  };

  // Render empty state with inline editing capability
  if (isEmpty && mode === "view") {
    return (
      <Card
        className={className}
        sx={{
          border: "2px dashed",
          borderColor: "divider",
          bgcolor: alpha(theme.palette.primary.main, 0.02),
        }}
      >
        <CardContent>
          <Typography variant="h6" gutterBottom color="text.secondary">
            {schema.singleItemTitle || schema.title}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            You haven&apos;t added your {schema.title.toLowerCase()} yet. Click
            on any field below to start adding information.
          </Typography>

          {/* Show editable fields even in empty state */}
          <Grid container spacing={2}>
            {schema.fields
              .filter((field) => showAllFields || field.showInCard !== false)
              .map((field) => (
                <Grid
                  key={field.key}
                  size={{ xs: 12, sm: field.gridWidth || 12 }}
                >
                  <DynamicFieldInline
                    field={field}
                    value={undefined}
                    onChange={(value) => handleFieldChange(field.key, value)}
                    errors={validationErrors}
                    disabled={saving || loading}
                    compact
                  />
                </Grid>
              ))}
          </Grid>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card
      className={className}
      role="article"
      aria-label={getStateAriaLabel(visualState)}
      sx={{
        ...cardStyle,
        "&:hover": getCardHoverStyle(theme),
        "&:focus-visible": {
          outline: `2px solid ${theme.palette.primary.main}`,
          outlineOffset: "2px",
        },
      }}
    >
      <CardContent>
        {/* Header */}
        <Stack
          direction="row"
          alignItems="flex-start"
          justifyContent="space-between"
          spacing={2}
          mb={2}
        >
          <Box flex={1} minWidth={0}>
            <Typography variant="h6" component="h3" gutterBottom>
              {schema.singleItemTitle || schema.title}
            </Typography>
            {schema.description && (
              <Typography variant="body2" color="text.secondary">
                {schema.description}
              </Typography>
            )}
          </Box>

          <Stack direction="row" spacing={0.5} flexShrink={0}>
            {renderStateBadge()}
          </Stack>
        </Stack>

        {/* Error Message */}
        {error && (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              p: 1.5,
              mb: 2,
              borderRadius: 1,
              bgcolor: alpha(theme.palette.error.main, 0.05),
              border: `1px solid ${alpha(theme.palette.error.main, 0.2)}`,
            }}
          >
            <Typography variant="body2" color="error.main" sx={{ flex: 1 }}>
              {error}
            </Typography>
            <IconButton size="small" onClick={() => setError(null)}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
        )}

        {/* Show All Fields Toggle */}
        {mode === "view" &&
          item &&
          schema.fields.some((f) => f.showInCard === false) && (
            <Box sx={{ mb: 2 }}>
              <Button
                size="small"
                variant="text"
                onClick={() => setShowAllFields(!showAllFields)}
                sx={{ textTransform: "none", fontSize: "0.75rem" }}
              >
                {showAllFields ? "Hide" : "Show"} additional fields
              </Button>
            </Box>
          )}

        {/* Content Area */}
        <Box sx={{ transition: "all 0.3s ease-in-out" }}>
          {mode === "view" && item && (
            <Grid container spacing={2}>
              {schema.fields
                .filter((field) => showAllFields || field.showInCard !== false)
                .map((field) => (
                  <Grid
                    key={field.key}
                    size={{ xs: 12, sm: field.gridWidth || 12 }}
                  >
                    <DynamicFieldInline
                      field={field}
                      value={(item.data as Record<string, unknown>)[field.key]}
                      onChange={(value) => handleFieldChange(field.key, value)}
                      errors={validationErrors}
                      disabled={saving || loading || isDraft || isConflict}
                      compact
                    />
                  </Grid>
                ))}
            </Grid>
          )}

          {mode === "compare" && versions.length > 1 && item && (
            <DynamicComparisonView
              versions={versions}
              fields={schema.fields}
              initialNewVersionId={item.version.id}
              onApplyChanges={async (mergedData) => {
                setSaving(true);
                setError(null);

                try {
                  // Find the draft version from versions array
                  const draftVersion = versions.find((v) => v.status === "DRAFT");
                  
                  if (draftVersion) {
                    // We have a draft to update and accept
                    const versionApi = await import("@/lib/api/version");
                    
                    // Update the draft with merged data
                    await versionApi.updateDraft(
                      draftVersion.id,
                      mergedData,
                      true // userEdited
                    );
                    
                    // Accept the draft
                    await versionApi.promoteDraft(draftVersion.id);
                    
                    // Trigger revalidation to update UI
                    if (onRevalidate) {
                      await onRevalidate();
                    }
                  } else {
                    // No draft, just update the active version
                    if (onUpdate) {
                      await onUpdate(mergedData as T);
                    }
                  }

                  showSnackbar("Changes applied successfully", "success");
                  // Exit compare mode after applying
                  setMode("view");
                } catch (err) {
                  logger.error(
                    "[DynamicSingleItemCard] Error applying changes:",
                    err
                  );
                  const errorMessage =
                    err instanceof Error
                      ? err.message
                      : "Failed to apply changes";
                  setError(errorMessage);
                  showSnackbar(errorMessage, "error");
                } finally {
                  setSaving(false);
                }
              }}
            />
          )}
        </Box>

        {/* Version Timeline */}
        {mode === "view" && !isEmpty && versions.length > 0 && (
          <VersionTimeline
            versions={versions}
            currentVersionId={item!.version.id}
            onRestore={async (versionId) => {
              logger.info(
                "[DynamicSingleItemCard] Restore version:",
                versionId
              );
              // TODO: Implement restore functionality
            }}
          />
        )}
      </CardContent>

      {/* Action Bar */}
      <CardActions sx={{ px: 2, pb: 2, pt: 0, justifyContent: "flex-end" }}>
        {renderActionBar()}
      </CardActions>

      {/* Reject Confirmation Dialog */}
      <ConfirmationDialog
        open={showRejectDialog}
        onClose={handleRejectCancel}
        onConfirm={handleRejectConfirm}
        title="Reject Suggestion"
        description={`Are you sure you want to reject this ${
          item && isAgentCreated(item) ? "AI-suggested" : ""
        } change? This action cannot be undone.`}
      />
    </Card>
  );
};

export default React.memo(
  DynamicSingleItemCard
) as typeof DynamicSingleItemCard;
