/**
 * Version Store
 * 
 * Manages profile item versions, drafts, and version operations.
 * Implements optimistic updates with error handling and rollback.
 * 
 * Features:
 * - CRUD operations with optimistic updates
 * - Version operations (accept, reject)
 * - Error handling with rollback
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import logger from '@/lib/logger';
import {
  ProfileItem,
  ItemVersion,
  CreatorType,
} from '@/types/profile-schema.types';

// ==================== TYPES ====================

/**
 * Section data structure
 */
interface SectionData<T = unknown> {
  /** Active items (status = 'ACTIVE') */
  active: ProfileItem<T>[];
  
  /** Draft items (status = 'DRAFT') */
  drafts: ProfileItem<T>[];
  
  /** Whether the section is currently loading */
  loading: boolean;
  
  /** Error message (if any) */
  error: string | null;
  
  /** Last loaded timestamp */
  lastLoaded: number | null;
}

/**
 * Optimistic update state
 */
interface OptimisticUpdate {
  id: string;
  type: 'create' | 'update' | 'delete' | 'accept' | 'reject' | 'revert';
  sectionType: string;
  canonicalId?: string;
  previousState: unknown;
  timestamp: number;
}

/**
 * Version store state
 */
interface VersionStoreState {
  /** Section data keyed by section type */
  sections: Record<string, SectionData>;
  
  /** Optimistic updates in progress */
  optimisticUpdates: OptimisticUpdate[];
  
  // ===== Actions =====
  
  // CRUD actions
  createItem: <T = unknown>(sectionType: string, data: T, createdBy?: CreatorType, canonicalId?: string) => Promise<ProfileItem<T>>;
  updateActiveItem: <T = unknown>(sectionType: string, canonicalId: string, data: T) => Promise<ProfileItem<T>>;
  deleteItem: (canonicalId: string) => Promise<void>;
  
  // Version operations
  acceptDraft: (versionId: string) => Promise<ProfileItem>;
  rejectDraft: (versionId: string) => Promise<void>;
}

// ==================== API CLIENT ====================

/**
 * Import version API methods
 */
import * as versionApi from '@/lib/api/version';

// ==================== HELPER FUNCTIONS ====================

/**
 * Generate unique ID for optimistic updates
 */
