/**
 * Version Store
 * 
 * Manages profile item versions, drafts, and version operations.
 * Implements optimistic updates with error handling and rollback.
 * 
 * Features:
 * - Load active items and drafts per section
 * - CRUD operations with optimistic updates
 * - Version operations (accept, reject, revert)
 * - Conflict resolution
 * - Error handling with rollback
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import logger from '@/lib/logger';
import {
  ProfileItem,
  ItemVersion,
  ConflictGroup,
  VersionHistory,
  CreatorType,
} from '@/types/profile-schema.types';
import { revalidateSection } from '@/hooks/useSection';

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
 * Version history cache
 */
interface VersionCache {
  [canonicalId: string]: {
    versions: ItemVersion[];
    loading: boolean;
    error: string | null;
    lastLoaded: number;
  };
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
  // ===== Data =====
  
  /** Section data keyed by section type */
  sections: Record<string, SectionData>;
  
  /** Version history cache keyed by canonical_id */
  versionCache: VersionCache;
  
  /** Conflicts keyed by section type */
  conflicts: Record<string, ConflictGroup[]>;
  
  // ===== UI State =====
  
  /** Currently editing item ID */
  editingItemId: string | null;
  
  /** Currently comparing item ID */
  comparingItemId: string | null;
  
  /** Optimistic updates in progress */
  optimisticUpdates: OptimisticUpdate[];
  
  // ===== Actions =====
  
  // Loading actions
  loadSection: (sectionType: string, includeDrafts?: boolean) => Promise<void>;
  loadVersionHistory: (canonicalId: string) => Promise<void>;
  loadBulkVersionHistory: (canonicalIds: string[]) => Promise<void>;
  loadConflicts: (sectionType?: string) => Promise<void>;
  
  // CRUD actions
  createItem: <T = unknown>(sectionType: string, data: T, createdBy?: CreatorType, canonicalId?: string) => Promise<ProfileItem<T>>;
  updateItem: <T = unknown>(versionId: string, data: T, userEdited?: boolean) => Promise<ProfileItem<T>>;
  updateActiveItem: <T = unknown>(sectionType: string, canonicalId: string, data: T) => Promise<ProfileItem<T>>;
  deleteItem: (canonicalId: string) => Promise<void>;
  
  // Version operations
  acceptDraft: (versionId: string) => Promise<ProfileItem>;
  rejectDraft: (versionId: string) => Promise<void>;
  acceptAllDrafts: (
    sectionType: string,
    onProgress?: (current: number, total: number) => void
  ) => Promise<{ successCount: number; failureCount: number; errors: Array<{ versionId: string; error: unknown }> }>;
  rejectAllDrafts: (
    sectionType: string,
    onProgress?: (current: number, total: number) => void
  ) => Promise<{ successCount: number; failureCount: number; errors: Array<{ versionId: string; error: unknown }> }>;
  revertToVersion: (canonicalId: string, versionId: string) => Promise<ProfileItem>;
  resolveConflict: (canonicalId: string, chosenVersionId: string) => Promise<ProfileItem>;
  
  // UI state actions
  setEditingItem: (itemId: string | null) => void;
  setComparingItem: (itemId: string | null) => void;
  
  // Utility actions
  clearSectionError: (sectionType: string) => void;
  refreshSection: (sectionType: string) => Promise<void>;
  clearCache: () => void;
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
    versionCache: {},
    conflicts: {},
    editingItemId: null,
    comparingItemId: null,
    optimisticUpdates: [],
    
    // ===== Loading Actions =====
    
    /**
     * Load section data (active items and optionally drafts)
     */
    loadSection: async (sectionType: string, includeDrafts = true) => {
      logger.debug(`[VersionStore] Loading section: ${sectionType}, includeDrafts: ${includeDrafts}`);
      
      // Set loading state
      set((state) => {
        if (!state.sections[sectionType]) {
          state.sections[sectionType] = initSectionData();
        }
        state.sections[sectionType].loading = true;
        state.sections[sectionType].error = null;
      });
      
      try {
        const response = await versionApi.getSectionData(sectionType, includeDrafts);
        
        set((state) => {
          const section = state.sections[sectionType];
          section.active = response.active || [];
          section.drafts = response.drafts || [];
          section.loading = false;
          section.lastLoaded = Date.now();
          
          logger.debug(`[VersionStore] Loaded section ${sectionType}:`, {
            activeCount: section.active.length,
            draftCount: section.drafts.length,
          });
        });
      } catch (error) {
        logger.error(`[VersionStore] Error loading section ${sectionType}:`, error);
        
        set((state) => {
          const section = state.sections[sectionType];
          section.loading = false;
          section.error = error instanceof Error ? error.message : 'Failed to load section';
        });
        
        throw error;
      }
    },
    
