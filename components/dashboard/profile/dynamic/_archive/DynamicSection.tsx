/**
 * DynamicSection Component
 *
 * Universal section component that renders profile sections based on schema type.
 * Handles both single-item sections (AboutMe, SkillsSummary) and list-item sections
 * (Experience, Education, etc.) with appropriate UI controls.
 *
 * Features:
 * - Type-aware rendering (single vs list)
 * - Section header with title and icon
 * - View mode toggle (list types only)
 * - Filter controls (list types only)
 * - Add New button (list types only)
 * - Draft banner with bulk actions
 * - Empty state handling
 * - Accept All / Reject All for drafts
 *
 */

"use client";

import React, { useState, useMemo, useCallback } from "react";
import {
  Box,
  Paper,
  Typography,
  Button,
  Stack,
  Chip,
  ToggleButtonGroup,
  ToggleButton,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  CircularProgress,
  useTheme,
  useMediaQuery,
  alpha,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from "@mui/material";
import {
  Add as AddIcon,
  ViewList as ViewListIcon,
  ViewModule as ViewModuleIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  ExpandMore as ExpandMoreIcon,
} from "@mui/icons-material";

import {
  ProfileItem,
  SectionSchema,
  isDraftItem,
} from "@/types/profile-schema.types";
import { DynamicItemCard } from "./DynamicItemCard";
import { DynamicSingleItemCard } from "./DynamicSingleItemCard";
import { SkillsSection } from "../skills/SkillsSection";
import { useVersionStore } from "@/store/versionStore";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useSection } from "@/hooks/useSection";
import { useBulkVersionHistory, revalidateVersionHistory } from "@/hooks/useVersionHistory";
import * as versionApi from "@/lib/api/version";
import logger from "@/lib/logger";
import {
  BulkActionDialog,
  BulkActionType,
  BulkActionResult,
} from "./BulkActionDialog";

// ==================== TYPES ====================

/**
 * View mode for list sections
 */
type ViewMode = "list" | "grid";

/**
 * Filter mode for items
 */
type FilterMode = "all" | "pending" | "conflicts";

export interface DynamicSectionProps<
  T extends Record<string, unknown> = Record<string, unknown>
> {
  /** Section schema definition */
  schema: SectionSchema<T>;

  /** Section type identifier (matches backend SectionType enum) */
  sectionType: string;

  /** Whether the section is in a loading state */
  loading?: boolean;

  /** Whether the accordion is expanded by default */
  defaultExpanded?: boolean;

  /** Additional CSS class name */
  className?: string;
}

// ==================== COMPONENT ====================

/**
 * DynamicSection Component
 *
 * Renders a profile section with type-aware UI controls.
 */
