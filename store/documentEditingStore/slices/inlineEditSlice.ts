import type {
  InlineEditSlice,
  SliceCreator,
  DocumentId,
  DocumentData,
} from "../types";
import { CvWithTemplate } from "@/components/features/cv-view/types/cv.types";

import { produce } from "immer";
import {
  isArraySectionKey,
  isObjectSectionKey,
  isPrimitiveSectionKey,
  isObject,
} from "@/utils/type-guards";
import type { CvPreviewContentType } from "@/types/cv-content.types";
import { updateAtPath, parsePathString } from "@/utils/immutability";

/**
 * Parse element ID to determine the update path in the document
 * Element IDs can be in formats like:
 * - "summary" -> "preview_content.summary"
 * - "experience.0.job_title" -> "preview_content.experience.0.job_title"
 * - "section_metadata.experience.title" -> "section_metadata.experience.title"
 */
function parseElementIdToPath(elementId: string): string | null {
  if (!elementId) return null;

  // If it already starts with section_metadata, use as-is
  if (elementId.startsWith("section_metadata.")) {
    return elementId;
  }

  // For all other content, prefix with preview_content
  return `preview_content.${elementId}`;
}

/**
 * Extract the current content from a document based on element ID
 * This is used to get the original content when starting an edit
 */
function extractContentFromDocument(
  elementId: string,
  document: DocumentData<CvWithTemplate>
): string | null {
  const path = parseElementIdToPath(elementId);
  if (!path) return null;

  const pathParts = path.split(".");

  // Handle section_metadata extraction
  if (pathParts[0] === "section_metadata") {
    if (pathParts.length < 3) return null;

    const sectionName = pathParts[1];
    const fieldName = pathParts[2];

    const sectionMetadata = document.section_metadata?.[sectionName];
    if (!sectionMetadata || typeof sectionMetadata !== "object") return null;

    const value = (sectionMetadata as Record<string, unknown>)[fieldName];
    return typeof value === "string" ? value : null;
  }

  // Handle preview_content extraction
  if (pathParts[0] === "preview_content") {
    if (pathParts.length < 2) return null;

    const contentPath = pathParts.slice(1);
    // Build a clean path without empty keys
    const cleanPath = contentPath.filter((key) => key !== "");

    let current: unknown = document.preview_content;

    // Navigate through the clean path
    for (const key of cleanPath) {
      if (current === null || current === undefined) return null;

      const index = parseInt(key, 10);
      if (Array.isArray(current) && !isNaN(index)) {
        current = current[index];
      } else if (typeof current === "object" && current !== null) {
        current = (current as Record<string, unknown>)[key];
      } else {
        return null;
      }
    }

    return typeof current === "string" ? current : null;
  }

  return null;
}

/**
 * Create a deletion update object from a path
 * This function safely navigates the document structure and creates the appropriate deletion update
 */
function createDeletionFromPath(
  path: string,
  currentDoc: DocumentData<CvWithTemplate>
): Partial<DocumentData<CvWithTemplate>> | null {
  const pathParts = path.split(".");

  if (pathParts.length === 0) return null;

  // Handle section_metadata deletions (not typically supported for inline editing)
  if (pathParts[0] === "section_metadata") {
    console.warn("Deletion of section metadata is not supported");
    return null;
  }

  // Handle preview_content deletions
  if (pathParts[0] === "preview_content") {
    if (pathParts.length < 2) return null; // Need at least preview_content.field

    const contentPath = pathParts.slice(1); // Remove "preview_content" prefix

    // Clone the current preview_content to avoid mutating the original
    const updatedPreviewContent = produce(
      currentDoc.preview_content || {},
      (draft) => {
        // Handle different deletion scenarios
        if (contentPath.length === 1) {
          // Deleting a top-level section (e.g., "summary", "experience")
          const sectionKey = contentPath[0] as keyof CvPreviewContentType;

          // Use type guards to determine how to handle the deletion
          if (isArraySectionKey(sectionKey)) {
            // For array sections, clear the array but keep the property
            (draft as Record<string, unknown>)[sectionKey] = [];
          } else if (
            isObjectSectionKey(sectionKey) ||
            isPrimitiveSectionKey(sectionKey)
          ) {
            // For object or primitive sections, delete the property completely
            delete (draft as Record<string, unknown>)[sectionKey];
          } else {
            console.warn(`Unsupported section deletion: ${sectionKey}`);
            return;
          }
        } else {
          // Deleting a nested item (e.g., "experience.0", "skills.categorized.1")
          let current: unknown = draft;

          // Navigate to the parent of the item to delete
          for (let i = 0; i < contentPath.length - 1; i++) {
            const key = contentPath[i];

            if (current === null || current === undefined) {
              console.warn(`Cannot delete: path does not exist at ${key}`);
              return;
            }

            const index = parseInt(key, 10);
            if (Array.isArray(current) && !isNaN(index)) {
              if (index >= 0 && index < current.length) {
                current = current[index];
              } else {
                console.warn(
                  `Cannot delete: array index ${index} out of bounds`
                );
                return;
              }
            } else if (isObject(current)) {
              current = current[key];
            } else {
              console.warn(`Cannot delete: invalid path structure at ${key}`);
              return;
            }
          }

          // Delete the final item
          const finalKey = contentPath[contentPath.length - 1];
          const finalIndex = parseInt(finalKey, 10);

          if (Array.isArray(current) && !isNaN(finalIndex)) {
            // Remove array item at index
            if (finalIndex >= 0 && finalIndex < current.length) {
              current.splice(finalIndex, 1);
            } else {
              console.warn(
                `Cannot delete: array index ${finalIndex} out of bounds`
              );
              return;
            }
          } else if (isObject(current)) {
            // Remove object property
            if (finalKey in current) {
              delete current[finalKey];
            } else {
              console.warn(
                `Cannot delete: property ${finalKey} does not exist`
              );
              return;
            }
          } else {
            console.warn(
              `Cannot delete: cannot remove ${finalKey} from non-object/non-array`
            );
            return;
          }
        }
      }
    );

    return {
      preview_content: updatedPreviewContent,
    };
  }

  console.warn(`Unsupported deletion path: ${path}`);
  return null;
}