    /**
     * Load version history for an item
     */
    loadVersionHistory: async (canonicalId: string) => {
      logger.debug(`[VersionStore] Loading version history: ${canonicalId}`);
      
      // Set loading state
      set((state) => {
        if (!state.versionCache[canonicalId]) {
          state.versionCache[canonicalId] = {
            versions: [],
            loading: true,
            error: null,
            lastLoaded: 0,
          };
        } else {
          state.versionCache[canonicalId].loading = true;
          state.versionCache[canonicalId].error = null;
        }
      });
      
      try {
        const response: VersionHistory = await versionApi.getVersionHistory(canonicalId);
        
        set((state) => {
          state.versionCache[canonicalId] = {
            versions: response.versions,
            loading: false,
            error: null,
            lastLoaded: Date.now(),
          };
          
          logger.debug(`[VersionStore] Loaded ${response.versions.length} versions for ${canonicalId}`);
        });
      } catch (error) {
        logger.error(`[VersionStore] Error loading version history for ${canonicalId}:`, error);
        
        set((state) => {
          if (state.versionCache[canonicalId]) {
            state.versionCache[canonicalId].loading = false;
            state.versionCache[canonicalId].error = error instanceof Error ? error.message : 'Failed to load version history';
          }
        });
        
        throw error;
      }
    },
    
    /**
     * Load version history for multiple items (bulk)
     */
    loadBulkVersionHistory: async (canonicalIds: string[]) => {
      if (canonicalIds.length === 0) return;
      
      logger.debug(`[VersionStore] Loading bulk version history for ${canonicalIds.length} items`);
      
      // Set loading state for all items
      set((state) => {
        canonicalIds.forEach(canonicalId => {
          if (!state.versionCache[canonicalId]) {
            state.versionCache[canonicalId] = {
              versions: [],
              loading: true,
              error: null,
              lastLoaded: 0,
            };
          } else {
            state.versionCache[canonicalId].loading = true;
            state.versionCache[canonicalId].error = null;
          }
        });
      });
      
      try {
        const response = await versionApi.getBulkVersionHistory(canonicalIds);
        
        set((state) => {
          Object.entries(response).forEach(([canonicalId, history]) => {
            state.versionCache[canonicalId] = {
              versions: history.versions,
              loading: false,
              error: null,
              lastLoaded: Date.now(),
            };
          });
          
          logger.debug(`[VersionStore] Loaded version history for ${Object.keys(response).length} items in bulk`);
        });
      } catch (error) {
        logger.error(`[VersionStore] Error loading bulk version history:`, error);
        
        // Mark all as failed
        set((state) => {
          canonicalIds.forEach(canonicalId => {
            if (state.versionCache[canonicalId]) {
              state.versionCache[canonicalId].loading = false;
              state.versionCache[canonicalId].error = error instanceof Error ? error.message : 'Failed to load version history';
            }
          });
        });
        
        throw error;
      }
    },
    
