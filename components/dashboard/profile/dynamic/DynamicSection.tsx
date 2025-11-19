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

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  IconButton,
  Stack,
  Alert,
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
  Collapse,
} from '@mui/material';
import {
  Add as AddIcon,
  ViewList as ViewListIcon,
  ViewModule as ViewModuleIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
} from '@mui/icons-material';

import {
  ProfileItem,
  SectionSchema,
  isDraftItem,
} from '@/types/profile-schema.types';
import { DynamicItemCard } from './DynamicItemCard';
import { DynamicSingleItemCard } from './DynamicSingleItemCard';
import { useVersionStore } from '@/store/versionStore';
import { useSnackbar } from '@/hooks/useSnackbar';
import logger from '@/lib/logger';
import { BulkActionDialog, BulkActionType, BulkActionResult } from './BulkActionDialog';

// ==================== TYPES ====================

/**
 * View mode for list sections
 */
type ViewMode = 'list' | 'grid';

/**
 * Filter mode for items
 */
type FilterMode = 'all' | 'active' | 'drafts' | 'conflicts';

export interface DynamicSectionProps<T extends Record<string, unknown> = Record<string, unknown>> {
  /** Section schema definition */
  schema: SectionSchema<T>;
  
  /** Section type identifier (matches backend SectionType enum) */
  sectionType: string;
  