export const createInlineEditSlice: SliceCreator<InlineEditSlice> = (
  set,
  get
) => ({
  // Toolbar management
  showToolbar: (
    docId: DocumentId,
    elementId: string,
    position: { x: number; y: number }
  ) => {
    set((state) => {
      const docState = state.documents.get(docId);
      if (docState && docState.inlineEdit) {
        docState.inlineEdit.toolbarVisible = true;
        docState.inlineEdit.toolbarPosition = position;
        docState.inlineEdit.targetElementId = elementId;
      }
    });
  },

  hideToolbar: (docId: DocumentId) => {
    set((state) => {
      const docState = state.documents.get(docId);
      if (docState && docState.inlineEdit) {
        docState.inlineEdit.toolbarVisible = false;
        docState.inlineEdit.toolbarPosition = null;
        docState.inlineEdit.targetElementId = null;
        // Don't clear edit mode state when hiding toolbar
      }
    });
  },

  // Edit operations
  startEdit: (
    docId: DocumentId,
    elementId: string,
    originalContent?: string
  ) => {
    const { getDocumentState } = get();

    // Get current document state to extract original content if not provided
    const docState = getDocumentState(docId);
    if (!docState) {
      console.warn("Cannot start edit: document not found");
      return;
    }

    // Extract original content from document if not provided
    let contentToStore = originalContent;
    if (!contentToStore) {
      contentToStore =
        extractContentFromDocument(
          elementId,
          docState.current as DocumentData<CvWithTemplate>
        ) || "";
    }

    set((state) => {
      const currentDocState = state.documents.get(docId);
      if (currentDocState && currentDocState.inlineEdit) {
        currentDocState.inlineEdit.isEditingMode = true;
        currentDocState.inlineEdit.currentEditElement = elementId;
        currentDocState.inlineEdit.originalContent = contentToStore || "";
      }
    });
  },

  cancelEdit: (docId: DocumentId) => {
    set((state) => {
      const docState = state.documents.get(docId);
      if (docState && docState.inlineEdit) {
        docState.inlineEdit.isEditingMode = false;
        docState.inlineEdit.currentEditElement = null;
        docState.inlineEdit.originalContent = null;
      }
    });
  },

  saveEdit: (docId: DocumentId, elementId: string, newContent: unknown) => {
    const { updateDocument, getDocumentState } = get();

    // Get current document state to validate and process the update
    const docState = getDocumentState(docId);
    if (!docState || !docState.inlineEdit.isEditingMode) {
      console.warn("Cannot save edit: not in editing mode");
      return;
    }

    // Validate that we're editing the correct element
    if (docState.inlineEdit.currentEditElement !== elementId) {
      console.warn("Cannot save edit: element ID mismatch");
      return;
    }

    // Validate content - ensure it's a string for text content
    if (typeof newContent !== "string") {
      console.warn("Cannot save edit: invalid content type, expected string");
      return;
    }

    // Trim whitespace from content
    let processedContent = newContent.trim();
    let isDateRange = false;
    let finalUpdates: Partial<DocumentData<CvWithTemplate>> | null = null;

    const elementIdLower = elementId.toLowerCase();

    if (elementIdLower.includes("date_range")) {
      isDateRange = true;
      const parts = processedContent.split("–"); // Using en-dash

      if (parts.length === 2) {
        const startDateStr = parts[0].trim();
        const endDateStr = parts[1].trim();

        const parseAndFormatDate = (dateStr: string): string | null => {
          if (dateStr.toLowerCase() === "present") return "present";
          const parsedDate = new Date(dateStr);
          if (isNaN(parsedDate.getTime())) return null; // Return null if parsing fails
          const year = parsedDate.getFullYear();
          const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
          return `${year}-${month}-01`;
        };

        const formattedStartDate = parseAndFormatDate(startDateStr);
        const formattedEndDate = parseAndFormatDate(endDateStr);

        // If both dates are parsed successfully, create a merged update
        if (formattedStartDate && formattedEndDate && docState.current) {
          const basePath = elementId.substring(0, elementId.lastIndexOf("."));
          const startPath = parseElementIdToPath(`${basePath}.start_date`);
          const endPath = parseElementIdToPath(`${basePath}.end_date`);

          if (startPath && endPath) {
            // Create two separate updates using the utility
            const startUpdate = updateAtPath(
              {},
              parsePathString(startPath),
              formattedStartDate
            );
            const endUpdate = updateAtPath(
              {},
              parsePathString(endPath),
              formattedEndDate
            );

            // Deep merge the two update objects
            finalUpdates = produce(startUpdate, (draft) => {
              Object.assign(draft, endUpdate);
            });
          }
        }
      }
      // If parsing fails, finalUpdates remains null, and we fall back to saving the raw string.
    } else if (elementIdLower.includes("date")) {
      const parsedDate = new Date(processedContent);
      if (!isNaN(parsedDate.getTime())) {
        const year = parsedDate.getFullYear();
        const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
        const day = String(parsedDate.getDate()).padStart(2, "0");
        processedContent = `${year}-${month}-${day}`;
      }
    }

    // Don't update if content hasn't changed (applies to single fields or fallback)
    if (
      !isDateRange &&
      processedContent === docState.inlineEdit.originalContent?.trim()
    ) {
      set((state) => {
        const currentDocState = state.documents.get(docId);
        if (currentDocState && currentDocState.inlineEdit) {
          currentDocState.inlineEdit.isEditingMode = false;
          currentDocState.inlineEdit.currentEditElement = null;
          currentDocState.inlineEdit.originalContent = null;
        }
      });
      return;
    }

    // If finalUpdates has not been created yet (i.e., not a successful date range parse)
    if (!finalUpdates) {
      const updatePath = parseElementIdToPath(elementId);
      if (updatePath) {
        finalUpdates = updateAtPath(
          {},
          parsePathString(updatePath),
          processedContent
        );
      }
    }

    if (!finalUpdates) {
      console.warn(
        "Cannot save edit: unable to create update from path or date range"
      );
      // Clear edit mode even if update creation fails
      set((state) => {
        const currentDocState = state.documents.get(docId);
        if (currentDocState && currentDocState.inlineEdit) {
          currentDocState.inlineEdit.isEditingMode = false;
          currentDocState.inlineEdit.currentEditElement = null;
          currentDocState.inlineEdit.originalContent = null;
        }
      });
      return;
    }

    // Clear edit mode state
    set((state) => {
      const currentDocState = state.documents.get(docId);
      if (currentDocState && currentDocState.inlineEdit) {
        currentDocState.inlineEdit.isEditingMode = false;
        currentDocState.inlineEdit.currentEditElement = null;
        currentDocState.inlineEdit.originalContent = null;
      }
    });

    // Update the document - this will automatically add to history
    updateDocument(docId, finalUpdates);
  },

  deleteElement: (docId: DocumentId, elementId: string) => {
    const { updateDocument, getDocumentState } = get();

    // Get current document state to validate and process the deletion
    const docState = getDocumentState(docId);
    if (!docState) {
      console.warn("Cannot delete element: document not found");
      return;
    }

    // Parse element ID to determine deletion path
    const deletionPath = parseElementIdToPath(elementId);
    if (!deletionPath) {
      console.warn(
        "Cannot delete element: unable to parse element ID to deletion path"
      );
      return;
    }

    // Create deletion update based on the parsed path
    const updates = createDeletionFromPath(
      deletionPath,
      docState.current as DocumentData<CvWithTemplate>
    );

    if (!updates) {
      console.warn(
        "Cannot delete element: unable to create deletion from path"
      );
      return;
    }

    // Clear any active edit mode state since we're deleting the element
    set((state) => {
      const currentDocState = state.documents.get(docId);
      if (currentDocState && currentDocState.inlineEdit) {
        // If we're currently editing this element or a child of this element, cancel the edit
        const currentEditElement =
          currentDocState.inlineEdit.currentEditElement;
        const targetElement = currentDocState.inlineEdit.targetElementId;

        // Check if the current edit element or target element is the same as or a child of the element being deleted
        if (
          currentEditElement &&
          (currentEditElement === elementId ||
            currentEditElement.startsWith(elementId + "."))
        ) {
          currentDocState.inlineEdit.isEditingMode = false;
          currentDocState.inlineEdit.currentEditElement = null;
          currentDocState.inlineEdit.originalContent = null;
        }

        // Hide toolbar if it's targeting the element being deleted or a child of it
        if (
          targetElement &&
          (targetElement === elementId ||
            targetElement.startsWith(elementId + "."))
        ) {
          currentDocState.inlineEdit.toolbarVisible = false;
          currentDocState.inlineEdit.toolbarPosition = null;
          currentDocState.inlineEdit.targetElementId = null;
        }
      }
    });

    // Update the document - this will automatically add to history
    updateDocument(docId, updates);
  },

  // State selectors
  getInlineEditState: (docId: DocumentId) => {
    const { documents } = get();
    const docState = documents.get(docId);
    return docState?.inlineEdit || null;
  },
});