    /**
     * Load conflicts for a section or all sections
     */
    loadConflicts: async (sectionType?: string) => {
      logger.debug(`[VersionStore] Loading conflicts${sectionType ? ` for ${sectionType}` : ''}`);
      
      try {
        const response: ConflictGroup[] = await versionApi.getConflicts(sectionType);
        
        set((state) => {
          if (sectionType) {
            state.conflicts[sectionType] = response;
          } else {
            // Group conflicts by section type
            const groupedConflicts: Record<string, ConflictGroup[]> = {};
            response.forEach(conflict => {
              if (!groupedConflicts[conflict.section_type]) {
                groupedConflicts[conflict.section_type] = [];
              }
              groupedConflicts[conflict.section_type].push(conflict);
            });
            state.conflicts = groupedConflicts;
          }
          
          logger.debug(`[VersionStore] Loaded ${response.length} conflicts`);
        });
      } catch (error) {
        logger.error(`[VersionStore] Error loading conflicts:`, error);
        throw error;
      }
    },
    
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
     * Update a draft item
     */
    updateItem: async <T = unknown>(versionId: string, data: T, userEdited?: boolean): Promise<ProfileItem<T>> => {
      logger.debug(`[VersionStore] Updating item: ${versionId}`, { userEdited });
      
      // Find the item to update
      let sectionType: string | null = null;
      let previousItem: ProfileItem<T> | null = null;
      
      const sections = get().sections;
      for (const [type, section] of Object.entries(sections)) {
        const item = findItemByVersionId(section.drafts, versionId);
        if (item) {
          sectionType = type;
          previousItem = item as ProfileItem<T>;
          break;
        }
      }
      
      if (!sectionType || !previousItem) {
        throw new Error(`Item with version ID ${versionId} not found`);
      }
      
      // Optimistic update
      set((state) => {
        const section = state.sections[sectionType!];
        const item = findItemByVersionId(section.drafts, versionId);
        if (item) {
          item.data = data;
          item.version.data = data;
          if (userEdited !== undefined) {
            item.version.user_edited = userEdited;
          }
        }
        
        // Track optimistic update
        state.optimisticUpdates.push({
          id: versionId,
          type: 'update',
          sectionType: sectionType!,
          previousState: previousItem,
          timestamp: Date.now(),
        });
      });
      
      try {
        const response: ProfileItem<T> = await versionApi.updateDraft(versionId, data, userEdited);
        
        // Replace with real data
        set((state) => {
          const section = state.sections[sectionType!];
          const index = section.drafts.findIndex(item => item.version.id === versionId);
          if (index !== -1) {
            section.drafts[index] = response;
          }
          
          // Remove optimistic update
          state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== versionId);
        });
        
        logger.debug(`[VersionStore] Updated item:`, response);
        return response;
      } catch (error) {
        logger.error(`[VersionStore] Error updating item:`, error);
        
        // Rollback optimistic update
        set((state) => {
          const section = state.sections[sectionType!];
          const index = section.drafts.findIndex(item => item.version.id === versionId);
          if (index !== -1 && previousItem) {
            section.drafts[index] = previousItem;
          }
          
          // Remove optimistic update
          state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== versionId);
          
          section.error = error instanceof Error ? error.message : 'Failed to update item';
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
    
    /**
     * Accept all drafts in a section (using bulk API)
     */
    acceptAllDrafts: async (
      sectionType: string,
      onProgress?: (current: number, total: number) => void
    ): Promise<{ successCount: number; failureCount: number; errors: Array<{ versionId: string; error: unknown }> }> => {
      logger.debug(`[VersionStore] Accepting all drafts in ${sectionType}`);
      
      const section = get().sections[sectionType];
      if (!section || section.drafts.length === 0) {
        logger.warn(`[VersionStore] No drafts to accept in ${sectionType}`);
        return { successCount: 0, failureCount: 0, errors: [] };
      }
      
      const drafts = [...section.drafts];
      const versionIds = drafts.map(d => d.version.id);
      
      // Optimistic update - remove all drafts and update active items
      const previousState = { drafts: [...drafts], active: [...section.active] };
      
      set((state) => {
        const section = state.sections[sectionType];
        
        // Remove all drafts
        section.drafts = [];
        
        // Update active items (simplified - actual response will have correct data)
        drafts.forEach(draft => {
          const canonicalId = draft.version.canonical_id;
          const activeIndex = section.active.findIndex(
            item => item.version.canonical_id === canonicalId
          );
          
          const promotedItem: ProfileItem = {
            ...draft,
            version: {
              ...draft.version,
              status: 'ACTIVE',
              user_approved: true,
            },
          };
          
          if (activeIndex !== -1) {
            section.active[activeIndex] = promotedItem;
          } else {
            section.active.unshift(promotedItem);
          }
        });
      });
      
      try {
        const response = await versionApi.bulkPromoteDrafts(versionIds);
        
        // Update with real data
        set((state) => {
          const section = state.sections[sectionType];
          
          // Update active items with real responses
          response.results.forEach(item => {
            const canonicalId = item.version.canonical_id;
            const activeIndex = section.active.findIndex(
              i => i.version.canonical_id === canonicalId
            );
            if (activeIndex !== -1) {
              section.active[activeIndex] = item;
            }
          });
        });
        
        const result = {
          successCount: response.results.length,
          failureCount: response.errors.length,
          errors: response.errors.map(e => ({ versionId: e.versionId, error: e.error })),
        };
        
        if (response.errors.length > 0) {
          logger.warn(`[VersionStore] Accepted ${response.results.length} of ${drafts.length} drafts, ${response.errors.length} failed`, response.errors);
        } else {
          logger.debug(`[VersionStore] Accepted all ${drafts.length} drafts in ${sectionType}`);
        }
        
        if (onProgress) {
          onProgress(drafts.length, drafts.length);
        }
        
        return result;
      } catch (error) {
        logger.error(`[VersionStore] Error accepting all drafts:`, error);
        
        // Rollback optimistic update
        set((state) => {
          const section = state.sections[sectionType];
          section.drafts = previousState.drafts;
          section.active = previousState.active;
          section.error = error instanceof Error ? error.message : 'Failed to accept drafts';
        });
        
        throw error;
      }
    },
    
    /**
     * Reject all drafts in a section (using bulk API)
     * Note: This method works with SWR-managed data, so it doesn't use store state
     */
    rejectAllDrafts: async (
      sectionType: string,
      onProgress?: (current: number, total: number) => void
    ): Promise<{ successCount: number; failureCount: number; errors: Array<{ versionId: string; error: unknown }> }> => {
      logger.debug(`[VersionStore] Rejecting all drafts in ${sectionType}`);
      
      // Get section from store (may be empty if using SWR)
      const section = get().sections[sectionType];
      
      // If section exists in store and has drafts, use them
      // Otherwise, caller should handle the data (SWR-based components)
      if (!section || section.drafts.length === 0) {
        logger.warn(`[VersionStore] No drafts in store for ${sectionType}, caller should provide draft IDs`);
        // Return empty result - caller will handle this case
        return { successCount: 0, failureCount: 0, errors: [] };
      }
      
      const drafts = [...section.drafts];
      const versionIds = drafts.map(d => d.version.id);
      
      // Optimistic update - remove all drafts (only if in store)
      set((state) => {
        const section = state.sections[sectionType];
        if (section) {
          section.drafts = [];
        }
      });
      
      try {
        const response = await versionApi.bulkDeleteDrafts(versionIds);
        
        const result = {
          successCount: response.successCount,
          failureCount: response.errors.length,
          errors: response.errors.map(e => ({ versionId: e.versionId, error: e.error })),
        };
        
        if (response.errors.length > 0) {
          logger.warn(`[VersionStore] Rejected ${response.successCount} of ${drafts.length} drafts, ${response.errors.length} failed`, response.errors);
          
          // Restore failed drafts (only if in store)
          set((state) => {
            const section = state.sections[sectionType];
            if (section) {
              const failedDrafts = drafts.filter(d => 
                response.errors.some(e => e.versionId === d.version.id)
              );
              section.drafts = failedDrafts;
            }
          });
        } else {
          logger.debug(`[VersionStore] Rejected all ${drafts.length} drafts in ${sectionType}`);
        }
        
        if (onProgress) {
          onProgress(drafts.length, drafts.length);
        }
        
        return result;
      } catch (error) {
        logger.error(`[VersionStore] Error rejecting all drafts:`, error);
        
        // Rollback optimistic update (only if in store)
        set((state) => {
          const section = state.sections[sectionType];
          if (section) {
            section.drafts = drafts;
            section.error = error instanceof Error ? error.message : 'Failed to reject drafts';
          }
        });
        
        throw error;
      }
    },
    
    /**
     * Revert to a previous version
     */
    revertToVersion: async (canonicalId: string, versionId: string): Promise<ProfileItem> => {
      logger.debug(`[VersionStore] Reverting to version: ${versionId} for item: ${canonicalId}`);
      
      // Find the section and current active item
      let sectionType: string | null = null;
      let previousActiveItem: ProfileItem | null = null;
      
      const sections = get().sections;
      for (const [type, section] of Object.entries(sections)) {
        const activeItem = findItemByCanonicalId(section.active, canonicalId);
        if (activeItem) {
          sectionType = type;
          previousActiveItem = activeItem;
          break;
        }
      }
      
      if (!sectionType) {
        throw new Error(`Item with canonical ID ${canonicalId} not found`);
      }
      
      // Get the version to revert to from cache
      const versionCache = get().versionCache[canonicalId];
      const targetVersion = versionCache?.versions.find(v => v.id === versionId);
      
      if (!targetVersion) {
        throw new Error(`Version ${versionId} not found in cache`);
      }
      
      // Optimistic update
      const optimisticItem: ProfileItem = versionToProfileItem({
        ...targetVersion,
        id: generateOptimisticId(),
        version: (previousActiveItem?.version.version || 0) + 1,
        parent_id: versionId,
        status: 'ACTIVE',
        created_at: new Date().toISOString(),
        user_approved: true,
        user_edited: false,
      });
      
      set((state) => {
        const section = state.sections[sectionType!];
        const activeIndex = section.active.findIndex(
          item => item.version.canonical_id === canonicalId
        );
        
        if (activeIndex !== -1) {
          section.active[activeIndex] = optimisticItem;
        }
        
        // Track optimistic update
        state.optimisticUpdates.push({
          id: versionId,
          type: 'revert',
          sectionType: sectionType!,
          canonicalId,
          previousState: previousActiveItem,
          timestamp: Date.now(),
        });
      });
      
      try {
        const response: ProfileItem = await versionApi.revertToVersion(canonicalId, versionId);
        
        // Replace with real data
        set((state) => {
          const section = state.sections[sectionType!];
          const activeIndex = section.active.findIndex(
            item => item.version.canonical_id === canonicalId
          );
          
          if (activeIndex !== -1) {
            section.active[activeIndex] = response;
          }
          
          // Remove optimistic update
          state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== versionId);
        });
        
        // Refresh version history
        await get().loadVersionHistory(canonicalId);
        
        logger.debug(`[VersionStore] Reverted to version:`, response);
        return response;
      } catch (error) {
        logger.error(`[VersionStore] Error reverting to version:`, error);
        
        // Rollback optimistic update
        set((state) => {
          const section = state.sections[sectionType!];
          const activeIndex = section.active.findIndex(
            item => item.version.canonical_id === canonicalId
          );
          
          if (activeIndex !== -1 && previousActiveItem) {
            section.active[activeIndex] = previousActiveItem;
          }
          
          // Remove optimistic update
          state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== versionId);
          
          section.error = error instanceof Error ? error.message : 'Failed to revert to version';
        });
        
        throw error;
      }
    },
    
