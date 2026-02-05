"use client";

import React, { useCallback, useState, useMemo, useEffect } from "react";
import { mutate } from "swr";
import CvStructureEditorPanel from "./index";
import { SectionData } from "./SectionList";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { useCvStructureStore } from "@/store/cvStructureStore";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { useApiClient } from "@/hooks/useApiClient";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useRouter } from "next/navigation";
import { parseSectionsFromDocument } from "./utils/parseSections";

/**
 * Structure data response from backend
 */
interface CvStructureData {
  profile_references: Record<string, unknown>;
  section_visibility: Record<string, boolean>;
  item_visibility: Record<string, boolean>;
  field_visibility: Record<string, Record<string, boolean>>;
  section_order: string[];
  content_overrides: Record<string, unknown>;
  resolved_content: Record<string, unknown>;
  warnings: string[];
}

/**
 * Wrapper component that connects CvStructureEditorPanel to the application state
 */
const CvStructureEditorPanelWrapper: React.FC = () => {
  const { activeDocument } = useActiveDocumentStore();
  const apiClient = useApiClient();
  const { showSnackbar } = useSnackbar();
  const router = useRouter();
  
  const {
    loadStructure,
    clearStructure,
    updateSectionVisibility: updateSectionVisibilityInStore,
    updateItemVisibility: updateItemVisibilityInStore,
    updateFieldVisibility: updateFieldVisibilityInStore,
  } = useCvStructureStore();
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [document, setDocument] = useState<CvWithTemplate | null>(null);
  const [structureData, setStructureData] = useState<CvStructureData | null>(null);

  // Load document and structure data when activeDocument changes
  useEffect(() => {
    const loadDocument = async () => {
      if (activeDocument && activeDocument.type === "cv") {
        try {
          // Fetch CV metadata
          const response = await apiClient.fetchCvWithTemplate(activeDocument.id);
          setDocument(response.data);
          
          // Fetch structure data (includes ALL content, even hidden items)
          try {
            const structureResponse = await apiClient.fetchCvStructureData(activeDocument.id);
            console.log("[CVStructure] Structure data loaded:", structureResponse.data);
            setStructureData(structureResponse.data);
            
            if (structureResponse.data.warnings?.length > 0) {
              console.warn("[CVStructure] Warnings:", structureResponse.data.warnings);
            }
          } catch (structureErr) {
            console.error("[CVStructure] Failed to load structure data:", structureErr);
            setStructureData(null);
          }
          
        } catch (err) {
          // Silently ignore auth loading errors - will retry when auth is ready
          if (err instanceof Error && err.message === "AuthLoading") {
            return;
          }
          console.error("Failed to load CV:", err);
          setDocument(null);
          setStructureData(null);
        }
      } else {
        setDocument(null);
        setStructureData(null);
      }
    };
    
    loadDocument();
  }, [activeDocument, apiClient]);

  // Load structure when document changes
  useEffect(() => {
    if (document && structureData) {
      loadStructure(document.id, {
        profileReferences: structureData.profile_references,
        itemVisibility: structureData.item_visibility,
        fieldVisibility: structureData.field_visibility,
        sectionVisibility: structureData.section_visibility,
        sectionOrder: structureData.section_order,
        contentOverrides: structureData.content_overrides as any,
      });
    } else {
      clearStructure();
    }
  }, [document, structureData, loadStructure, clearStructure]);

  // Parse CV structure into sections data
  const sections = useMemo((): SectionData[] => {
    if (!document || !structureData) {
      return [];
    }
    return parseSectionsFromDocument(document, structureData.resolved_content);
  }, [document, structureData]);

  const handleRefresh = useCallback(async () => {
    if (!document) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await apiClient.fetchCvWithTemplate(document.id);
      setDocument(response.data);
      
      // Also refresh structure data
      try {
        const structureResponse = await apiClient.fetchCvStructureData(document.id);
        console.log("[CVStructure] Structure data refreshed:", structureResponse.data);
        setStructureData(structureResponse.data);
      } catch (structureErr) {
        console.error("[CVStructure] Failed to refresh structure data:", structureErr);
        setStructureData(null);
      }
      
      // Revalidate CV preview cache (for resolved content with visibility filters)
      await mutate(`/api/v1/cvs/${document.id}/view`);
      await mutate(`/api/v1/cvs/${document.id}/resolved`);
      
      showSnackbar("Structure refreshed", "success");
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to refresh structure";
      setError(errorMessage);
      showSnackbar(errorMessage, "error");
    } finally {
      setIsLoading(false);
    }
  }, [document, apiClient, showSnackbar]);

  const handleRevertAll = useCallback(async () => {
    if (!document) return;
    
    // Confirm with user
    if (!window.confirm("Are you sure you want to revert all items to profile data? This will remove all content overrides.")) {
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      await apiClient.deleteAllCvOverrides(document.id);
      showSnackbar("All items reverted to profile data", "success");
      
      // Refresh the document
      await handleRefresh();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to revert items";
      setError(errorMessage);
      showSnackbar(errorMessage, "error");
    } finally {
      setIsLoading(false);
    }
  }, [document, showSnackbar, handleRefresh]);

  const handleSectionVisibilityToggle = useCallback(async (sectionType: string) => {
    if (!document) return;
    
    // Get current visibility
    const currentVisibility = document.section_visibility?.[sectionType] ?? true;
    const newVisibility = !currentVisibility;
    
    // Optimistic update
    updateSectionVisibilityInStore(sectionType, newVisibility);
    
    setIsLoading(true);
    setError(null);
    
    try {
      // Update via API
      await apiClient.updateCvStructure(document.id, {
        section_visibility: {
          [sectionType]: newVisibility,
        },
      });
      
      showSnackbar(`Section ${newVisibility ? "shown" : "hidden"}`, "success");
      
      // Refresh the document
      await handleRefresh();
    } catch (err) {
      // Revert optimistic update on error
      updateSectionVisibilityInStore(sectionType, currentVisibility);
      
      const errorMessage = err instanceof Error ? err.message : "Failed to toggle section visibility";
      setError(errorMessage);
      showSnackbar(errorMessage, "error");
    } finally {
      setIsLoading(false);
    }
  }, [document, showSnackbar, handleRefresh, updateSectionVisibilityInStore]);

  const handleItemVisibilityToggle = useCallback(async (canonicalId: string) => {
    if (!document) return;
    
    // Check if this is a nested skills item (pseudo canonical ID)
    // Format: "skills_canonical_id.categorized.0" or "skills_canonical_id.categorized.0.skill_list.2"
    const isNestedSkillsItem = canonicalId.includes('.categorized.');
    
    if (isNestedSkillsItem) {
      // Extract the real canonical ID and the nested path
      const parts = canonicalId.split('.');
      const realCanonicalId = parts[0];
      const nestedPath = parts.slice(1).join('.');
      
      // Get current visibility from field_visibility
      const currentVisibility = document.field_visibility?.[realCanonicalId]?.[nestedPath] ?? true;
      const newVisibility = !currentVisibility;
      
      // Optimistic update
      updateFieldVisibilityInStore(realCanonicalId, nestedPath, newVisibility);
      
      setIsLoading(true);
      setError(null);
      
      try {
        // Update via API using field_visibility for nested paths
        await apiClient.updateCvStructure(document.id, {
          field_visibility: {
            [realCanonicalId]: {
              [nestedPath]: newVisibility,
            },
          },
        });
        
        showSnackbar(`${newVisibility ? "Shown" : "Hidden"}`, "success");
        
        // Refresh the document
        await handleRefresh();
      } catch (err) {
        // Revert optimistic update on error
        updateFieldVisibilityInStore(realCanonicalId, nestedPath, currentVisibility);
        
        const errorMessage = err instanceof Error ? err.message : "Failed to toggle visibility";
        setError(errorMessage);
        showSnackbar(errorMessage, "error");
      } finally {
        setIsLoading(false);
      }
    } else {
      // Regular item visibility toggle
      const currentVisibility = document.item_visibility?.[canonicalId] ?? true;
      const newVisibility = !currentVisibility;
      
      // Optimistic update
      updateItemVisibilityInStore(canonicalId, newVisibility);
      
      setIsLoading(true);
      setError(null);
      
      try {
        // Update via API
        await apiClient.updateCvStructure(document.id, {
          item_visibility: {
            [canonicalId]: newVisibility,
          },
        });
        
        showSnackbar(`Item ${newVisibility ? "shown" : "hidden"}`, "success");
        
        // Refresh the document
        await handleRefresh();
      } catch (err) {
        // Revert optimistic update on error
        updateItemVisibilityInStore(canonicalId, currentVisibility);
        
        const errorMessage = err instanceof Error ? err.message : "Failed to toggle item visibility";
        setError(errorMessage);
        showSnackbar(errorMessage, "error");
      } finally {
        setIsLoading(false);
      }
    }
  }, [document, showSnackbar, handleRefresh, updateItemVisibilityInStore, updateFieldVisibilityInStore]);

  const handleFieldVisibilityToggle = useCallback(async (canonicalId: string, fieldName: string) => {
    if (!document) return;
    
    // Get current visibility
    const currentVisibility = document.field_visibility?.[canonicalId]?.[fieldName] ?? true;
    const newVisibility = !currentVisibility;
    
    // Optimistic update
    updateFieldVisibilityInStore(canonicalId, fieldName, newVisibility);
    
    setIsLoading(true);
    setError(null);
    
    try {
      // Update via API
      await apiClient.updateCvStructure(document.id, {
        field_visibility: {
          [canonicalId]: {
            [fieldName]: newVisibility,
          },
        },
      });
      
      showSnackbar(`Field ${newVisibility ? "shown" : "hidden"}`, "success");
      
      // Refresh the document
      await handleRefresh();
    } catch (err) {
      // Revert optimistic update on error
      updateFieldVisibilityInStore(canonicalId, fieldName, currentVisibility);
      
      const errorMessage = err instanceof Error ? err.message : "Failed to toggle field visibility";
      setError(errorMessage);
      showSnackbar(errorMessage, "error");
    } finally {
      setIsLoading(false);
    }
  }, [document, showSnackbar, handleRefresh, updateFieldVisibilityInStore]);

  const handleRevertItem = useCallback(async (canonicalId: string) => {
    if (!document) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      await apiClient.deleteCvItemOverride(document.id, canonicalId);
      showSnackbar("Item reverted to profile data", "success");
      
      // Refresh the document
      await handleRefresh();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to revert item";
      setError(errorMessage);
      showSnackbar(errorMessage, "error");
    } finally {
      setIsLoading(false);
    }
  }, [document, showSnackbar, handleRefresh]);

  const handleRevertSection = useCallback(async (sectionType: string) => {
    if (!document) return;
    
    // Confirm with user
    if (!window.confirm(`Are you sure you want to revert all items in the ${sectionType} section to profile data?`)) {
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      await apiClient.deleteCvSectionOverrides(document.id, sectionType);
      showSnackbar("Section reverted to profile data", "success");
      
      // Refresh the document
      await handleRefresh();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to revert section";
      setError(errorMessage);
      showSnackbar(errorMessage, "error");
    } finally {
      setIsLoading(false);
    }
  }, [document, showSnackbar, handleRefresh]);

  const handleNavigateToProfile = useCallback((canonicalId: string) => {
    // Navigate to profile editor with item pre-selected
    router.push(`/dashboard/profile?item=${canonicalId}`);
  }, [router]);

  return (
    <CvStructureEditorPanel
      document={document}
      sections={sections}
      isLoading={isLoading}
      error={error}
      onRefresh={handleRefresh}
      onRevertAll={handleRevertAll}
      onSectionVisibilityToggle={handleSectionVisibilityToggle}
      onItemVisibilityToggle={handleItemVisibilityToggle}
      onFieldVisibilityToggle={handleFieldVisibilityToggle}
      onRevertItem={handleRevertItem}
      onRevertSection={handleRevertSection}
      onNavigateToProfile={handleNavigateToProfile}
    />
  );
};

export default CvStructureEditorPanelWrapper;
