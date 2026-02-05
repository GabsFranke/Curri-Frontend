import type {
  InlineEditSlice,
  SliceCreator,
  DocumentId,
  DocumentData,
} from "../types";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import { updateCvOverrides } from "@/lib/api/cv";

import { produce } from "immer";
import { isObject } from "@/utils/type-guards";
import type {
  CvPreviewContentType,
  SectionMetadataRecord,
} from "@/types/cv-preview-content.types";
import type { ProfileReferences } from "@/types/profile-reference.types";

// Define a reusable type for objects that can be indexed by string or number.
type Indexable = { [key: string | number]: Indexable | string | number | null };

// Define the structured path type for better type safety
type ParsedPath =
  | {
      root: "preview_content";
      section: keyof CvPreviewContentType;
      path: (string | number)[];
      isValid: true;
    }
  | {
      root: "section_metadata";
      section: keyof SectionMetadataRecord;
      path: (string | number)[];
      isValid: true;
    }
  | { isValid: false };

// A set of valid section keys for quick lookups
const VALID_CV_CONTENT_KEYS = new Set<keyof CvPreviewContentType>([
  "about_me",
  "summary",
  "experience",
  "education",
  "projects",
  "skills",
  "certifications",
  "awards",
  "publications",
  "volunteer_experience",
  "languages",
]);

const VALID_METADATA_KEYS = new Set<keyof SectionMetadataRecord>([
  "about_me",
  "summary",
  "experience",
  "education",
  "projects",
  "skills",
  "certifications",
  "awards",
  "publications",
  "volunteer_experience",
  "languages",
]);

/**
 * Parses a string elementId into a structured, typed path object.
 * This enhances type safety when interacting with document data.
 */
function parseAndTypePath(elementId: string): ParsedPath {
  if (!elementId) return { isValid: false };

  const pathParts = elementId.split(".");
  const [firstPart, secondPart, ...rest] = pathParts;

  const getTypedPath = (path: string[]) =>
    path.map((part) => {
      const num = parseInt(part, 10);
      return isNaN(num) ? part : num;
    });

  if (firstPart === "section_metadata") {
    const section = secondPart as keyof SectionMetadataRecord;
    if (VALID_METADATA_KEYS.has(section)) {
      return {
        root: "section_metadata",
        section,
        path: getTypedPath(rest),
        isValid: true,
      };
    }
  } else {
    const section = firstPart as keyof CvPreviewContentType;
    if (VALID_CV_CONTENT_KEYS.has(section)) {
      return {
        root: "preview_content",
        section,
        path: getTypedPath([secondPart, ...rest].filter(Boolean)),
        isValid: true,
      };
    }
  }

  return { isValid: false };
}

/**
 * Extract section type from elementId
 * Returns the section name (e.g., "experience", "education", "summary")
 */
function extractSectionType(elementId: string): string | null {
  const typedPath = parseAndTypePath(elementId);
  
  if (!typedPath.isValid) {
    // Fallback: return first segment
    const parts = elementId.split(".");
    return parts[0] || null;
  }

  return typedPath.section as string;
}

/**
 * Extract canonical_id from profile_references based on elementId
 * Returns null if the elementId doesn't correspond to a profile item
 */
function extractCanonicalId(
  elementId: string,
  profileReferences: ProfileReferences | Record<string, unknown> | null | undefined
): string | null {
  if (!profileReferences) return null;

  const typedPath = parseAndTypePath(elementId);
  if (!typedPath.isValid || typedPath.root !== "preview_content") return null;

  const { section, path } = typedPath;

  // For sections with single items (about_me, summary, skills)
  if (path.length === 0 || (path.length === 1 && typeof path[0] === "string")) {
    const sectionRef = profileReferences[section];
    if (sectionRef && typeof sectionRef === "object" && "canonical_id" in sectionRef) {
      return (sectionRef as { canonical_id: string }).canonical_id;
    }
    return null;
  }

  // For sections with arrays (experience, education, etc.)
  // Path format: [index, field, ...] e.g., [0, "description"]
  if (path.length >= 1 && typeof path[0] === "number") {
    const itemIndex = path[0];
    const sectionRef = profileReferences[section];
    
    if (Array.isArray(sectionRef) && itemIndex < sectionRef.length) {
      const item = sectionRef[itemIndex];
      if (item && typeof item === "object" && "canonical_id" in item) {
        return (item as { canonical_id: string }).canonical_id;
      }
    }
  }

  return null;
}

