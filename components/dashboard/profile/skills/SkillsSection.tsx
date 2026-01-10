/**
 * SkillsSection Component
 * 
 * Main wrapper for the Skills section with table view, compare view, and quick add.
 * Integrates with the existing versioning system and DynamicSection pattern.
 * 
 * Note: This component receives data from parent DynamicSection via props
 * to avoid duplicate fetching and ensure consistent state.
 */

import React, { useState, useCallback } from 'react';
import { Box, CircularProgress, Paper, Stack, Typography, Button, alpha, useTheme } from '@mui/material';
import { CheckCircle as CheckCircleIcon, Cancel as CancelIcon } from '@mui/icons-material';
import { SkillsTableView } from './SkillsTableView';
import { SkillsCompareView } from './SkillsCompareView';
import { useVersionStore } from '@/store/versionStore';
import { useSnackbar } from '@/hooks/useSnackbar';
import type { ProfileItem } from '@/types/profile-schema.types';
import type { SkillItem } from '@/config/schemas/skills.schema';
import * as versionApi from '@/lib/api/version';
import logger from '@/lib/logger';

type ViewMode = 'table' | 'compare';

export interface SkillsSectionProps {
  /** Active skill items */
  activeItems: ProfileItem<SkillItem>[];
  /** Draft skill items */
  draftItems: ProfileItem<SkillItem>[];
  /** Loading state */
  isLoading: boolean;
  /** Error state */
  error?: Error | null;
  /** Revalidation callback */
  onRevalidate: () => Promise<void>;
}