  /** Whether the section is in a loading state */
  loading?: boolean;
  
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
  className,
}: DynamicSectionProps<T>) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const _isTablet = useMediaQuery(theme.breakpoints.down('md'));
  
  // Version store
  const {
    sections,
    loadSection,
    loadBulkVersionHistory,
    createItem,
    updateItem,
    deleteItem,
    acceptDraft,
    rejectDraft,
    acceptAllDrafts,
    rejectAllDrafts,
    clearSectionError,
  } = useVersionStore();
  
  // Snackbar for notifications
  const { showSnackbar } = useSnackbar();
  
  // Local state
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [draftBannerExpanded, setDraftBannerExpanded] = useState(true);
  
  // Bulk action dialog state
  const [bulkActionDialogOpen, setBulkActionDialogOpen] = useState(false);
  const [bulkActionType, setBulkActionType] = useState<BulkActionType>('accept');
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  const [bulkActionProgress, setBulkActionProgress] = useState(0);
  const [bulkActionResult, setBulkActionResult] = useState<BulkActionResult | null>(null);
  
  // Get section data
  const sectionData = sections[sectionType];
  const activeItems = useMemo(() => sectionData?.active || [], [sectionData?.active]);
  const draftItems = useMemo(() => sectionData?.drafts || [], [sectionData?.drafts]);
  const isLoading = sectionData?.loading || externalLoading;
  const error = sectionData?.error;
  
  // Load section on mount
  useEffect(() => {
    if (!sectionData) {
      loadSection(sectionType, true).catch(err => {
        logger.error('[DynamicSection] Error loading section:', err);
      });
    }
  }, [sectionType, sectionData, loadSection]);
  
  // Load version histories in bulk when items are loaded
  useEffect(() => {
    if (sectionData && !isLoading) {
      const allItems = [...activeItems, ...draftItems];
      const canonicalIds = allItems.map(item => item.version.canonical_id);
      
      if (canonicalIds.length > 0) {
        loadBulkVersionHistory(canonicalIds).catch(err => {
          logger.error('[DynamicSection] Error loading bulk version history:', err);
        });
      }
    }
  }, [sectionData, activeItems, draftItems, isLoading, loadBulkVersionHistory]);
  
  // Determine if section is single or list type
  const isSingleType = schema.type === 'single';
  const isListType = schema.type === 'list';
  
  // Get single item for single-type sections
  const singleItem = useMemo(() => {
    if (!isSingleType) return null;
    
    // Check for draft first
    if (draftItems.length > 0) {
      return draftItems[0];
    }
    
    // Then check for active
    if (activeItems.length > 0) {
      return activeItems[0];
    }
    
    // Empty state
    return null;
  }, [isSingleType, activeItems, draftItems]);
  
  // Filter items based on filter mode
  const filteredItems = useMemo(() => {
    if (isSingleType) return [];
    
    const allItems = [...activeItems, ...draftItems];
    
    switch (filterMode) {
      case 'active':
        return activeItems;
      case 'drafts':
        return draftItems;
      case 'conflicts':
        return allItems.filter(item => item.hasConflicts);
      case 'all':
      default:
        return allItems;
    }
  }, [isSingleType, activeItems, draftItems, filterMode]);
  
  // Count items by state
  const itemCounts = useMemo(() => {
    const allItems = [...activeItems, ...draftItems];
    return {
      all: allItems.length,
      active: activeItems.length,
      drafts: draftItems.length,
      conflicts: allItems.filter(item => item.hasConflicts).length,
    };
  }, [activeItems, draftItems]);
  
  // Check if there are any drafts
  const hasDrafts = draftItems.length > 0;
  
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
    logger.info('[DynamicSection] Add new item clicked');
    // TODO: Open create dialog or inline form
    // For now, just log
  }, []);
  
  // Handle open accept all dialog
  const handleOpenAcceptAll = useCallback(() => {
    setBulkActionType('accept');
    setBulkActionResult(null);
    setBulkActionProgress(0);
    setBulkActionDialogOpen(true);
  }, []);
  
  // Handle open reject all dialog
  const handleOpenRejectAll = useCallback(() => {
    setBulkActionType('reject');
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
      
      let result;
      if (bulkActionType === 'accept') {
        result = await acceptAllDrafts(sectionType, onProgress);
        logger.info('[DynamicSection] Accepted all drafts:', result);
      } else {
        result = await rejectAllDrafts(sectionType, onProgress);
        logger.info('[DynamicSection] Rejected all drafts:', result);
      }
      
      // Convert result to BulkActionResult format with item titles
      const bulkResult: BulkActionResult = {
        success: result.failureCount === 0,
        successCount: result.successCount,
        failureCount: result.failureCount,
        errors: result.errors.map(err => {
          // Find the draft item to get its title
          const draft = draftItems.find(d => d.version.id === err.versionId);
          const itemTitle = draft && schema.cardTitle 
            ? schema.cardTitle(draft.data as T)
            : 'Unknown item';
          
          return {
            itemId: err.versionId,
            itemTitle,
            error: (err.error as { message?: string })?.message || String(err.error) || 'Unknown error',
          };
        }),
      };
      
      setBulkActionResult(bulkResult);
      
      // Show snackbar for summary
      if (bulkResult.success) {
        showSnackbar(
          `Successfully ${bulkActionType === 'accept' ? 'accepted' : 'rejected'} all ${result.successCount} draft items`,
          'success'
        );
      } else if (bulkResult.successCount > 0) {
        showSnackbar(
          `Partially completed: ${bulkResult.successCount} succeeded, ${bulkResult.failureCount} failed`,
          'warning'
        );
      } else {
        showSnackbar(
          `Failed to ${bulkActionType === 'accept' ? 'accept' : 'reject'} all drafts`,
          'error'
        );
      }
    } catch (err) {
      logger.error('[DynamicSection] Error in bulk action:', err);
      
      // Set error result
      setBulkActionResult({
        success: false,
        successCount: 0,
        failureCount: draftItems.length,
        errors: [{
          itemId: 'unknown',
          itemTitle: 'All items',
          error: (err as Error).message || 'Unknown error occurred',
        }],
      });
      
      showSnackbar(
        `Failed to ${bulkActionType === 'accept' ? 'accept' : 'reject'} drafts: ${(err as Error).message}`,
        'error'
      );
    } finally {
      setBulkActionLoading(false);
    }
  }, [
    bulkActionType,
    sectionType,
    draftItems,
    schema,
    acceptAllDrafts,
    rejectAllDrafts,
    showSnackbar,
  ]);
  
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
        await updateItem(item.version.id, data);
        logger.info('[DynamicSection] Item updated');
      } catch (err) {
        logger.error('[DynamicSection] Error updating item:', err);
        throw err;
      }
    },
    [updateItem]
  );
  
  // Handle item delete
  const handleItemDelete = useCallback(
    async (item: ProfileItem<T>) => {
      try {
        await deleteItem(item.version.canonical_id);
        logger.info('[DynamicSection] Item deleted');
      } catch (err) {
        logger.error('[DynamicSection] Error deleting item:', err);
        throw err;
      }
    },
    [deleteItem]
  );
  
  // Handle draft accept
  const handleDraftAccept = useCallback(
    async (item: ProfileItem<T>) => {
      try {
        await acceptDraft(item.version.id);
        logger.info('[DynamicSection] Draft accepted');
      } catch (err) {
        logger.error('[DynamicSection] Error accepting draft:', err);
        throw err;
      }
    },
    [acceptDraft]
  );
  
  // Handle draft reject
  const handleDraftReject = useCallback(
    async (item: ProfileItem<T>) => {
      try {
        await rejectDraft(item.version.id);
        logger.info('[DynamicSection] Draft rejected');
      } catch (err) {
        logger.error('[DynamicSection] Error rejecting draft:', err);
        throw err;
      }
    },
    [rejectDraft]
  );
  
  // Handle single item create
  const handleSingleItemCreate = useCallback(
    async (data: T) => {
      try {
        await createItem(sectionType, data, 'USER');
        logger.info('[DynamicSection] Single item created');
      } catch (err) {
        logger.error('[DynamicSection] Error creating single item:', err);
        throw err;
      }
    },
    [sectionType, createItem]
  );
  
  // Handle single item update
  const handleSingleItemUpdate = useCallback(
    async (data: T) => {
      if (!singleItem) return;
      
      try {
        await updateItem(singleItem.version.id, data);
        logger.info('[DynamicSection] Single item updated');
      } catch (err) {
        logger.error('[DynamicSection] Error updating single item:', err);
        throw err;
      }
    },
    [singleItem, updateItem]
  );
  
  // Render section header
  const renderHeader = () => {
    const Icon = schema.icon;
    
    return (
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={2}
        mb={3}
        flexWrap="wrap"
        useFlexGap
      >
        {/* Title and Icon */}
        <Stack direction="row" alignItems="center" spacing={1.5}>
          {Icon && (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 40,
                height: 40,
                borderRadius: 1,
                bgcolor: alpha(theme.palette.primary.main, 0.1),
                color: 'primary.main',
              }}
            >
              <Icon />
            </Box>
          )}
          <Box>
            <Typography variant="h5" component="h2" fontWeight={600}>
              {schema.title}
            </Typography>
            {schema.description && (
              <Typography variant="body2" color="text.secondary">
                {schema.description}
              </Typography>
            )}
          </Box>
        </Stack>
        
        {/* Controls (list type only) */}
        {isListType && (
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
            <FormControl size="small" sx={{ minWidth: 120 }}>
              <InputLabel id={`${sectionType}-filter-label`}>Filter</InputLabel>
              <Select
                labelId={`${sectionType}-filter-label`}
                id={`${sectionType}-filter`}
                value={filterMode}
                label="Filter"
                onChange={handleFilterModeChange}
              >
                <MenuItem value="all">
                  All ({itemCounts.all})
                </MenuItem>
                <MenuItem value="active">
                  Active ({itemCounts.active})
                </MenuItem>
                <MenuItem value="drafts">
                  Drafts ({itemCounts.drafts})
                </MenuItem>
                {itemCounts.conflicts > 0 && (
                  <MenuItem value="conflicts">
                    Conflicts ({itemCounts.conflicts})
                  </MenuItem>
                )}
              </Select>
            </FormControl>
            
            {/* Add New Button */}
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={handleAddNew}
              disabled={isLoading}
              size={isMobile ? 'small' : 'medium'}
            >
              Add New
            </Button>
          </Stack>
        )}
      </Stack>
    );
  };
  
  // Render draft banner
  const renderDraftBanner = () => {
    if (!hasDrafts) return null;
    
    return (
      <Alert
        severity="info"
        sx={{
          mb: 3,
          '& .MuiAlert-message': {
            width: '100%',
          },
        }}
        action={
          <IconButton
            size="small"
            onClick={() => setDraftBannerExpanded(!draftBannerExpanded)}
            aria-label={draftBannerExpanded ? 'collapse' : 'expand'}
          >
            {draftBannerExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
          </IconButton>
        }
      >
        <Stack spacing={1}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <Typography variant="body2" fontWeight={600}>
              {draftItems.length} {draftItems.length === 1 ? 'item' : 'items'} pending review
            </Typography>
            <Chip
              label={`${draftItems.length} draft${draftItems.length === 1 ? '' : 's'}`}
              size="small"
              color="info"
            />
          </Stack>
          
          <Collapse in={draftBannerExpanded}>
            <Stack
              direction="row"
              spacing={1}
              mt={1}
              flexWrap="wrap"
              useFlexGap
            >
              <Button
                size="small"
                variant="contained"
                color="success"
                startIcon={<CheckCircleIcon />}
                onClick={handleOpenAcceptAll}
                disabled={isLoading}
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
              >
                Reject All
              </Button>
            </Stack>
          </Collapse>
        </Stack>
      </Alert>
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
          textAlign: 'center',
          border: '2px dashed',
          borderColor: 'divider',
          bgcolor: alpha(theme.palette.primary.main, 0.02),
        }}
      >
        <Typography variant="h6" gutterBottom color="text.secondary">
          {schema.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" paragraph>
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
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  };
  
  // Render error state
  const renderError = () => {
    if (!error) return null;
    
    return (
      <Alert
        severity="error"
        sx={{ mb: 3 }}
        onClose={() => clearSectionError(sectionType)}
      >
        <Typography variant="body2" fontWeight={600} gutterBottom>
          Error loading {schema.title.toLowerCase()}
        </Typography>
        <Typography variant="caption">{error}</Typography>
      </Alert>
    );
  };
  
  // Render single-type section
  const renderSingleType = () => {
    return (
      <DynamicSingleItemCard
        item={singleItem as ProfileItem<T> | null}
        schema={schema}
        onCreate={handleSingleItemCreate}
        onUpdate={handleSingleItemUpdate}
        onAccept={singleItem && isDraftItem(singleItem) ? () => handleDraftAccept(singleItem as ProfileItem<T>) : undefined}
        onReject={singleItem && isDraftItem(singleItem) ? () => handleDraftReject(singleItem as ProfileItem<T>) : undefined}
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
    if (viewMode === 'grid' && !isMobile) {
      return (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, 1fr)',
              lg: 'repeat(3, 1fr)',
            },
            gap: 2,
          }}
        >
          {filteredItems.map((item) => (
            <DynamicItemCard
              key={item.version.id}
              item={item as ProfileItem<T>}
              schema={schema}
              onUpdate={(data) => handleItemUpdate(item as ProfileItem<T>, data)}
              onDelete={() => handleItemDelete(item as ProfileItem<T>)}
              onAccept={isDraftItem(item) ? () => handleDraftAccept(item as ProfileItem<T>) : undefined}
              onReject={isDraftItem(item) ? () => handleDraftReject(item as ProfileItem<T>) : undefined}
              loading={isLoading}
            />
          ))}
        </Box>
      );
    }
    
    // List layout (default)
    return (
      <Stack spacing={2}>
        {filteredItems.map((item, index) => (
          <DynamicItemCard
            key={item.version.id || `item-${index}`}
            item={item as ProfileItem<T>}
            schema={schema}
            onUpdate={(data) => handleItemUpdate(item as ProfileItem<T>, data)}
            onDelete={() => handleItemDelete(item as ProfileItem<T>)}
            onAccept={isDraftItem(item) ? () => handleDraftAccept(item as ProfileItem<T>) : undefined}
            onReject={isDraftItem(item) ? () => handleDraftReject(item as ProfileItem<T>) : undefined}
            loading={isLoading}
          />
        ))}
      </Stack>
    );
  };
  
  return (
    <Box className={className}>
      {/* Section Header */}
      {renderHeader()}
      
      {/* Error Alert */}
      {renderError()}
      
      {/* Draft Banner */}
      {renderDraftBanner()}
      
      {/* Content */}
      {isLoading && (!sectionData || (activeItems.length === 0 && draftItems.length === 0)) ? (
        renderLoading()
      ) : isSingleType ? (
        renderSingleType()
      ) : (
        renderListType()
      )}
      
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
