/**
 * DynamicItemCard Component
 *
 * Universal card component for list-type profile sections in the schema-driven versioning UI.
 * Supports three modes: view, edit, and compare.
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
  IconButton,
  Stack,
  Chip,
  Grid,
  useTheme,
  CircularProgress,
  alpha,
} from "@mui/material";
import {
  Close as CloseIcon,
  Delete as DeleteIcon,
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
import { ConflictResolutionDialog } from "./ConflictResolutionDialog";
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
import { validateField } from "@/lib/validation/fieldDefinitionToZod";

export interface DynamicItemCardProps<
  T extends Record<string, unknown> = Record<string, unknown>
> {
  /** Profile item with version metadata */
  item: ProfileItem<T>;

  /** Section schema definition */
  schema: SectionSchema<T>;

  /** Version history for the item (optional, will use version store cache if not provided) */
  versions?: ItemVersion[];

  /** Callback when item is updated */
  onUpdate?: (data: T) => Promise<void>;

  /** Callback when item is deleted */
  onDelete?: () => Promise<void>;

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
 * DynamicItemCard Component
 *
 * Renders a profile item card with view, edit, and compare modes.
 */
export const DynamicItemCard = <T extends Record<string, unknown>>({
  item,
  schema,
  versions: versionsProp,
  onUpdate,
  onDelete,
  onAccept,
  onReject,
  onRevalidate,
  loading = false,
  className,
}: DynamicItemCardProps<T>) => {
  const theme = useTheme();

  // Local state
  const [mode, setMode] = useState<ItemDisplayMode>("view");
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>(
    []
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflictDialogOpen, setConflictDialogOpen] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  
  // Persist showAllFields state per item using localStorage
  // This prevents the "Show additional fields" section from collapsing when metadata is edited
  const storageKey = `showAllFields_${item.version.canonical_id}`;
  const [showAllFields, setShowAllFieldsState] = useState(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(storageKey);
      return stored === 'true';
    }
    return false;
  });
  
  const setShowAllFields = useCallback((value: boolean) => {
    setShowAllFieldsState(value);
    if (typeof window !== 'undefined') {
      localStorage.setItem(storageKey, String(value));
    }
  }, [storageKey]);

  // Version store - Granular selectors
  const resolveConflict = useVersionStore((state) => state.resolveConflict);
  const loadConflicts = useVersionStore((state) => state.loadConflicts);

  // Select specific data from store
  const versionCacheItem = useVersionStore(
    (state) => state.versionCache[item.version.canonical_id]
  );
  
  const conflicts = useVersionStore((state) => state.conflicts);

  // Snackbar for notifications
  const { showSnackbar } = useSnackbar();

  // Get version history from prop or cache
  const versions = useMemo(() => {
    // Use prop if provided, otherwise fall back to cache
    if (versionsProp) return versionsProp;
    return versionCacheItem?.versions || [];
  }, [versionsProp, versionCacheItem]);

  // Auto-exit compare mode if versions become unavailable
  React.useEffect(() => {
    if (mode === "compare" && versions.length < 2) {
      setMode("view");
    }
  }, [mode, versions.length]);

  // Determine item state
  const isDraft = isDraftItem(item);
  const isConflict = item.hasConflicts || false;

  // Get conflict data
  const conflictGroup = useMemo(() => {
    if (!isConflict || !schema.id) return null;
    const sectionConflicts = conflicts[schema.id] || [];
    return (
      sectionConflicts.find(
        (c) => c.canonical_id === item.version.canonical_id
      ) || null
    );
  }, [isConflict, schema.id, conflicts, item.version.canonical_id]);

  // Version history is now loaded in bulk by DynamicSection parent component
  // No need to load individually here

  // Load conflicts if item has conflicts
  React.useEffect(() => {
    if (isConflict && schema.id) {
      loadConflicts(schema.id).catch((err) => {
        logger.error("[DynamicItemCard] Error loading conflicts:", err);
      });
    }
  }, [isConflict, schema.id, loadConflicts]);

  // Determine visual state
  const visualState = determineVisualState(
    isDraft,
    isConflict,
    isAgentCreated(item),
    mode === "edit",
    item.hasDrafts // Pass hasDrafts to show "pending changes" state
  );

  // Get card display info
  const cardTitle = useMemo(() => {
    return schema.cardTitle ? schema.cardTitle(item.data) : "Untitled";
  }, [schema, item.data]);

  const cardSubtitle = useMemo(() => {
    return schema.cardSubtitle ? schema.cardSubtitle(item.data) : undefined;
  }, [schema, item.data]);

  const cardSummary = useMemo(() => {
    return schema.cardSummary ? schema.cardSummary(item.data) : undefined;
  }, [schema, item.data]);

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
      const newData = {
        ...item.data,
        [fieldKey]: value,
      };

      // Only validate the specific field being edited, not the entire item
      // This allows partial completion of items without blocking further edits
      const fieldDef = schema.fields.find((f) => f.key === fieldKey);
      if (fieldDef) {
        // Use Zod-based validation for robust field-level validation
        // This leverages the centralized validation logic and supports complex rules
        const validationResult = validateField(fieldDef, value);
        
        if (!validationResult.success) {
          showSnackbar(validationResult.error, "warning");
          throw new Error(validationResult.error);
        }
      }

      setSaving(true);
      setError(null);

      try {
        if (onUpdate) {
          await onUpdate(newData);
        }
        // Clear only errors for this field
        setValidationErrors((prev) => prev.filter((e) => e.field !== fieldKey));
        showSnackbar("Field updated successfully", "success");
      } catch (err) {
        logger.error("[DynamicItemCard] Error saving field:", err);
        const errorMessage =
          err instanceof Error ? err.message : "Failed to save changes";
        setError(errorMessage);
        showSnackbar(errorMessage, "error");
        throw err;
      } finally {
        setSaving(false);
      }
    },
    [item.data, schema.fields, onUpdate, showSnackbar]
  );

  // Handle delete
  const handleDeleteClick = useCallback(() => {
    setShowDeleteDialog(true);
  }, []);

  const handleDeleteConfirm = useCallback(async () => {
    setShowDeleteDialog(false);
    setSaving(true);
    setError(null);

    try {
      if (onDelete) {
        await onDelete();
      }
      showSnackbar("Item deleted successfully", "success");
    } catch (err) {
      logger.error("[DynamicItemCard] Error deleting:", err);
      const errorMessage =
        err instanceof Error ? err.message : "Failed to delete item";
      setError(errorMessage);
      showSnackbar(errorMessage, "error");
    } finally {
      setSaving(false);
    }
  }, [onDelete, showSnackbar]);

  const handleDeleteCancel = useCallback(() => {
    setShowDeleteDialog(false);
  }, []);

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
      logger.error("[DynamicItemCard] Error accepting draft:", err);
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
      logger.error("[DynamicItemCard] Error rejecting draft:", err);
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
            onClick={() => setConflictDialogOpen(true)}
            disabled={saving || loading || !conflictGroup}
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
          {versions.length > 1 && (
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
    // Only show Compare if there's a draft to review
    const hasDraftToCompare = versions.some((v) => v.status === "DRAFT");
    
    return (
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        {hasDraftToCompare && (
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
        <IconButton
          size="small"
          color="error"
          onClick={handleDeleteClick}
          disabled={saving || loading}
          aria-label="Delete item"
        >
          <DeleteIcon fontSize="small" />
        </IconButton>
      </Stack>
    );
  };

  // Handle conflict resolution
  const handleResolveConflict = useCallback(
    async (chosenVersionId: string) => {
      if (!conflictGroup) {
        throw new Error("No conflict group found");
      }

      setSaving(true);
      setError(null);

      try {
        await resolveConflict(item.version.canonical_id, chosenVersionId);
        setConflictDialogOpen(false);
        showSnackbar("Conflict resolved successfully", "success");
      } catch (err) {
        logger.error("[DynamicItemCard] Error resolving conflict:", err);
        const errorMessage =
          err instanceof Error ? err.message : "Failed to resolve conflict";
        setError(errorMessage);
        throw err; // Re-throw so dialog can handle it
      } finally {
        setSaving(false);
      }
    },
    [conflictGroup, item.version.canonical_id, resolveConflict, showSnackbar]
  );

  return (
    <>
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
              <Typography variant="h6" component="h3" gutterBottom noWrap>
                {cardTitle}
              </Typography>
              {cardSubtitle && (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  gutterBottom
                  noWrap
                >
                  {cardSubtitle}
                </Typography>
              )}
              {cardSummary && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="block"
                >
                  {cardSummary}
                </Typography>
              )}
            </Box>

            <Stack direction="row" spacing={0.5} flexShrink={0}>
              {renderStateBadge()}
            </Stack>
          </Stack>

          {/* Error Message */}
          {error && (
            <Box sx={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: 1.5, 
              p: 1.5,
              mb: 2,
              borderRadius: 1,
              bgcolor: alpha(theme.palette.error.main, 0.05),
              border: `1px solid ${alpha(theme.palette.error.main, 0.2)}`
            }}>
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
            {mode === "view" && (
              <Grid container spacing={2}>
                {schema.fields
                  .filter(
                    (field) => showAllFields || field.showInCard !== false
                  )
                  .map((field) => (
                    <Grid
                      key={field.key}
                      size={{ xs: 12, sm: field.gridWidth || 12 }}
                    >
                      <DynamicFieldInline
                        field={field}
                        value={item.data[field.key]}
                        onChange={(value) =>
                          handleFieldChange(field.key, value)
                        }
                        errors={validationErrors}
                        disabled={saving || loading || isDraft || isConflict}
                        compact
                      />
                    </Grid>
                  ))}
              </Grid>
            )}

            {mode === "compare" && versions.length > 1 && (
              <DynamicComparisonView
                versions={versions}
                fields={schema.fields}
                initialOldVersionId={
                  // If this is a draft, compare to the active version
                  isDraft
                    ? versions.find((v) => v.status === "ACTIVE")?.id
                    : undefined
                }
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
                      "[DynamicItemCard] Error applying changes:",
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
          {mode === "view" && versions.length > 0 && (
            <VersionTimeline
              versions={versions}
              currentVersionId={item.version.id}
              onRestore={async (versionId) => {
                logger.info("[DynamicItemCard] Restore version:", versionId);
                // TODO: Implement restore functionality
              }}
            />
          )}
        </CardContent>

        {/* Action Bar */}
        <CardActions sx={{ px: 2, pb: 2, pt: 0, justifyContent: "flex-end" }}>
          {renderActionBar()}
        </CardActions>
      </Card>

      {/* Conflict Resolution Dialog */}
      {isConflict && conflictGroup && (
        <ConflictResolutionDialog
          open={conflictDialogOpen}
          onClose={() => setConflictDialogOpen(false)}
          canonicalId={item.version.canonical_id}
          activeVersion={
            conflictGroup.active as
              | import("@/types/profile-schema.types").ItemVersion<T>
              | null
          }
          conflictingVersions={
            conflictGroup.drafts as import("@/types/profile-schema.types").ItemVersion<T>[]
          }
          schema={schema}
          onResolve={handleResolveConflict}
          resolving={saving}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmationDialog
        open={showDeleteDialog}
        onClose={handleDeleteCancel}
        onConfirm={handleDeleteConfirm}
        title="Delete Item"
        description="Are you sure you want to delete this item? This action cannot be undone."
      />

      {/* Reject Confirmation Dialog */}
      <ConfirmationDialog
        open={showRejectDialog}
        onClose={handleRejectCancel}
        onConfirm={handleRejectConfirm}
        title="Reject Suggestion"
        description={`Are you sure you want to reject this ${
          isAgentCreated(item) ? "AI-suggested" : ""
        } change? This action cannot be undone.`}
      />
    </>
  );
};

export default React.memo(DynamicItemCard) as typeof DynamicItemCard;