export const SkillsSection: React.FC<SkillsSectionProps> = ({
  activeItems,
  draftItems,
  isLoading,
  error,
  onRevalidate,
}) => {
  const theme = useTheme();
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  const { showSnackbar } = useSnackbar();

  // Version store actions
  const createItem = useVersionStore((state) => state.createItem);
  const updateItem = useVersionStore((state) => state.updateItem);
  const updateActiveItem = useVersionStore((state) => state.updateActiveItem);
  const deleteItem = useVersionStore((state) => state.deleteItem);
  const acceptDraft = useVersionStore((state) => state.acceptDraft);
  const rejectDraft = useVersionStore((state) => state.rejectDraft);

  // Handle item update
  const handleUpdate = useCallback(
    async (item: ProfileItem<SkillItem>, data: SkillItem) => {
      try {
        const isDraft = item.version.status === 'DRAFT';

        if (isDraft) {
          await updateItem(item.version.id, data, true);
        } else {
          await updateActiveItem('skills', item.version.canonical_id, data);
        }

        await onRevalidate();
        showSnackbar('Skill updated successfully', 'success');
      } catch (error) {
        console.error('Failed to update skill:', error);
        showSnackbar('Failed to update skill', 'error');
        throw error;
      }
    },
    [updateItem, updateActiveItem, onRevalidate, showSnackbar]
  );

  // Handle item delete
  const handleDelete = useCallback(
    async (item: ProfileItem<SkillItem>) => {
      try {
        await deleteItem(item.version.canonical_id);
        await onRevalidate();
        showSnackbar('Skill deleted successfully', 'success');
      } catch (error) {
        console.error('Failed to delete skill:', error);
        showSnackbar('Failed to delete skill', 'error');
        throw error;
      }
    },
    [deleteItem, onRevalidate, showSnackbar]
  );

  // Handle draft accept
  const handleAccept = useCallback(
    async (item: ProfileItem<SkillItem>) => {
      try {
        await acceptDraft(item.version.id);
        await onRevalidate();
        showSnackbar('Draft accepted successfully', 'success');
      } catch (error) {
        console.error('Failed to accept draft:', error);
        showSnackbar('Failed to accept draft', 'error');
        throw error;
      }
    },
    [acceptDraft, onRevalidate, showSnackbar]
  );

  // Handle draft reject
  const handleReject = useCallback(
    async (item: ProfileItem<SkillItem>) => {
      try {
        await rejectDraft(item.version.id);
        await onRevalidate();
        showSnackbar('Draft rejected successfully', 'success');
      } catch (error) {
        console.error('Failed to reject draft:', error);
        showSnackbar('Failed to reject draft', 'error');
        throw error;
      }
    },
    [rejectDraft, onRevalidate, showSnackbar]
  );

  // Handle bulk delete
  const handleBulkDelete = useCallback(
    async (items: ProfileItem<SkillItem>[]) => {
      try {
        await Promise.all(items.map((item) => deleteItem(item.version.canonical_id)));
        await onRevalidate();
        showSnackbar(`${items.length} skills deleted successfully`, 'success');
      } catch (error) {
        console.error('Failed to bulk delete:', error);
        showSnackbar('Failed to delete skills', 'error');
        throw error;
      }
    },
    [deleteItem, onRevalidate, showSnackbar]
  );

  // Handle bulk update
  const handleBulkUpdate = useCallback(
    async (items: ProfileItem<SkillItem>[], fields: Partial<SkillItem>) => {
      try {
        await Promise.all(
          items.map((item) => {
            const isDraft = item.version.status === 'DRAFT';
            const updatedData = { ...item.data, ...fields };

            if (isDraft) {
              return updateItem(item.version.id, updatedData, true);
            } else {
              return updateActiveItem('skills', item.version.canonical_id, updatedData);
            }
          })
        );
        await onRevalidate();
        showSnackbar(`${items.length} skills updated successfully`, 'success');
      } catch (error) {
        console.error('Failed to bulk update:', error);
        showSnackbar('Failed to update skills', 'error');
        throw error;
      }
    },
    [updateItem, updateActiveItem, onRevalidate, showSnackbar]
  );

  // Handle accept all drafts using bulk API
  const handleAcceptAll = useCallback(async () => {
    try {
      const draftVersionIds = draftItems.map((d) => d.version.id);
      
      if (draftVersionIds.length === 0) {
        logger.warn('[SkillsSection] No drafts to accept');
        return;
      }

      logger.info('[SkillsSection] Accepting drafts:', draftVersionIds);
      const response = await versionApi.bulkPromoteDrafts(draftVersionIds);

      if (response.errors.length > 0) {
        showSnackbar(
          `Partially completed: ${response.results.length} succeeded, ${response.errors.length} failed`,
          'warning'
        );
      } else {
        showSnackbar('All drafts accepted successfully', 'success');
      }

      await onRevalidate();
      setViewMode('table');
    } catch (error) {
      console.error('Failed to accept all drafts:', error);
      showSnackbar('Failed to accept all drafts', 'error');
      throw error;
    }
  }, [draftItems, onRevalidate, showSnackbar]);

  // Handle reject all drafts using bulk API
  const handleRejectAll = useCallback(async () => {
    try {
      const draftVersionIds = draftItems.map((d) => d.version.id);
      
      if (draftVersionIds.length === 0) {
        logger.warn('[SkillsSection] No drafts to reject');
        return;
      }

      logger.info('[SkillsSection] Rejecting drafts:', draftVersionIds);
      const response = await versionApi.bulkDeleteDrafts(draftVersionIds);

      if (response.errors.length > 0) {
        showSnackbar(
          `Partially completed: ${response.successCount} succeeded, ${response.errors.length} failed`,
          'warning'
        );
      } else {
        showSnackbar('All drafts rejected successfully', 'success');
      }

      await onRevalidate();
      setViewMode('table');
    } catch (error) {
      console.error('Failed to reject all drafts:', error);
      showSnackbar('Failed to reject all drafts', 'error');
      throw error;
    }
  }, [draftItems, onRevalidate, showSnackbar]);

  // Handle bulk accept selected drafts using bulk API
  const handleBulkAccept = useCallback(async (items: ProfileItem<SkillItem>[]) => {
    try {
      const draftVersionIds = items.map((item) => item.version.id);
      
      if (draftVersionIds.length === 0) {
        logger.warn('[SkillsSection] No drafts to accept');
        return;
      }

      logger.info('[SkillsSection] Accepting selected drafts:', draftVersionIds);
      const response = await versionApi.bulkPromoteDrafts(draftVersionIds);

      if (response.errors.length > 0) {
        showSnackbar(
          `Partially completed: ${response.results.length} succeeded, ${response.errors.length} failed`,
          'warning'
        );
      } else {
        showSnackbar(
          `${response.results.length} draft${response.results.length !== 1 ? 's' : ''} accepted successfully`,
          'success'
        );
      }

      await onRevalidate();
    } catch (error) {
      console.error('Failed to accept selected drafts:', error);
      showSnackbar('Failed to accept selected drafts', 'error');
      throw error;
    }
  }, [onRevalidate, showSnackbar]);

  // Handle bulk reject selected drafts using bulk API
  const handleBulkReject = useCallback(async (items: ProfileItem<SkillItem>[]) => {
    try {
      const draftVersionIds = items.map((item) => item.version.id);
      
      if (draftVersionIds.length === 0) {
        logger.warn('[SkillsSection] No drafts to reject');
        return;
      }

      logger.info('[SkillsSection] Rejecting selected drafts:', draftVersionIds);
      const response = await versionApi.bulkDeleteDrafts(draftVersionIds);

      if (response.errors.length > 0) {
        showSnackbar(
          `Partially completed: ${response.successCount} succeeded, ${response.errors.length} failed`,
          'warning'
        );
      } else {
        showSnackbar(
          `${response.successCount} draft${response.successCount !== 1 ? 's' : ''} rejected successfully`,
          'success'
        );
      }

      await onRevalidate();
    } catch (error) {
      console.error('Failed to reject selected drafts:', error);
      showSnackbar('Failed to reject selected drafts', 'error');
      throw error;
    }
  }, [onRevalidate, showSnackbar]);

  // Handle quick add
  const handleQuickAdd = useCallback(
    async (skills: Omit<SkillItem, 'id' | 'display_order'>[]) => {
      try {
        // Create all skills
        const createPromises = skills.map((skill) =>
          createItem('skills', skill as SkillItem, 'USER')
        );
        
        await Promise.all(createPromises);
        
        // Force revalidation to fetch updated data
        await onRevalidate();
        
        showSnackbar(
          `${skills.length} skill${skills.length !== 1 ? 's' : ''} added successfully`,
          'success'
        );
      } catch (error) {
        console.error('Failed to add skills:', error);
        showSnackbar('Failed to add skills', 'error');
        throw error;
      }
    },
    [createItem, onRevalidate, showSnackbar]
  );

  // Get existing skill names for duplicate detection
  const existingSkillNames = [...activeItems, ...draftItems].map(
    (item) => item.data.skill_name
  );

  // Count new items vs changed items for draft action bar
  const hasDrafts = draftItems.length > 0;
  const newItemCount = draftItems.filter(
    (d) => !activeItems.find((a) => a.version.canonical_id === d.version.canonical_id)
  ).length;
  const changedItemCount = draftItems.filter((d) =>
    activeItems.find((a) => a.version.canonical_id === d.version.canonical_id)
  ).length;

  // Render draft action bar
  const renderDraftActionBar = () => {
    if (!hasDrafts) return null;

    // Determine message based on what we have
    let message = '';
    if (newItemCount > 0 && changedItemCount > 0) {
      message = `${newItemCount} new, ${changedItemCount} ${changedItemCount === 1 ? 'change' : 'changes'}`;
    } else if (newItemCount > 0) {
      message = `${newItemCount} new ${newItemCount === 1 ? 'item' : 'items'}`;
    } else {
      message = `${changedItemCount} ${changedItemCount === 1 ? 'change' : 'changes'}`;
    }

    return (
      <Paper
        elevation={0}
        sx={{
          mb: 2,
          px: 2,
          py: 1.5,
          bgcolor: alpha(theme.palette.info.main, 0.08),
          border: '1px solid',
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
          <Typography variant="body2" color="info.dark" sx={{ fontWeight: 500 }}>
            {message}
          </Typography>

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button
              size="small"
              variant="contained"
              color="success"
              startIcon={<CheckCircleIcon />}
              onClick={handleAcceptAll}
              disabled={isLoading}
              sx={{ minWidth: 'auto' }}
            >
              Accept All
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="error"
              startIcon={<CancelIcon />}
              onClick={handleRejectAll}
              disabled={isLoading}
              sx={{ minWidth: 'auto' }}
            >
              Reject All
            </Button>
          </Stack>
        </Stack>
      </Paper>
    );
  };

  if (isLoading && activeItems.length === 0 && draftItems.length === 0) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 2, color: 'error.main' }}>
        Error loading skills: {error.message}
      </Box>
    );
  }

  return (
    <Box>
      {/* Draft Action Bar - Only show in table view */}
      {viewMode === 'table' && renderDraftActionBar()}

      {viewMode === 'table' ? (
        <SkillsTableView
          activeItems={activeItems}
          draftItems={draftItems}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          onAccept={handleAccept}
          onReject={handleReject}
          onBulkDelete={handleBulkDelete}
          onBulkUpdate={handleBulkUpdate}
          onBulkAccept={handleBulkAccept}
          onBulkReject={handleBulkReject}
          onQuickAdd={handleQuickAdd}
          onCompareMode={() => setViewMode('compare')}
          loading={isLoading}
          existingSkills={existingSkillNames}
        />
      ) : (
        <SkillsCompareView
          activeItems={activeItems}
          draftItems={draftItems}
          onAccept={handleAccept}
          onReject={handleReject}
          onAcceptAll={handleAcceptAll}
          onRejectAll={handleRejectAll}
          onBack={() => setViewMode('table')}
          loading={isLoading}
        />
      )}
    </Box>
  );
};

export default SkillsSection;