    /**
     * Resolve a conflict by choosing one version
     */
    resolveConflict: async (canonicalId: string, chosenVersionId: string): Promise<ProfileItem> => {
      logger.debug(`[VersionStore] Resolving conflict for ${canonicalId}, choosing version: ${chosenVersionId}`);
      
      // Find the section and conflict
      let sectionType: string | null = null;
      let conflictDrafts: ProfileItem[] = [];
      let previousActiveItem: ProfileItem | null = null;
      
      const sections = get().sections;
      for (const [type, section] of Object.entries(sections)) {
        const drafts = section.drafts.filter(item => item.version.canonical_id === canonicalId);
        if (drafts.length > 1) {
          sectionType = type;
          conflictDrafts = drafts;
          previousActiveItem = findItemByCanonicalId(section.active, canonicalId) || null;
          break;
        }
      }
      
      if (!sectionType || conflictDrafts.length === 0) {
        throw new Error(`Conflict for canonical ID ${canonicalId} not found`);
      }
      
      const chosenDraft = conflictDrafts.find(d => d.version.id === chosenVersionId);
      if (!chosenDraft) {
        throw new Error(`Chosen version ${chosenVersionId} not found in conflict drafts`);
      }
      
      // Optimistic update
      set((state) => {
        const section = state.sections[sectionType!];
        
        // Remove all conflict drafts
        section.drafts = section.drafts.filter(
          item => item.version.canonical_id !== canonicalId
        );
        
        // Update or add to active
        const activeIndex = section.active.findIndex(
          item => item.version.canonical_id === canonicalId
        );
        
        const optimisticActiveItem: ProfileItem = {
          ...chosenDraft!,
          version: {
            ...chosenDraft!.version,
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
          id: chosenVersionId,
          type: 'accept',
          sectionType: sectionType!,
          canonicalId,
          previousState: { drafts: conflictDrafts, active: previousActiveItem },
          timestamp: Date.now(),
        });
      });
      
      try {
        const response: ProfileItem = await versionApi.resolveConflict(canonicalId, chosenVersionId);
        
        // Replace with real data
        set((state) => {
          const section = state.sections[sectionType!];
          const activeIndex = section.active.findIndex(
            item => item.version.canonical_id === canonicalId
          );
          
          if (activeIndex !== -1) {
            section.active[activeIndex] = response;
          }
          
          // Remove optimistic update
          state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== chosenVersionId);
        });
        
        // Refresh conflicts
        await get().loadConflicts(sectionType);
        
        logger.debug(`[VersionStore] Resolved conflict:`, response);
        return response;
      } catch (error) {
        logger.error(`[VersionStore] Error resolving conflict:`, error);
        
        // Rollback optimistic update
        set((state) => {
          const section = state.sections[sectionType!];
          
          // Restore conflict drafts
          section.drafts.push(...conflictDrafts);
          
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
          
          // Remove optimistic update
          state.optimisticUpdates = state.optimisticUpdates.filter(u => u.id !== chosenVersionId);
          
          section.error = error instanceof Error ? error.message : 'Failed to resolve conflict';
        });
        
        throw error;
      }
    },
    
    // ===== UI State Actions =====
    
    /**
     * Set the currently editing item
     */
    setEditingItem: (itemId: string | null) => {
      set((state) => {
        state.editingItemId = itemId;
      });
    },
    
    /**
     * Set the currently comparing item
     */
    setComparingItem: (itemId: string | null) => {
      set((state) => {
        state.comparingItemId = itemId;
      });
    },
    
    // ===== Utility Actions =====
    
    /**
     * Clear error for a section
     */
    clearSectionError: (sectionType: string) => {
      set((state) => {
        if (state.sections[sectionType]) {
          state.sections[sectionType].error = null;
        }
      });
    },
    
    /**
     * Refresh a section (reload from server)
     */
    refreshSection: async (sectionType: string) => {
      logger.debug(`[VersionStore] Refreshing section: ${sectionType}`);
      // Trigger SWR revalidation to update all components using useSection hook
      await revalidateSection(sectionType, true);
      // Also update the Zustand store for any components still using it
      await get().loadSection(sectionType, true);
    },
    
    /**
     * Clear all cached data
     */
    clearCache: () => {
      set((state) => {
        state.sections = {};
        state.versionCache = {};
        state.conflicts = {};
        state.optimisticUpdates = [];
      });
      logger.debug(`[VersionStore] Cleared cache`);
    },
  }))
);

