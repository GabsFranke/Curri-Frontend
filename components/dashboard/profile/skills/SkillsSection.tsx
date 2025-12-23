/**
 * SkillsSection Component
 * 
 * Main wrapper for the Skills section with table view, compare view, and quick add.
 * Integrates with the existing versioning system and DynamicSection pattern.
 */

import React, { useState, useCallback } from 'react';
import { Box, CircularProgress } from '@mui/material';
import { SkillsTableView } from './SkillsTableView';
import { SkillsCompareView } from './SkillsCompareView';
import { useSection } from '@/hooks/useSection';
import { useVersionStore } from '@/store/versionStore';
import { useSnackbar } from '@/hooks/useSnackbar';
import type { ProfileItem } from '@/types/profile-schema.types';
import type { SkillItem } from '@/config/schemas/skills.schema';

type ViewMode = 'table' | 'compare';

export const SkillsSection: React.FC = () => {
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  const { showSnackbar } = useSnackbar();

  // Fetch section data
  const {
    active: activeItems,
    drafts: draftItems,
    isLoading,
    error,
    mutate: revalidate,
  } = useSection<SkillItem>('skills', true);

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

        await revalidate();
        showSnackbar('Skill updated successfully', 'success');
      } catch (error) {
        console.error('Failed to update skill:', error);
        showSnackbar('Failed to update skill', 'error');
        throw error;
      }
    },
    [updateItem, updateActiveItem, revalidate, showSnackbar]
  );

  // Handle item delete
  const handleDelete = useCallback(
    async (item: ProfileItem<SkillItem>) => {
      try {
        await deleteItem(item.version.canonical_id);
        await revalidate();
        showSnackbar('Skill deleted successfully', 'success');
      } catch (error) {
        console.error('Failed to delete skill:', error);
        showSnackbar('Failed to delete skill', 'error');
        throw error;
      }
    },
    [deleteItem, revalidate, showSnackbar]
  );

  // Handle draft accept
  const handleAccept = useCallback(
    async (item: ProfileItem<SkillItem>) => {
      try {
        await acceptDraft(item.version.id);
        await revalidate();
        showSnackbar('Draft accepted successfully', 'success');
      } catch (error) {
        console.error('Failed to accept draft:', error);
        showSnackbar('Failed to accept draft', 'error');
        throw error;
      }
    },
    [acceptDraft, revalidate, showSnackbar]
  );

  // Handle draft reject
  const handleReject = useCallback(
    async (item: ProfileItem<SkillItem>) => {
      try {
        await rejectDraft(item.version.id);
        await revalidate();
        showSnackbar('Draft rejected successfully', 'success');
      } catch (error) {
        console.error('Failed to reject draft:', error);
        showSnackbar('Failed to reject draft', 'error');
        throw error;
      }
    },
    [rejectDraft, revalidate, showSnackbar]
  );

  // Handle bulk delete
  const handleBulkDelete = useCallback(
    async (items: ProfileItem<SkillItem>[]) => {
      try {
        await Promise.all(items.map((item) => deleteItem(item.version.canonical_id)));
        await revalidate();
        showSnackbar(`${items.length} skills deleted successfully`, 'success');
      } catch (error) {
        console.error('Failed to bulk delete:', error);
        showSnackbar('Failed to delete skills', 'error');
        throw error;
      }
    },
    [deleteItem, revalidate, showSnackbar]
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
        await revalidate();
        showSnackbar(`${items.length} skills updated successfully`, 'success');
      } catch (error) {
        console.error('Failed to bulk update:', error);
        showSnackbar('Failed to update skills', 'error');
        throw error;
      }
    },
    [updateItem, updateActiveItem, revalidate, showSnackbar]
  );

  // Handle accept all drafts
  const handleAcceptAll = useCallback(async () => {
    try {
      await Promise.all(draftItems.map((draft) => acceptDraft(draft.version.id)));
      await revalidate();
      showSnackbar('All drafts accepted successfully', 'success');
      setViewMode('table');
    } catch (error) {
      console.error('Failed to accept all drafts:', error);
      showSnackbar('Failed to accept all drafts', 'error');
      throw error;
    }
  }, [draftItems, acceptDraft, revalidate, showSnackbar]);

  // Handle reject all drafts
  const handleRejectAll = useCallback(async () => {
    try {
      await Promise.all(draftItems.map((draft) => rejectDraft(draft.version.id)));
      await revalidate();
      showSnackbar('All drafts rejected successfully', 'success');
      setViewMode('table');
    } catch (error) {
      console.error('Failed to reject all drafts:', error);
      showSnackbar('Failed to reject all drafts', 'error');
      throw error;
    }
  }, [draftItems, rejectDraft, revalidate, showSnackbar]);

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
        await revalidate();
        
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
    [createItem, revalidate, showSnackbar]
  );

  // Get existing skill names for duplicate detection
  const existingSkillNames = [...activeItems, ...draftItems].map(
    (item) => item.data.skill_name
  );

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