/**
 * Extract field name from elementId for creating overrides
 * Returns the field path after the item index
 * 
 * Examples:
 * - "experience.0.description" -> "description"
 * - "experience.0.highlights.0" -> "highlights.0"
 * - "summary" -> "summary"
 * - "about_me.full_name" -> "full_name"
 */
function extractFieldName(elementId: string): string {
  const typedPath = parseAndTypePath(elementId);
  
  if (!typedPath.isValid) {
    // Fallback: return last segment
    const parts = elementId.split(".");
    return parts[parts.length - 1];
  }

  const { section, path } = typedPath;

  // For single-item sections (about_me, summary, skills)
  if (path.length === 0) {
    // Editing the entire section (e.g., "summary")
    return section as string;
  }
  
  if (path.length === 1 && typeof path[0] === "string") {
    // Editing a field in a single-item section (e.g., "about_me.full_name")
    return path[0];
  }

  // For array sections (experience, education, etc.)
  // Path format: [index, field, ...] e.g., [0, "description"] or [0, "highlights", 0]
  if (path.length >= 2 && typeof path[0] === "number") {
    // Join everything after the index to create the field path
    const fieldPath = path.slice(1).join(".");
    return fieldPath;
  }

  // Fallback: return last segment
  const parts = elementId.split(".");
  return parts[parts.length - 1];
}

/**
 * Extract the current content from a document based on element ID
 * This is used to get the original content when starting an edit
 */
function extractContentFromDocument(
  elementId: string,
  document: DocumentData<CvWithTemplate>
): string | null {
  const typedPath = parseAndTypePath(elementId);

  if (!typedPath.isValid) return null;

  let current: Indexable | string | number | null;

  if (typedPath.root === "section_metadata") {
    if (!document.section_metadata) return null;
    current = document.section_metadata[
      typedPath.section
    ] as unknown as Indexable;
  } else {
    if (!document.preview_content) return null;
    current = document.preview_content[
      typedPath.section
    ] as unknown as Indexable;
  }

  for (const key of typedPath.path) {
    if (
      current === null ||
      current === undefined ||
      typeof current !== "object"
    )
      return null;
    current = (current as Indexable)[key];
  }

  return typeof current === "string" ? current : null;
}

/**
 * Create a deletion update object from a path
 * This function safely navigates the document structure and creates the appropriate deletion update
 */
function createDeletionFromPath(
  elementId: string,
  currentDoc: DocumentData<CvWithTemplate>
): Partial<DocumentData<CvWithTemplate>> | null {
  const typedPath = parseAndTypePath(elementId);

  if (!typedPath.isValid) {
    console.warn(`Unsupported deletion path: ${elementId}`);
    return null;
  }

  if (typedPath.root === "section_metadata") {
    console.warn(
      "Deletion of section metadata is not supported via inline editing."
    );
    return null;
  }

  return produce(currentDoc, (draft) => {
    const { root, section, path } = typedPath;
    let current = draft[root] as Indexable | null;

    if (!current) {
      console.warn(`Root object '${root}' not found.`);
      return;
    }

    // Handle top-level property deletion
    if (path.length === 0) {
      if (section in current) {
        delete current[section];
      }
      return;
    }

    current = current[section] as Indexable | null;
    const parentPath = path.slice(0, -1);
    const finalKey = path[path.length - 1];

    for (const key of parentPath) {
      if (
        current === undefined ||
        current === null ||
        typeof current !== "object"
      ) {
        console.warn(`Path does not exist at key: ${key}`);
        return;
      }
      current = current[key] as Indexable | null;
    }

    if (current === undefined || current === null) {
      console.warn(`Parent path does not exist for key: ${finalKey}`);
      return;
    }

    if (
      typeof finalKey === "number" &&
      Array.isArray(current) &&
      finalKey >= 0 &&
      finalKey < current.length
    ) {
      current.splice(finalKey, 1);
    } else if (
      typeof finalKey === "string" &&
      isObject(current) &&
      finalKey in current
    ) {
      delete current[finalKey];
    } else {
      console.warn(`Cannot delete key "${finalKey}" from target:`, current);
    }
  });
}

