import type {
  InlineEditSlice,
  SliceCreator,
  DocumentId,
  DocumentData,
} from "../types";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";

import { produce } from "immer";
import { isObject } from "@/utils/type-guards";
import type {
  CvPreviewContentType,
  SectionMetadataRecord,
} from "@/types/cv-preview-content.types";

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

const UNSAFE_PATH_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/**
 * Parses a string elementId into a structured, typed path object.
 * This enhances type safety when interacting with document data.
 */
function parseAndTypePath(elementId: string): ParsedPath {
  if (!elementId) return { isValid: false };

  const pathParts = elementId.split(".");
  // The id can come from the preview frame; these keys would write through to
  // Object.prototype when the path is walked.
  if (pathParts.some((part) => UNSAFE_PATH_KEYS.has(part))) {
    return { isValid: false };
  }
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

const DATE_FIELD_KEYS = [
  "date",
  "start_date",
  "end_date",
  "publication_date",
  "issue_date",
  "expiration_date",
];

const pad = (value: number) => String(value).padStart(2, "0");
const validMonth = (month: number) => month >= 1 && month <= 12;
const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
const validDay = (year: number, month: number, day: number) =>
  day >= 1 && day <= (month === 2 ? (isLeapYear(year) ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31);

/**
 * A typed date as the CV stores it. ISO dates (`2021`, `2021-03`,
 * `2021-03-15`, or a full timestamp) are read by hand and keep their
 * precision: `new Date()` reads them as UTC, and the local getters would
 * move them a day back west of Greenwich. Anything else (`March 2021`,
 * `Mar 5, 2021`) is read by `Date` as local time, which the local getters
 * give back unchanged. Text that isn't a date ("Present") stays as typed.
 */
export const normalizeDate = (text: string): string => {
  const iso = text.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?(?:T.*)?$/);
  if (iso) {
    const [, yearText, monthText, dayText] = iso;
    const year = Number(yearText);
    if (!monthText) return yearText;
    const month = Number(monthText);
    if (!validMonth(month)) return text;
    if (!dayText) return `${yearText}-${monthText}`;
    return validDay(year, month, Number(dayText)) ? `${yearText}-${monthText}-${dayText}` : text;
  }
  const parsed = new Date(text);
  if (isNaN(parsed.getTime())) return text;
  return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`;
};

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
    const committed = newContent.trim();
    let finalUpdates: Partial<DocumentData<CvWithTemplate>> | null = null;

    // A more robust solution would be to pass the data type from the editable element in the iframe, for example, using a data-type="date" attribute.
    const lastPathSegment = elementId.split(".").pop()?.toLowerCase() || "";
    const processedContent = DATE_FIELD_KEYS.includes(lastPathSegment) ? normalizeDate(committed) : committed;

    // Don't update if content hasn't changed: neither the text as typed nor as stored.
    const originalText = docState.inlineEdit.originalContent?.trim();
    if (committed === originalText || processedContent === originalText) {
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
              // Only the document's own fields: `hasOwnProperty.call` would lead to a built-in.
              if (!Object.hasOwn(target, key)) {
                console.warn(`Path does not exist at key: ${key}`);
                return;
              }
              target = target[key] as Indexable | null;
            }

            if (target === undefined || target === null) {
              console.warn(`Parent path does not exist for key: ${finalKey}`);
              return;
            }

            if (
              finalKey !== undefined &&
              typeof target === "object" &&
              finalKey in target &&
              !Object.hasOwn(target, finalKey)
            ) {
              console.warn(`Cannot save edit: ${finalKey} is not a field of the document`);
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