// ==================== SELECTORS ====================

/**
 * Selector to get section data
 */
export const selectSection = (sectionType: string) => (state: VersionStoreState) => {
  return state.sections[sectionType] || initSectionData();
};

/**
 * Selector to get active items for a section
 */
export const selectActiveItems = (sectionType: string) => (state: VersionStoreState) => {
  return state.sections[sectionType]?.active || [];
};

/**
 * Selector to get draft items for a section
 */
export const selectDraftItems = (sectionType: string) => (state: VersionStoreState) => {
  return state.sections[sectionType]?.drafts || [];
};

/**
 * Selector to get all items (active + drafts) for a section
 */
export const selectAllItems = (sectionType: string) => (state: VersionStoreState) => {
  const section = state.sections[sectionType];
  if (!section) return [];
  return [...section.active, ...section.drafts];
};

/**
 * Selector to get version history for an item
 */
export const selectVersionHistory = (canonicalId: string) => (state: VersionStoreState) => {
  return state.versionCache[canonicalId]?.versions || [];
};

/**
 * Selector to get conflicts for a section
 */
export const selectConflicts = (sectionType: string) => (state: VersionStoreState) => {
  return state.conflicts[sectionType] || [];
};

/**
 * Selector to check if section is loading
 */
export const selectSectionLoading = (sectionType: string) => (state: VersionStoreState) => {
  return state.sections[sectionType]?.loading || false;
};

/**
 * Selector to get section error
 */
export const selectSectionError = (sectionType: string) => (state: VersionStoreState) => {
  return state.sections[sectionType]?.error || null;
};

/**
 * Selector to check if there are any optimistic updates in progress
 */
export const selectHasOptimisticUpdates = (state: VersionStoreState) => {
  return state.optimisticUpdates.length > 0;
};

/**
 * Selector to get draft count for a section
 */
export const selectDraftCount = (sectionType: string) => (state: VersionStoreState) => {
  return state.sections[sectionType]?.drafts.length || 0;
};

/**
 * Selector to check if section has conflicts
 */
export const selectHasConflicts = (sectionType: string) => (state: VersionStoreState) => {
  return (state.conflicts[sectionType]?.length || 0) > 0;
};