export const createInlineEditSlice: SliceCreator<InlineEditSlice> = (
  set,
  get
) => ({
  // Toolbar management
  showToolbar: (
    docId: DocumentId,
    elementId: string,
    position: { x: number; y: number },
    isDeletable?: boolean,
    deletableElementId?: string
  ) => {
    set((state) => {
      const docState = state.documents.get(docId);
      if (docState && docState.inlineEdit) {
        docState.inlineEdit.toolbarVisible = true;
        docState.inlineEdit.toolbarPosition = position;
        docState.inlineEdit.targetElementId = elementId;
        docState.inlineEdit.isDeletable = isDeletable;
        docState.inlineEdit.deletableElementId = deletableElementId;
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
        docState.inlineEdit.isDeletable = false;
        docState.inlineEdit.deletableElementId = null;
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

  saveEdit: async (docId: DocumentId, elementId: string, newContent: unknown) => {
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
    let finalUpdates: Partial<DocumentData<CvWithTemplate>> | null = null;

    // A more robust solution would be to pass the data type from the editable element in the iframe, for example, using a data-type="date" attribute.
    const DATE_FIELD_KEYS = [
      "date",
      "start_date",
      "end_date",
      "publication_date",
      "issue_date",
      "expiration_date",
    ];
    const lastPathSegment = elementId.split(".").pop()?.toLowerCase() || "";
    if (DATE_FIELD_KEYS.includes(lastPathSegment)) {
      const parsedDate = new Date(processedContent);
      if (!isNaN(parsedDate.getTime())) {
        const year = parsedDate.getFullYear();
        const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
        const day = String(parsedDate.getDate()).padStart(2, "0");
        processedContent = `${year}-${month}-${day}`;
      }
    }

    // Don't update if content hasn't changed
    if (processedContent === docState.inlineEdit.originalContent?.trim()) {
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

    // Check if this CV uses the profile reference system
    const currentCv = docState.current as DocumentData<CvWithTemplate>;
    const profileReferences = currentCv.profile_references as ProfileReferences | undefined;

    if (profileReferences) {
      // NEW PATH: Use override system for CVs with profile references
      const canonicalId = extractCanonicalId(elementId, profileReferences);
      const sectionType = extractSectionType(elementId);

      if (canonicalId && sectionType) {
        try {
          // Extract field name from elementId
          const fieldName = extractFieldName(elementId);

          // Create partial override with just the edited field
          const overrideData: Record<string, unknown> = {
            [fieldName]: processedContent,
          };

          // Call new API to create/update override with section_type for validation
          await updateCvOverrides(docId, {
            canonical_id: canonicalId,
            section_type: sectionType,
            override_data: overrideData,
            created_by: "user",
          });

          // Apply optimistic update to local store
          // This updates the preview_content in the store for immediate UI feedback
          const typedPath = parseAndTypePath(elementId);
          if (typedPath.isValid) {
            finalUpdates = produce(
              docState.current,
              (draft: DocumentData<CvWithTemplate>) => {
                const { root, section, path } = typedPath;
                let target = draft[root] as Indexable | null;

                if (!target) {
                  console.warn(`Root object '${root}' not found.`);
                  return;
                }

                // Handle top-level properties like 'summary' where the path is empty.
                if (path.length === 0) {
                  (target as { [key: string]: unknown })[section as string] =
                    processedContent;
                } else {
                  // For nested properties, navigate to the parent object first.
                  target = (target as Indexable)[section] as Indexable | null;
                  const parentPath = path.slice(0, -1);
                  const finalKey = path[path.length - 1];

                  for (const key of parentPath) {
                    if (
                      target === undefined ||
                      target === null ||
                      typeof target !== "object"
                    ) {
                      console.warn(`Path does not exist at key: ${key}`);
                      return;
                    }
                    target = target[key] as Indexable | null;
                  }

                  if (target === undefined || target === null) {
                    console.warn(`Parent path does not exist for key: ${finalKey}`);
                    return;
                  }

                  if (finalKey !== undefined) {
                    // Use an assertion to unknown first to handle the dynamic key
                    (target as { [key: string]: unknown })[finalKey as string] =
                      processedContent;
                  }
                }
              }
            ) as Partial<DocumentData<CvWithTemplate>>;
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

          // Apply optimistic update to store
          if (finalUpdates) {
            updateDocument(docId, finalUpdates);
          }

          // Trigger resolved content refresh
          // This will be handled by CVPreview watching for contentRevision changes
          // The contentRevision is bumped by updateDocument when preview_content changes

          console.log(
            `Successfully saved override for ${canonicalId}.${fieldName}`
          );
          return;
        } catch (error) {
          console.error("Failed to save override:", error);
          // Clear edit mode even on error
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
      }
    }

    // FALLBACK: Legacy path for CVs without profile_references or non-profile content
    // This handles section_metadata and old CVs that haven't been migrated yet
    const typedPath = parseAndTypePath(elementId);
    if (typedPath.isValid) {
      finalUpdates = produce(
        docState.current,
        (draft: DocumentData<CvWithTemplate>) => {
          const { root, section, path } = typedPath;
          let target = draft[root] as Indexable | null;

          if (!target) {
            console.warn(`Root object '${root}' not found.`);
            return;
          }

          // Handle top-level properties like 'summary' where the path is empty.
          if (path.length === 0) {
            (target as { [key: string]: unknown })[section as string] =
              processedContent;
          } else {
            // For nested properties, navigate to the parent object first.
            target = (target as Indexable)[section] as Indexable | null;
            const parentPath = path.slice(0, -1);
            const finalKey = path[path.length - 1];

            for (const key of parentPath) {
              if (
                target === undefined ||
                target === null ||
                typeof target !== "object"
              ) {
                console.warn(`Path does not exist at key: ${key}`);
                return;
              }
              target = target[key] as Indexable | null;
            }

            if (target === undefined || target === null) {
              console.warn(`Parent path does not exist for key: ${finalKey}`);
              return;
            }

            if (finalKey !== undefined) {
              // Use an assertion to unknown first to handle the dynamic key
              (target as { [key: string]: unknown })[finalKey as string] =
                processedContent;
            }
          }
        }
      ) as Partial<DocumentData<CvWithTemplate>>;
    } else {
      console.warn(`Could not parse path for elementId: ${elementId}`);
    }

    if (!finalUpdates) {
      console.warn("Cannot save edit: unable to create update from path");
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
    // For legacy CVs, this still uses the old updateCvContent approach via persistence layer
    updateDocument(docId, finalUpdates);
  },

  deleteElement: (docId: DocumentId, elementId: string) => {
    const { getDocumentState } = get();

    // Get current document state to validate and process the deletion
    const docState = getDocumentState(docId);
    if (!docState) {
      console.warn("Cannot delete element: document not found");
      return;
    }

    // Check if this CV uses the profile reference system
    const currentCv = docState.current as DocumentData<CvWithTemplate>;
    const profileReferences = currentCv.profile_references as Record<string, unknown> | undefined;

    // If profile_references exists, use visibility toggle instead of deletion
    if (profileReferences) {
      const canonicalId = extractCanonicalId(elementId, profileReferences);
      
      if (canonicalId) {
        // TODO: Call updateCvStructure API to set item_visibility to false
        // This preserves the data in the profile while hiding it from the CV
        console.log(`Would toggle visibility for canonical_id: ${canonicalId}`);
        
        // For now, log a warning that this needs to be implemented
        console.warn(
          "Delete via visibility toggle not yet implemented. " +
          "This will be implemented once the profile reference system is fully deployed."
        );
        
        // Clear any active edit mode state
        set((state) => {
          const currentDocState = state.documents.get(docId);
          if (currentDocState && currentDocState.inlineEdit) {
            const currentEditElement = currentDocState.inlineEdit.currentEditElement;
            const targetElement = currentDocState.inlineEdit.targetElementId;

            if (
              currentEditElement &&
              (currentEditElement === elementId ||
                currentEditElement.startsWith(elementId + "."))
            ) {
              currentDocState.inlineEdit.isEditingMode = false;
              currentDocState.inlineEdit.currentEditElement = null;
              currentDocState.inlineEdit.originalContent = null;
            }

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
        
        return;
      }
    }

    // Fallback to old deletion behavior for CVs without profile_references
    // or for elements that don't have a canonical_id
    const { updateDocument } = get();
    
    // Create deletion update based on the parsed path
    const updates = createDeletionFromPath(
      elementId,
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
