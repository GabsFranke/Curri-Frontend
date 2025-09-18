import { isEqual } from "lodash";
import {
  DocumentData,
  DocumentType,
  CvSavePayloads,
  UpdateTemplatePayload,
  UpdateCvMetadataPayload,
  UpdateCvCustomizationPayload,
  UpdateCvContentPayload,
} from "@/store/documentEditingStore/types";

// Define the fields for each type of CV update, matching the new specific payload types
const CV_METADATA_FIELDS: (keyof UpdateCvMetadataPayload)[] = [
  "cv_name",
  "is_favorite",
];
const CV_CUSTOMIZATION_FIELDS: (keyof UpdateCvCustomizationPayload)[] = [
  "template_id",
  "style_overrides",
  "section_visibility",
];
const CV_CONTENT_FIELDS: (keyof UpdateCvContentPayload)[] = ["preview_content"];

// Define the fields for Template updates, matching the new specific payload type
const TEMPLATE_FIELDS: (keyof UpdateTemplatePayload)[] = [
  "name",
  "description",
  "styleIds",
  "style_variables",
  "base_css",
  "html_template",
  "preview_image_url",
  "is_public",
];

/**
 * Creates a minimal save payload by comparing the current and original documents.
 * This function now handles both CVs and Templates with type safety.
 *
 * @param current - The current state of the document.
 * @param original - The original state of the document to compare against.
 * @param type - The type of the document ('cv' or 'template').
 * @returns A payload object containing only the changed data, structured correctly for the API.
 */
export function createSavePayload(
  current: DocumentData,
  original: DocumentData,
  type: DocumentType
): CvSavePayloads | UpdateTemplatePayload {
  if (type === "cv") {
    const payloads: CvSavePayloads = {
      metadata: {},
      customization: {},
      content: {},
    };

    // Check for metadata changes
    for (const key of CV_METADATA_FIELDS) {
      if (
        !isEqual(
          current[key as keyof typeof current],
          original[key as keyof typeof original]
        ) &&
        current[key as keyof typeof current] !== undefined
      ) {
        (payloads.metadata as Record<string, unknown>)[key] =
          current[key as keyof typeof current];
      }
    }

    // Check for customization changes
    for (const key of CV_CUSTOMIZATION_FIELDS) {
      if (
        !isEqual(
          current[key as keyof typeof current],
          original[key as keyof typeof original]
        ) &&
        current[key as keyof typeof current] !== undefined
      ) {
        (payloads.customization as Record<string, unknown>)[key] =
          current[key as keyof typeof current];
      }
    }

    // Check for content changes
    for (const key of CV_CONTENT_FIELDS) {
      if (
        !isEqual(
          current[key as keyof typeof current],
          original[key as keyof typeof original]
        ) &&
        current[key as keyof typeof current] !== undefined
      ) {
        // The content payload is the preview_content object itself
        payloads.content = {
          [key]: current[key as keyof typeof current] as unknown as Record<
            string,
            unknown
          >,
        } as UpdateCvContentPayload;
      }
    }

    // Final payloads created
    return payloads;
  } else {
    // Handle Template updates
    const payload: UpdateTemplatePayload = {};

    for (const key of TEMPLATE_FIELDS) {
      if (
        !isEqual(
          current[key as keyof typeof current],
          original[key as keyof typeof original]
        ) &&
        current[key as keyof typeof current] !== undefined
      ) {
        (payload as Record<string, unknown>)[key] =
          current[key as keyof typeof current];
      }
    }

    return payload;
  }
}