function generateOptimisticId(): string {
  return `optimistic-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Initialize section data
 */
function initSectionData(): SectionData {
  return {
    active: [],
    drafts: [],
    loading: false,
    error: null,
    lastLoaded: null,
  };
}

/**
 * Convert ItemVersion to ProfileItem
 */
function versionToProfileItem<T = unknown>(version: ItemVersion<T>): ProfileItem<T> {
  return {
    version,
    data: version.data,
    hasDrafts: false,
    hasConflicts: false,
    versionCount: 1,
  };
}

/**
 * Find item in section by canonical_id
 */
function findItemByCanonicalId<T = unknown>(
  items: ProfileItem<T>[],
  canonicalId: string
): ProfileItem<T> | undefined {
  return items.find(item => item.version.canonical_id === canonicalId);
}

/**
 * Find item in section by version_id
 */
function findItemByVersionId<T = unknown>(
  items: ProfileItem<T>[],
  versionId: string
): ProfileItem<T> | undefined {
  return items.find(item => item.version.id === versionId);
}

/**
 * Remove item from array by canonical_id
 */
function removeItemByCanonicalId<T = unknown>(
  items: ProfileItem<T>[],
  canonicalId: string
): ProfileItem<T>[] {
  return items.filter(item => item.version.canonical_id !== canonicalId);
}

/**
 * Remove item from array by version_id
 */
function removeItemByVersionId<T = unknown>(
  items: ProfileItem<T>[],
  versionId: string
): ProfileItem<T>[] {
  return items.filter(item => item.version.id !== versionId);
}

// ==================== STORE IMPLEMENTATION ====================

/**
 * Version Store
 * 
 * Manages profile item versions with optimistic updates and error handling.
 */
export const useVersionStore = create<VersionStoreState>()(
  immer((set, get) => ({
    // ===== Initial State =====
    
    sections: {},
    optimisticUpdates: [],
    
    // ===== CRUD Actions =====
    
    /**
     * Create a new item (active or draft)
     */
    createItem: async <T = unknown>(
      sectionType: string,
      data: T,
      createdBy: CreatorType = 'USER',
      canonicalId?: string
    ): Promise<ProfileItem<T>> => {
      logger.debug(`[VersionStore] Creating item in ${sectionType}:`, { createdBy, canonicalId });
      
      // Generate optimistic ID
      const optimisticId = generateOptimisticId();
      const optimisticVersion: ItemVersion<T> = {
        id: optimisticId,
        auth0_user_id: '', // Will be filled by backend
        canonical_id: optimisticId,
        section_type: sectionType,
        version: 1,
        parent_id: null,
        status: createdBy === 'USER' ? 'ACTIVE' : 'DRAFT',
        created_by: createdBy,
        created_at: new Date().toISOString(),
        user_approved: createdBy === 'USER',
        user_edited: createdBy === 'USER',
        data,
      };
      const optimisticItem = versionToProfileItem(optimisticVersion);
      
      // Optimistic update
      set((state) => {
        if (!state.sections[sectionType]) {
          state.sections[sectionType] = initSectionData();
        }
        
        const section = state.sections[sectionType];
        if (createdBy === 'USER') {
          section.active.unshift(optimisticItem);
        } else {
          section.drafts.unshift(optimisticItem);
        }
        
        // Track optimistic update
        state.optimisticUpdates.push({
          id: optimisticId,
          type: 'create',
          sectionType,
          previousState: null,
          timestamp: Date.now(),
        });
      });
      
      try {
        const response: ProfileItem<T> = await versionApi.createItem(sectionType, data, createdBy, canonicalId);
        
        // Replace optimistic item with real item
        set((state) => {
          const section = state.sections[sectionType];
          const targetArray = createdBy === 'USER' ? section.active : section.drafts;
          
          const index = targetArray.findIndex(item => item.version.id === optimisticId);
          if (index !== -1) {
            targetArray[index] = response;
          }
          
          // Remove optimistic update
          state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== optimisticId);
        });
        
        logger.debug(`[VersionStore] Created item:`, response);
        return response;
      } catch (error) {
        logger.error(`[VersionStore] Error creating item:`, error);
        
        // Rollback optimistic update
        set((state) => {
          const section = state.sections[sectionType];
          const targetArray = createdBy === 'USER' ? section.active : section.drafts;
          
          const index = targetArray.findIndex(item => item.version.id === optimisticId);
          if (index !== -1) {
            targetArray.splice(index, 1);
          }
          
          // Remove optimistic update
          state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== optimisticId);
          
          section.error = error instanceof Error ? error.message : 'Failed to create item';
        });
        
        throw error;
      }
    },
    
    /**
     * Update an active item (creates new ACTIVE version with history)
     */
    updateActiveItem: async <T = unknown>(
      sectionType: string,
      canonicalId: string,
      data: T
    ): Promise<ProfileItem<T>> => {
      logger.debug(`[VersionStore] Updating active item: ${canonicalId}`);
      
      // Find the item to update (if section is loaded in store)
      let previousItem: ProfileItem<T> | null = null;
      
      const sections = get().sections;
      const section = sections[sectionType];
      if (section) {
        previousItem = findItemByCanonicalId(section.active, canonicalId) as ProfileItem<T> | null;
      }
      
      // Optimistic update (only if section is loaded in store)
      if (previousItem) {
        set((state) => {
          const section = state.sections[sectionType];
          const item = findItemByCanonicalId(section.active, canonicalId);
          if (item) {
            item.data = data;
            item.version.data = data;
            item.version.user_edited = true;
          }
          
          // Track optimistic update
          state.optimisticUpdates.push({
            id: canonicalId,
            type: 'update',
            sectionType,
            previousState: previousItem,
            timestamp: Date.now(),
          });
        });
      }
      
      try {
        const response: ProfileItem<T> = await versionApi.updateActiveItem(sectionType, canonicalId, data);
        
        // Replace with real data (only if section is loaded in store)
        if (previousItem) {
          set((state) => {
            const section = state.sections[sectionType];
            if (section) {
              const index = section.active.findIndex(item => item.version.canonical_id === canonicalId);
              if (index !== -1) {
                section.active[index] = response;
              }
            }
            
            // Remove optimistic update
            state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== canonicalId);
          });
        }
        
        logger.debug(`[VersionStore] Updated active item:`, response);
        return response;
      } catch (error) {
        logger.error(`[VersionStore] Error updating active item:`, error);
        
        // Rollback optimistic update (only if we did one)
        if (previousItem) {
          set((state) => {
            const section = state.sections[sectionType];
            if (section) {
              const index = section.active.findIndex(item => item.version.canonical_id === canonicalId);
              if (index !== -1) {
                section.active[index] = previousItem;
              }
              
              section.error = error instanceof Error ? error.message : 'Failed to update active item';
            }
            
            // Remove optimistic update
            state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== canonicalId);
          });
        }
        
        throw error;
      }
    },
    
    /**
     * Delete an item (mark all versions as ARCHIVED)
     */
    deleteItem: async (canonicalId: string): Promise<void> => {
      logger.debug(`[VersionStore] Deleting item: ${canonicalId}`);
      
      // Find the item to delete (if section is loaded in store)
      let sectionType: string | null = null;
      let previousActiveItem: ProfileItem | null = null;
      let previousDraftItems: ProfileItem[] = [];
      
      const sections = get().sections;
      for (const [type, section] of Object.entries(sections)) {
        const activeItem = findItemByCanonicalId(section.active, canonicalId);
        const draftItems = section.drafts.filter(item => item.version.canonical_id === canonicalId);
        
        if (activeItem || draftItems.length > 0) {
          sectionType = type;
          previousActiveItem = activeItem || null;
          previousDraftItems = draftItems;
          break;
        }
      }
      
      // Optimistic update (only if section is loaded in store)
      if (sectionType) {
        set((state) => {
          const section = state.sections[sectionType!];
          section.active = removeItemByCanonicalId(section.active, canonicalId);
          section.drafts = section.drafts.filter(item => item.version.canonical_id !== canonicalId);
          
          // Track optimistic update
          state.optimisticUpdates.push({
            id: canonicalId,
            type: 'delete',
            sectionType: sectionType!,
            canonicalId,
            previousState: { active: previousActiveItem, drafts: previousDraftItems },
            timestamp: Date.now(),
          });
        });
      }
      
      try {
        // Extract section type from canonical ID if not found in store
        // Canonical ID format: {sectionType}-{userId}
        const inferredSectionType = sectionType || canonicalId.split('-')[0];
        
        // Use the new deleteItem API that works for all items
        await versionApi.deleteItem(inferredSectionType, canonicalId);
        
        // Remove optimistic update
        if (sectionType) {
          set((state) => {
            state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== canonicalId);
          });
        }
        
        logger.debug(`[VersionStore] Deleted item: ${canonicalId}`);
      } catch (error) {
        logger.error(`[VersionStore] Error deleting item:`, error);
        
        // Rollback optimistic update (only if we did one)
        if (sectionType) {
          set((state) => {
            const section = state.sections[sectionType!];
            
            if (previousActiveItem) {
              section.active.push(previousActiveItem);
            }
            
            section.drafts.push(...previousDraftItems);
            
            // Remove optimistic update
            state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== canonicalId);
            
            section.error = error instanceof Error ? error.message : 'Failed to delete item';
          });
        }
        
        throw error;
      }
    },
    
    // ===== Version Operations =====
    
    /**
     * Accept a draft (promote to active)
     */
    acceptDraft: async (versionId: string): Promise<ProfileItem> => {
      logger.debug(`[VersionStore] Accepting draft: ${versionId}`);
      
      // Find the draft to accept (if section is loaded in store)
      let sectionType: string | null = null;
      let draftItem: ProfileItem | null = null;
      let previousActiveItem: ProfileItem | null = null;
      
      const sections = get().sections;
      for (const [type, section] of Object.entries(sections)) {
        const draft = findItemByVersionId(section.drafts, versionId);
        if (draft) {
          sectionType = type;
          draftItem = draft;
          previousActiveItem = findItemByCanonicalId(section.active, draft.version.canonical_id) || null;
          break;
        }
      }
      
      // Optimistic update (only if section is loaded in store)
      if (sectionType && draftItem) {
        set((state) => {
          const section = state.sections[sectionType!];
          
          // Remove draft
          section.drafts = removeItemByVersionId(section.drafts, versionId);
          
          // Update or add to active
          const canonicalId = draftItem!.version.canonical_id;
          const activeIndex = section.active.findIndex(
            item => item.version.canonical_id === canonicalId
          );
          
          const optimisticActiveItem: ProfileItem = {
            ...draftItem!,
            version: {
              ...draftItem!.version,
              status: 'ACTIVE',
              user_approved: true,
            },
          };
          
          if (activeIndex !== -1) {
            section.active[activeIndex] = optimisticActiveItem;
          } else {
            section.active.unshift(optimisticActiveItem);
          }
          
          // Track optimistic update
          state.optimisticUpdates.push({
            id: versionId,
            type: 'accept',
            sectionType: sectionType!,
            canonicalId,
            previousState: { draft: draftItem, active: previousActiveItem },
            timestamp: Date.now(),
          });
        });
      }
      
      try {
        const response: ProfileItem = await versionApi.promoteDraft(versionId);
        
        // Replace with real data (only if section is loaded in store)
        if (sectionType && draftItem) {
          set((state) => {
            const section = state.sections[sectionType!];
            if (section) {
              const canonicalId = response.version.canonical_id;
              const activeIndex = section.active.findIndex(
                item => item.version.canonical_id === canonicalId
              );
              
              if (activeIndex !== -1) {
                section.active[activeIndex] = response;
              }
            }
            
            // Remove optimistic update
            state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== versionId);
          });
        }
        
        logger.debug(`[VersionStore] Accepted draft:`, response);
        return response;
      } catch (error) {
        logger.error(`[VersionStore] Error accepting draft:`, error);
        
        // Rollback optimistic update (only if we did one)
        if (sectionType && draftItem) {
          set((state) => {
            const section = state.sections[sectionType!];
            if (section) {
              const canonicalId = draftItem!.version.canonical_id;
              
              // Restore draft
              section.drafts.push(draftItem!);
              
              // Restore or remove active
              if (previousActiveItem) {
                const activeIndex = section.active.findIndex(
                  item => item.version.canonical_id === canonicalId
                );
                if (activeIndex !== -1) {
                  section.active[activeIndex] = previousActiveItem;
                }
              } else {
                section.active = removeItemByCanonicalId(section.active, canonicalId);
              }
              
              section.error = error instanceof Error ? error.message : 'Failed to accept draft';
            }
            
            // Remove optimistic update
            state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== versionId);
          });
        }
        
        throw error;
      }
    },
    
    /**
     * Reject a draft (delete it)
     */
    rejectDraft: async (versionId: string): Promise<void> => {
      logger.debug(`[VersionStore] Rejecting draft: ${versionId}`);
      
      // Find the draft to reject (if section is loaded in store)
      let sectionType: string | null = null;
      let draftItem: ProfileItem | null = null;
      
      const sections = get().sections;
      for (const [type, section] of Object.entries(sections)) {
        const draft = findItemByVersionId(section.drafts, versionId);
        if (draft) {
          sectionType = type;
          draftItem = draft;
          break;
        }
      }
      
      // Optimistic update (only if section is loaded in store)
      if (sectionType && draftItem) {
        set((state) => {
          const section = state.sections[sectionType!];
          section.drafts = removeItemByVersionId(section.drafts, versionId);
          
          // Track optimistic update
          state.optimisticUpdates.push({
            id: versionId,
            type: 'reject',
            sectionType: sectionType!,
            previousState: draftItem,
            timestamp: Date.now(),
          });
        });
      }
      
      try {
        await versionApi.deleteDraft(versionId);
        
        // Remove optimistic update
        if (sectionType && draftItem) {
          set((state) => {
            state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== versionId);
          });
        }
        
        logger.debug(`[VersionStore] Rejected draft: ${versionId}`);
      } catch (error) {
        logger.error(`[VersionStore] Error rejecting draft:`, error);
        
        // Rollback optimistic update (only if we did one)
        if (sectionType && draftItem) {
          set((state) => {
            const section = state.sections[sectionType!];
            if (section) {
              section.drafts.push(draftItem!);
              section.error = error instanceof Error ? error.message : 'Failed to reject draft';
            }
            
            // Remove optimistic update
            state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== versionId);
          });
        }
        
        throw error;
      }
    },
  }))
);