export const DynamicSection = <T extends Record<string, unknown>>({
  schema,
  sectionType,
  loading: externalLoading = false,
  defaultExpanded = false,
  className,
}: DynamicSectionProps<T>) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  // SWR hook for section data fetching (replaces manual useEffect + store)
  // For custom components, still fetch data to show counts in header
  const {
    active: activeItems,
    drafts: draftItems,
    isLoading: swrLoading,
    error: swrError,
    mutate: revalidate,
  } = useSection<T>(sectionType, true); // Always fetch, even for custom components

  // Get all canonical IDs for version history fetching
  // Deduplicate IDs since active and draft versions share the same canonical_id
  const allCanonicalIds = useMemo(() => {
    const allItems = [...activeItems, ...draftItems];
    const ids = allItems.map((item) => item.version.canonical_id);
    return Array.from(new Set(ids)); // Remove duplicates
  }, [activeItems, draftItems]);

  // The versions shown, so a draft the agent adds to an existing item (same
  // canonical ID) fetches the histories again and its comparison finds it
  const shownVersionKeys = useMemo(
    () =>
      [...activeItems, ...draftItems].map(
        (item) => `${item.version.id}:${item.version.status}`
      ),
    [activeItems, draftItems]
  );

  // Fetch version histories in parallel with section data (eliminates waterfall)
  const { data: _versionHistoryMap, isLoading: _versionsLoading } =
    useBulkVersionHistory(
      allCanonicalIds,
      allCanonicalIds.length > 0, // Only fetch if we have items
      shownVersionKeys
    );

  // Version store - Only actions, no data selectors
  const createItem = useVersionStore((state) => state.createItem);
  const updateItem = useVersionStore((state) => state.updateItem);
  const updateActiveItem = useVersionStore((state) => state.updateActiveItem);
  const deleteItem = useVersionStore((state) => state.deleteItem);
  const acceptDraft = useVersionStore((state) => state.acceptDraft);
  const rejectDraft = useVersionStore((state) => state.rejectDraft);

  // Snackbar for notifications
  const { showSnackbar } = useSnackbar();

  // Local state
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");

  // Bulk action dialog state
  const [bulkActionDialogOpen, setBulkActionDialogOpen] = useState(false);
  const [bulkActionType, setBulkActionType] =
    useState<BulkActionType>("accept");
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  const [bulkActionProgress, setBulkActionProgress] = useState(0);
  const [bulkActionResult, setBulkActionResult] =
    useState<BulkActionResult | null>(null);

  // Combine loading states
  const isLoading = swrLoading || externalLoading;
  const error = swrError?.message || null;

  // Determine if section is single or list type
  const isSingleType = schema.type === "single";
  const isListType = schema.type === "list";

  // Get single item for single-type sections
  const singleItem = useMemo(() => {
    if (!isSingleType) return null;

    // Determine which item to display (prefer draft over active)
    const displayItem = draftItems.length > 0 ? draftItems[0] : activeItems[0];
    
    if (!displayItem) return null;

    // Add hasDrafts and hasConflicts flags (same as mergedItems logic)
    return {
      ...displayItem,
      hasDrafts: draftItems.length > 0,
      hasConflicts: draftItems.length > 1,
    };
  }, [isSingleType, activeItems, draftItems]);

  // Merge active items with their drafts
  // This creates a unified view where each canonical_id has one entry
  const mergedItems = useMemo(() => {
    if (isSingleType) return [];

    // Create a map of canonical_id -> { active, drafts[] }
    const itemMap = new Map<
      string,
      { active: ProfileItem | null; drafts: ProfileItem[] }
    >();

    // Add active items
    activeItems.forEach((item) => {
      const canonicalId = item.version.canonical_id;
      if (!itemMap.has(canonicalId)) {
        itemMap.set(canonicalId, { active: null, drafts: [] });
      }
      itemMap.get(canonicalId)!.active = item;
    });

    // Add drafts
    draftItems.forEach((draft) => {
      const canonicalId = draft.version.canonical_id;
      if (!itemMap.has(canonicalId)) {
        itemMap.set(canonicalId, { active: null, drafts: [] });
      }
      itemMap.get(canonicalId)!.drafts.push(draft);
    });

    // Convert to array of items, preferring draft over active for display
    // Show draft first so user can see and edit AI suggestions
    return Array.from(itemMap.values()).map(({ active, drafts }) => {
      const displayItem = drafts[0] || active; // Show draft if exists, otherwise active
      return {
        ...displayItem,
        hasDrafts: drafts.length > 0,
        hasConflicts: drafts.length > 1,
        relatedDrafts: drafts, // Attach drafts for the card to access
      };
    });
  }, [isSingleType, activeItems, draftItems]);

  // Filter merged items based on filter mode
  const filteredItems = useMemo(() => {
    switch (filterMode) {
      case "pending":
        // Show only items with pending changes (has drafts)
        return mergedItems.filter((item) => item.hasDrafts);
      case "conflicts":
        // Show only items with conflicts (multiple drafts)
        return mergedItems.filter((item) => item.hasConflicts);
      case "all":
      default:
        // Show all items
        return mergedItems;
    }
  }, [mergedItems, filterMode]);

  // Count items by state
  const itemCounts = useMemo(() => {
    // For single-type sections, count differently
    if (isSingleType) {
      const hasItem = singleItem !== null;
      const hasPending = draftItems.length > 0;
      const hasConflicts = draftItems.length > 1;
      const totalDrafts = draftItems.length;

      return {
        all: hasItem ? 1 : 0,
        pending: hasPending ? 1 : 0,
        conflicts: hasConflicts ? 1 : 0,
        totalDrafts,
      };
    }

    // For list-type sections (including custom components like Skills)
    // Count from activeItems and draftItems
    const totalItems = activeItems.length;
    const totalDrafts = draftItems.length;
    
    // For custom components, we can't use mergedItems, so count directly
    if (schema.useCustomComponent) {
      return {
        all: totalItems,
        pending: totalDrafts > 0 ? totalDrafts : 0,
        conflicts: 0, // Custom components handle conflicts internally
        totalDrafts,
      };
    }

    // For standard list-type sections, use merged items
    const itemsWithPendingChanges = mergedItems.filter(
      (item) => item.hasDrafts
    ).length;
    const itemsWithConflicts = mergedItems.filter(
      (item) => item.hasConflicts
    ).length;

    return {
      all: mergedItems.length,
      pending: itemsWithPendingChanges,
      conflicts: itemsWithConflicts,
      totalDrafts,
    };
  }, [schema.useCustomComponent, isSingleType, singleItem, draftItems, activeItems, mergedItems]);

  // Check if there are any drafts
  const hasDrafts = itemCounts.totalDrafts > 0;

  // Handle view mode change
  const handleViewModeChange = useCallback(
    (_event: React.MouseEvent<HTMLElement>, newMode: ViewMode | null) => {
      if (newMode !== null) {
        setViewMode(newMode);
      }
    },
    []
  );

  // Handle filter mode change
  const handleFilterModeChange = useCallback(
    (event: { target: { value: string } }) => {
      setFilterMode(event.target.value as FilterMode);
    },
    []
  );

  // Handle add new item
  const handleAddNew = useCallback(async () => {
    logger.info("[DynamicSection] Add new item clicked");

    // Create default data based on schema
    const defaultData: Record<string, unknown> = {};
    schema.fields.forEach((field) => {
      if (field.defaultValue !== undefined) {
        defaultData[field.key] = field.defaultValue;
      } else {
        // Set sensible defaults based on field type
        switch (field.type) {
          case "text":
          case "textarea":
          case "email":
          case "phone":
          case "url":
          case "richText":
            defaultData[field.key] = "";
            break;
          case "number":
            defaultData[field.key] = 0;
            break;
          case "boolean":
            defaultData[field.key] = false;
            break;
          case "highlights":
          case "multiSelect":
          case "links":
            defaultData[field.key] = [];
            break;
          case "metadata":
            defaultData[field.key] = {};
            break;
          case "date":
            defaultData[field.key] = null;
            break;
          case "dateRange":
            defaultData[field.key] = { start_date: null, end_date: null };
            break;
          default:
            defaultData[field.key] = null;
        }
      }
    });

    try {
      // Create new item (will be ACTIVE immediately since createdBy: USER)
      await createItem(sectionType, defaultData as T, "USER");

      // Revalidate section data to show new item
      await revalidate();

      showSnackbar("New item added", "success");
    } catch (err) {
      logger.error("[DynamicSection] Error adding new item:", err);
      showSnackbar("Failed to add new item", "error");
    }
  }, [schema, sectionType, createItem, revalidate, showSnackbar]);

  // Handle open accept all dialog
  const handleOpenAcceptAll = useCallback(() => {
    setBulkActionType("accept");
    setBulkActionResult(null);
    setBulkActionProgress(0);
    setBulkActionDialogOpen(true);
  }, []);

  // Handle open reject all dialog
  const handleOpenRejectAll = useCallback(() => {
    setBulkActionType("reject");
    setBulkActionResult(null);
    setBulkActionProgress(0);
    setBulkActionDialogOpen(true);
  }, []);

  // Handle bulk action confirmation
  const handleBulkActionConfirm = useCallback(async () => {
    setBulkActionLoading(true);
    setBulkActionProgress(0);

    try {
      const onProgress = (current: number, total: number) => {
        const progress = (current / total) * 100;
        setBulkActionProgress(progress);
      };

      // Get draft version IDs from SWR data
      const draftVersionIds = draftItems.map((d) => d.version.id);

      if (draftVersionIds.length === 0) {
        logger.warn("[DynamicSection] No drafts to process");
        return;
      }

      let result;
      if (bulkActionType === "accept") {
        // Call API directly with draft IDs from SWR data
        logger.info("[DynamicSection] Accepting drafts:", draftVersionIds);
        const response = await versionApi.bulkPromoteDrafts(draftVersionIds);

        result = {
          successCount: response.results.length,
          failureCount: response.errors.length,
          errors: response.errors.map((e) => ({
            versionId: e.versionId,
            error: e.error,
          })),
        };

        logger.info("[DynamicSection] Accepted all drafts:", result);

        if (onProgress) {
          onProgress(draftVersionIds.length, draftVersionIds.length);
        }
      } else {
        // Call API directly with draft IDs from SWR data
        logger.info("[DynamicSection] Rejecting drafts:", draftVersionIds);
        const response = await versionApi.bulkDeleteDrafts(draftVersionIds);

        result = {
          successCount: response.successCount,
          failureCount: response.errors.length,
          errors: response.errors.map((e) => ({
            versionId: e.versionId,
            error: e.error,
          })),
        };

        logger.info("[DynamicSection] Rejected all drafts:", result);

        if (onProgress) {
          onProgress(draftVersionIds.length, draftVersionIds.length);
        }
      }

      // Convert result to BulkActionResult format with item titles
      const bulkResult: BulkActionResult = {
        success: result.failureCount === 0,
        successCount: result.successCount,
        failureCount: result.failureCount,
        errors: result.errors.map((err) => {
          // Find the draft item to get its title
          const draft = draftItems.find((d) => d.version.id === err.versionId);
          const itemTitle =
            draft && schema.cardTitle
              ? schema.cardTitle(draft.data as T)
              : "Unknown item";

          return {
            itemId: err.versionId,
            itemTitle,
            error:
              (err.error as { message?: string })?.message ||
              String(err.error) ||
              "Unknown error",
          };
        }),
      };

      setBulkActionResult(bulkResult);

      // Revalidate section data to reflect changes
      await revalidate();

      // Show snackbar for summary
      if (bulkResult.success) {
        showSnackbar(
          `Successfully ${
            bulkActionType === "accept" ? "accepted" : "rejected"
          } all ${result.successCount} draft items`,
          "success"
        );
      } else if (bulkResult.successCount > 0) {
        showSnackbar(
          `Partially completed: ${bulkResult.successCount} succeeded, ${bulkResult.failureCount} failed`,
          "warning"
        );
      } else {
        showSnackbar(
          `Failed to ${
            bulkActionType === "accept" ? "accept" : "reject"
          } all drafts`,
          "error"
        );
      }
    } catch (err) {
      logger.error("[DynamicSection] Error in bulk action:", err);

      // Set error result
      setBulkActionResult({
        success: false,
        successCount: 0,
        failureCount: draftItems.length,
        errors: [
          {
            itemId: "unknown",
            itemTitle: "All items",
            error: (err as Error).message || "Unknown error occurred",
          },
        ],
      });

      showSnackbar(
        `Failed to ${
          bulkActionType === "accept" ? "accept" : "reject"
        } drafts: ${(err as Error).message}`,
        "error"
      );
    } finally {
      setBulkActionLoading(false);
    }
  }, [bulkActionType, draftItems, schema, revalidate, showSnackbar]);

  // Handle bulk action dialog close
  const handleBulkActionClose = useCallback(() => {
    setBulkActionDialogOpen(false);
    // Reset state after a short delay to allow dialog animation
    setTimeout(() => {
      setBulkActionResult(null);
      setBulkActionProgress(0);
    }, 300);
  }, []);

  // Handle item update
  const handleItemUpdate = useCallback(
    async (item: ProfileItem<T>, data: T) => {
      try {
        // Check if this is a draft or active item
        const isDraft = item.version.status === "DRAFT";

        if (isDraft) {
          // Update draft in-place (user is tweaking AI suggestion)
          await updateItem(item.version.id, data, true);
          logger.info("[DynamicSection] Draft updated in-place");
        } else {
          // For active items, create new ACTIVE version with versioning
          // This creates a new version and supersedes the old one
          await updateActiveItem(sectionType, item.version.canonical_id, data);
          logger.info("[DynamicSection] Created new ACTIVE version for item");
        }

        // Revalidate to show updated data
        await revalidate();
      } catch (err) {
        logger.error("[DynamicSection] Error updating item:", err);
        throw err;
      }
    },
    [sectionType, updateItem, updateActiveItem, revalidate]
  );

  // Handle item delete
  const handleItemDelete = useCallback(
    async (item: ProfileItem<T>) => {
      try {
        await deleteItem(item.version.canonical_id);

        // Revalidate to remove deleted item
        await revalidate();

        logger.info("[DynamicSection] Item deleted");
      } catch (err) {
        logger.error("[DynamicSection] Error deleting item:", err);
        throw err;
      }
    },
    [deleteItem, revalidate]
  );

  // Handle draft accept
  const handleDraftAccept = useCallback(
    async (item: ProfileItem<T>) => {
      try {
        await acceptDraft(item.version.id);

        // Revalidate to show accepted draft as active
        await revalidate();

        // Revalidate version history to update compare view
        await revalidateVersionHistory(item.version.canonical_id);

        logger.info("[DynamicSection] Draft accepted");
      } catch (err) {
        logger.error("[DynamicSection] Error accepting draft:", err);
        throw err;
      }
    },
    [acceptDraft, revalidate]
  );

  // Handle draft reject
  const handleDraftReject = useCallback(
    async (item: ProfileItem<T>) => {
      try {
        await rejectDraft(item.version.id);

        // Revalidate to remove rejected draft
        await revalidate();

        // Revalidate version history to update compare view
        await revalidateVersionHistory(item.version.canonical_id);

        logger.info("[DynamicSection] Draft rejected");
      } catch (err) {
        logger.error("[DynamicSection] Error rejecting draft:", err);
        throw err;
      }
    },
    [rejectDraft, revalidate]
  );

  // Handle single item create
  const handleSingleItemCreate = useCallback(
    async (data: T) => {
      try {
        await createItem(sectionType, data, "USER");

        // Revalidate to show new item
        await revalidate();

        logger.info("[DynamicSection] Single item created");
      } catch (err) {
        logger.error("[DynamicSection] Error creating single item:", err);
        throw err;
      }
    },
    [sectionType, createItem, revalidate]
  );

  // Handle single item update
  const handleSingleItemUpdate = useCallback(
    async (data: T) => {
      if (!singleItem) return;

      try {
        // Check if this is a draft or active item
        const isDraft = singleItem.version.status === "DRAFT";

        if (isDraft) {
          // Update draft in-place (user is tweaking AI suggestion)
          await updateItem(singleItem.version.id, data, true);
          logger.info("[DynamicSection] Single item draft updated in-place");
        } else {
          // For active items, create new ACTIVE version with versioning
          await updateActiveItem(
            sectionType,
            singleItem.version.canonical_id,
            data
          );
          logger.info(
            "[DynamicSection] Created new ACTIVE version for single item"
          );
        }

        // Revalidate to show updated data
        await revalidate();
      } catch (err) {
        logger.error("[DynamicSection] Error updating single item:", err);
        throw err;
      }
    },
    [singleItem, sectionType, updateItem, updateActiveItem, revalidate]
  );

  // Render accordion summary (header)
  const renderAccordionSummary = () => {
    const Icon = schema.icon;

    return (
      <AccordionSummary
        expandIcon={<ExpandMoreIcon />}
        aria-controls={`${sectionType}-content`}
        id={`${sectionType}-header`}
        sx={{
          "& .MuiAccordionSummary-content": {
            my: 1.5,
            alignItems: "center",
          },
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          spacing={1.5}
          sx={{ flex: 1, mr: 2 }}
        >
          {/* Icon */}
          {Icon && (
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 40,
                height: 40,
                borderRadius: 1,
                bgcolor: alpha(theme.palette.primary.main, 0.1),
                color: "primary.main",
              }}
            >
              <Icon />
            </Box>
          )}

          {/* Title and Description */}
          <Box sx={{ flex: 1 }}>
            <Typography variant="h6" component="h2" fontWeight={600}>
              {schema.title}
            </Typography>
            {schema.description && (
              <Typography variant="caption" color="text.secondary">
                {schema.description}
              </Typography>
            )}
          </Box>

          {/* Item Count Badges */}
          <Stack direction="row" spacing={1} sx={{ mr: 1 }}>
            {/* Only show item count for list-type sections */}
            {isListType && itemCounts.all > 0 && (
              <Chip
                label={`${itemCounts.all} ${
                  itemCounts.all === 1 ? "item" : "items"
                }`}
                size="small"
                color="default"
                sx={{ minWidth: 32 }}
              />
            )}
            {itemCounts.pending > 0 && (
              <Chip
                label={isSingleType ? "pending" : `${itemCounts.pending} pending`}
                size="small"
                color="info"
              />
            )}
            {itemCounts.conflicts > 0 && (
              <Chip
                label={
                  isSingleType
                    ? "conflict"
                    : `${itemCounts.conflicts} conflict${
                        itemCounts.conflicts === 1 ? "" : "s"
                      }`
                }
                size="small"
                color="error"
              />
            )}
          </Stack>
        </Stack>
      </AccordionSummary>
    );
  };

  // Render controls bar (inside accordion)
  const renderControlsBar = () => {
    if (!isListType) return null;

    return (
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={2}
        mb={2}
        flexWrap="wrap"
        useFlexGap
      >
        {/* Left side: View mode and filter */}
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          flexWrap="wrap"
          useFlexGap
        >
          {/* View Mode Toggle (desktop only) */}
          {!isMobile && (
            <ToggleButtonGroup
              value={viewMode}
              exclusive
              onChange={handleViewModeChange}
              size="small"
              aria-label="view mode"
            >
              <ToggleButton value="list" aria-label="list view">
                <ViewListIcon fontSize="small" />
              </ToggleButton>
              <ToggleButton value="grid" aria-label="grid view">
                <ViewModuleIcon fontSize="small" />
              </ToggleButton>
            </ToggleButtonGroup>
          )}

          {/* Filter */}
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel id={`${sectionType}-filter-label`}>Filter</InputLabel>
            <Select
              labelId={`${sectionType}-filter-label`}
              id={`${sectionType}-filter`}
              value={filterMode}
              label="Filter"
              onChange={handleFilterModeChange}
            >
              <MenuItem value="all">All ({itemCounts.all})</MenuItem>
              <MenuItem value="pending">
                Pending Changes ({itemCounts.pending})
              </MenuItem>
              {itemCounts.conflicts > 0 && (
                <MenuItem value="conflicts">
                  Conflicts ({itemCounts.conflicts})
                </MenuItem>
              )}
            </Select>
          </FormControl>
        </Stack>

        {/* Right side: Add New Button */}
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleAddNew}
          disabled={isLoading}
          size={isMobile ? "small" : "medium"}
        >
          Add New
        </Button>
      </Stack>
    );
  };

  // Render draft action bar (minimal, inline design)
  const renderDraftActionBar = () => {
    if (!hasDrafts) return null;

    // Count new items (drafts without active versions) vs changed items (drafts with active versions)
    const newItemCount = draftItems.filter(
      (d) =>
        !activeItems.find(
          (a) => a.version.canonical_id === d.version.canonical_id
        )
    ).length;
    const changedItemCount = draftItems.filter((d) =>
      activeItems.find((a) => a.version.canonical_id === d.version.canonical_id)
    ).length;

    // Determine message based on what we have
    let message = "";
    if (newItemCount > 0 && changedItemCount > 0) {
      // Mix of new and changed
      message = `${newItemCount} new, ${changedItemCount} ${
        changedItemCount === 1 ? "change" : "changes"
      }`;
    } else if (newItemCount > 0) {
      // Only new items
      message = `${newItemCount} new ${newItemCount === 1 ? "item" : "items"}`;
    } else {
      // Only changed items
      message = `${changedItemCount} ${
        changedItemCount === 1 ? "change" : "changes"
      }`;
    }

    return (
      <Paper
        elevation={0}
        sx={{
          mb: 2,
          px: 2,
          py: 1.5,
          bgcolor: alpha(theme.palette.info.main, 0.08),
          border: "1px solid",
          borderColor: alpha(theme.palette.info.main, 0.3),
          borderRadius: 1,
        }}
      >
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          spacing={2}
          flexWrap="wrap"
          useFlexGap
        >
          {/* Left: Message */}
          <Typography
            variant="body2"
            color="info.dark"
            sx={{ fontWeight: 500 }}
          >
            {message}
          </Typography>

          {/* Right: Action Buttons */}
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button
              size="small"
              variant="contained"
              color="success"
              startIcon={<CheckCircleIcon />}
              onClick={handleOpenAcceptAll}
              disabled={isLoading}
              sx={{ minWidth: "auto" }}
            >
              Accept All
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="error"
              startIcon={<CancelIcon />}
              onClick={handleOpenRejectAll}
              disabled={isLoading}
              sx={{ minWidth: "auto" }}
            >
              Reject All
            </Button>
          </Stack>
        </Stack>
      </Paper>
    );
  };

  // Render empty state
  const renderEmptyState = () => {
    if (isLoading) return null;

    const message = isSingleType
      ? `You haven't added your ${schema.title.toLowerCase()} yet.`
      : `No ${schema.title.toLowerCase()} found. Click "Add New" to get started.`;

    return (
      <Paper
        sx={{
          p: 6,
          textAlign: "center",
          border: "2px dashed",
          borderColor: "divider",
          bgcolor: alpha(theme.palette.primary.main, 0.02),
        }}
      >
        <Typography variant="h6" gutterBottom color="text.secondary">
          {schema.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {message}
        </Typography>
        {isListType && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleAddNew}
          >
            Add {schema.title}
          </Button>
        )}
      </Paper>
    );
  };

  // Render loading state
  const renderLoading = () => {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  };

  // Render error state
  const renderError = () => {
    if (!error) return null;

    return (
      <Box sx={{ 
        display: 'flex', 
        alignItems: 'flex-start', 
        gap: 1.5, 
        p: 2,
        mb: 3,
        borderRadius: 1,
        bgcolor: alpha(theme.palette.error.main, 0.05),
        border: `1px solid ${alpha(theme.palette.error.main, 0.2)}`
      }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="body2" fontWeight={600} color="error.main" gutterBottom>
            Error loading {schema.title.toLowerCase()}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {error}
          </Typography>
        </Box>
        <Button size="small" onClick={() => revalidate()}>
          Retry
        </Button>
      </Box>
    );
  };

  // Render single-type section
  const renderSingleType = () => {
    // Get versions for single item from SWR cache
    const itemVersions = singleItem
      ? _versionHistoryMap?.[singleItem.version.canonical_id]?.versions || []
      : [];

    return (
      <DynamicSingleItemCard
        item={singleItem as ProfileItem<T> | null}
        schema={schema}
        versions={itemVersions}
        onCreate={handleSingleItemCreate}
        onUpdate={handleSingleItemUpdate}
        onAccept={
          singleItem && isDraftItem(singleItem)
            ? () => handleDraftAccept(singleItem as ProfileItem<T>)
            : undefined
        }
        onReject={
          singleItem && isDraftItem(singleItem)
            ? () => handleDraftReject(singleItem as ProfileItem<T>)
            : undefined
        }
        onRevalidate={revalidate}
        loading={isLoading}
      />
    );
  };

  // Render list-type section
  const renderListType = () => {
    if (filteredItems.length === 0) {
      return renderEmptyState();
    }

    // Grid layout
    if (viewMode === "grid" && !isMobile) {
      return (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, 1fr)",
              lg: "repeat(3, 1fr)",
            },
            gap: 2,
          }}
        >
          {filteredItems.map((item) => {
            const itemVersions = _versionHistoryMap?.[item.version.canonical_id]?.versions || [];
            return (
              <DynamicItemCard
                key={item.version.id}
                item={item as ProfileItem<T>}
                schema={schema}
                versions={itemVersions}
                onUpdate={(data) =>
                  handleItemUpdate(item as ProfileItem<T>, data)
                }
                onDelete={() => handleItemDelete(item as ProfileItem<T>)}
                onAccept={
                  isDraftItem(item)
                    ? () => handleDraftAccept(item as ProfileItem<T>)
                    : undefined
                }
                onReject={
                  isDraftItem(item)
                    ? () => handleDraftReject(item as ProfileItem<T>)
                    : undefined
                }
                onRevalidate={revalidate}
                loading={isLoading}
              />
            );
          })}
        </Box>
      );
    }

    // List layout (default)
    return (
      <Stack spacing={2}>
        {filteredItems.map((item, index) => {
          const itemVersions = _versionHistoryMap?.[item.version.canonical_id]?.versions || [];
          return (
            <DynamicItemCard
              key={item.version.id || `item-${index}`}
              item={item as ProfileItem<T>}
              schema={schema}
              versions={itemVersions}
              onUpdate={(data) => handleItemUpdate(item as ProfileItem<T>, data)}
              onDelete={() => handleItemDelete(item as ProfileItem<T>)}
              onAccept={
                isDraftItem(item)
                  ? () => handleDraftAccept(item as ProfileItem<T>)
                  : undefined
              }
              onReject={
                isDraftItem(item)
                  ? () => handleDraftReject(item as ProfileItem<T>)
                  : undefined
              }
              onRevalidate={revalidate}
              loading={isLoading}
            />
          );
        })}
      </Stack>
    );
  };

  return (
    <Box className={className}>
      <Accordion
        expanded={expanded}
        onChange={(_, isExpanded) => setExpanded(isExpanded)}
        sx={{
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 1,
          "&:before": {
            display: "none",
          },
          "&.Mui-expanded": {
            margin: 0,
          },
        }}
        disableGutters
        elevation={0}
      >
        {/* Accordion Summary (Header) */}
        {renderAccordionSummary()}

        {/* Accordion Details (Content) */}
        <AccordionDetails
          sx={{
            pt: 0,
            pb: 3,
            px: 3,
          }}
        >
          {/* Error Alert */}
          {renderError()}

          {/* Controls Bar (list type only) - Skip for custom components */}
          {!schema.useCustomComponent && renderControlsBar()}

          {/* Draft Action Bar - Skip for custom components */}
          {!schema.useCustomComponent && renderDraftActionBar()}

          {/* Content */}
          {isLoading && activeItems.length === 0 && draftItems.length === 0
            ? renderLoading()
            : schema.useCustomComponent && schema.id === 'skills'
            ? <SkillsSection 
                activeItems={activeItems as unknown as ProfileItem<import("@/config/schemas/skills.schema").SkillItem>[]}
                draftItems={draftItems as unknown as ProfileItem<import("@/config/schemas/skills.schema").SkillItem>[]}
                isLoading={isLoading}
                error={swrError}
                onRevalidate={async () => { await revalidate(); }}
              />
            : isSingleType
            ? renderSingleType()
            : renderListType()}
        </AccordionDetails>
      </Accordion>

      {/* Bulk Action Dialog */}
      <BulkActionDialog
        open={bulkActionDialogOpen}
        actionType={bulkActionType}
        itemCount={draftItems.length}
        sectionName={schema.title}
        loading={bulkActionLoading}
        progress={bulkActionProgress}
        result={bulkActionResult}
        onConfirm={handleBulkActionConfirm}
        onClose={handleBulkActionClose}
      />
    </Box>
  );
};

export default DynamicSection;
