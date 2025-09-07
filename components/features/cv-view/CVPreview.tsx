"use client";

import React, { useMemo, useCallback, useState } from "react";
import { Box } from "@mui/material";
import { CvSwrWrapper } from "@/components/ui/SwrWrapper";
import { CvWithTemplate } from "./types/cv.types";
import { IStyleVariables } from "@/types/style.types";
import { getEffectiveStyles } from "@/utils/styleUtils";
import { useCVEditor } from "@/store/cvEditorStore";
import LivePreview from "@/components/features/editor/LivePreview";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useCvData } from "@/hooks/useCvData";
import { useApiClient } from "@/hooks/useApiClient";

export interface CVPreviewProps {
  cvData: CvWithTemplate | null;
  isLoading: boolean;
  error: Error | null;
  onFinalize?: () => Promise<void>;
  onDownload?: () => Promise<void>;
  onToggleFavorite?: () => Promise<void>;
  onDuplicate?: () => Promise<void>;
  onArchive?: () => Promise<void>;
  onDelete?: () => Promise<void>;
  isFinalizing?: boolean;
  isPerformingAction?: boolean;
  onRetry?: () => void;
}

const CVPreview: React.FC<CVPreviewProps> = React.memo(
  ({
    cvData,
    isLoading,
    error,
    onFinalize = async () => {},
    onDownload = async () => {},
    onToggleFavorite = async () => {},
    onDuplicate = async () => {},
    onArchive = async () => {},
    onDelete = async () => {},
    isFinalizing = false,
    isPerformingAction = false,
    onRetry,
  }) => {
    // State to track inline edits that haven't been saved yet
    const [pendingInlineEdits, setPendingInlineEdits] = useState<
      Record<string, unknown>
    >({});

    // Get style revision and section visibility from the editor store for reactivity tracking
    const {
      styleRevision,
      effectiveStyles: storeStyles,
      sectionVisibility,
    } = useCVEditor();
    const { showSnackbar } = useSnackbar();
    const { updateCvData, mutate } = useCvData(cvData?.id || null);
    const { saveCV } = useCVEditor();
    const { updateCvContent } = useApiClient();

    // Extract and merge template styles with CV style overrides
    const cvStyles = useMemo((): IStyleVariables => {
      // If we have store styles from an active editor, use those with revision tracking
      if (storeStyles && Object.keys(storeStyles).length > 0) {
        // Get base template styles
        let templateStyles: Partial<IStyleVariables> = {};
        if (cvData?.template?.style_variables) {
          try {
            // Try to parse as JSON if it's a string
            if (typeof cvData.template.style_variables === "string") {
              templateStyles = JSON.parse(cvData.template.style_variables);
            } else {
              // If it's already an object, use it
              templateStyles = cvData.template
                .style_variables as unknown as Partial<IStyleVariables>;
            }
          } catch {
            // If parsing fails, use empty object (will fall back to defaults)
            templateStyles = {};
          }
        }

        // Use the utility function for consistent style merging with store overrides
        return getEffectiveStyles(templateStyles, storeStyles);
      }

      // Fallback to CV data styles when no active editor
      // Get base template styles
      let templateStyles: Partial<IStyleVariables> = {};
      if (cvData?.template?.style_variables) {
        try {
          // Try to parse as JSON if it's a string
          if (typeof cvData.template.style_variables === "string") {
            templateStyles = JSON.parse(cvData.template.style_variables);
          } else {
            // If it's already an object, use it
            templateStyles = cvData.template
              .style_variables as unknown as Partial<IStyleVariables>;
          }
        } catch {
          // If parsing fails, use empty object (will fall back to defaults)
          templateStyles = {};
        }
      }

      // Get CV style overrides (may not exist in older CV types)
      const overrides = ((
        cvData as CvWithTemplate & {
          style_overrides?: Partial<IStyleVariables>;
        }
      )?.style_overrides || {}) as Partial<IStyleVariables>;

      // Use the utility function for consistent style merging
      return getEffectiveStyles(templateStyles, overrides);
    }, [cvData, storeStyles]);

    // Create a reactive content object that includes the latest section visibility and pending edits
    const content = useMemo(() => {
      if (!cvData) {
        return null;
      }

      // Apply pending inline edits to the current preview content
      const mergedPreviewContent: Record<string, unknown> = {
        ...(cvData.preview_content || {}),
      };

      // Apply each pending edit
      Object.values(pendingInlineEdits).forEach((edit: unknown) => {
        const editData = edit as {
          field: string;
          section?: string;
          value: unknown;
        };
        const { field, section, value } = editData;

        if (section) {
          // Section-based field update
          if (!mergedPreviewContent[section]) {
            mergedPreviewContent[section] = [];
          }

          // Handle array-based sections (experience, education, etc.)
          if (Array.isArray(mergedPreviewContent[section])) {
            // Extract index from field if present (e.g., "job_title_0")
            const fieldParts = field.split("_");
            const lastPart = fieldParts[fieldParts.length - 1];
            const index = !isNaN(Number(lastPart)) ? Number(lastPart) : 0;
            const actualField = !isNaN(Number(lastPart))
              ? fieldParts.slice(0, -1).join("_")
              : field;

            // Ensure array has enough elements
            const sectionArray = mergedPreviewContent[section] as Record<
              string,
              unknown
            >[];
            while (sectionArray.length <= index) {
              sectionArray.push({});
            }

            // Update the specific field in the array element
            sectionArray[index] = {
              ...sectionArray[index],
              [actualField]: value,
            };
          } else {
            // Handle object-based sections
            if (typeof mergedPreviewContent[section] === "object") {
              mergedPreviewContent[section] = {
                ...(mergedPreviewContent[section] as Record<string, unknown>),
                [field]: value,
              };
            }
          }
        } else {
          // Direct field update (e.g., summary, about_me)
          mergedPreviewContent[field] = value;
        }
      });

      return {
        ...cvData,
        section_visibility: sectionVisibility,
        preview_content: mergedPreviewContent,
      };
    }, [cvData, sectionVisibility, pendingInlineEdits]);

    // Handle content changes from inline editing (store temporarily, don't auto-save)
    const handleContentChange = useCallback(
      (changes: Record<string, unknown>) => {
        console.log("[handleContentChange] Raw payload received:", changes);

        // Extract field information from inline editing payload
        const { field, section, value } = changes;

        if (!field || typeof field !== "string" || value === undefined) {
          console.warn(
            "[handleContentChange] Invalid content change payload:",
            changes
          );
          return;
        }

        // Create a unique key for this specific field change
        const editKey = section ? `${section}.${field}` : field;

        setPendingInlineEdits((prevEdits) => {
          const newEdits = {
            ...prevEdits,
            [editKey]: {
              field,
              section,
              value,
            },
          };
          console.log(
            "[handleContentChange] Updated pendingInlineEdits state:",
            newEdits
          );
          return newEdits;
        });
      },
      []
    );

    return (
      <CvSwrWrapper
        isLoading={isLoading}
        error={error}
        cvData={cvData}
        onRetry={onRetry || (() => {})}
      >
        <Box
          sx={{
            height: "100%",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            backgroundColor: "background.alternate",
          }}
        >
          <Box sx={{ flex: 1 }}>
            <LivePreview
              content={content}
              styles={cvStyles}
              styleRevision={styleRevision}
              isTemplate={false}
              onContentChange={handleContentChange}
              isLoading={isLoading}
              error={error}
              showToolbar={true}
              enableInlineEdit={true}
              cvData={cvData ?? undefined}
              onFinalize={onFinalize}
              onDownload={onDownload}
              onToggleFavorite={onToggleFavorite}
              onDuplicate={onDuplicate}
              onArchive={onArchive}
              onDelete={onDelete}
              isFinalizing={isFinalizing}
              isPerformingAction={isPerformingAction}
              onSave={async () => {
                try {
                  // If there are pending inline edits, include them in the save
                  if (Object.keys(pendingInlineEdits).length > 0) {
                    console.log(
                      "[onSave] Saving with pending inline edits:",
                      pendingInlineEdits
                    );
                    console.log(
                      "[onSave] Original preview_content from cvData:",
                      cvData?.preview_content
                    );

                    // Build the updated preview content by applying inline edits properly
                    const updatedPreviewContent: Record<string, unknown> = {
                      ...(cvData?.preview_content || {}),
                    };
                    console.log(
                      "[onSave] Initialized updatedPreviewContent:",
                      updatedPreviewContent
                    );

                    // Apply each pending edit to the preview content
                    const editsArray = Object.values(pendingInlineEdits);
                    console.log(
                      "[onSave] Edits to apply (Object.values):",
                      editsArray
                    );

                    editsArray.forEach((edit: unknown, index: number) => {
                      const editData = edit as {
                        field: string;
                        section?: string;
                        value: unknown;
                      };
                      const { field, section, value } = editData;
                      console.log(
                        `[onSave] Applying edit ${index + 1}:`,
                        editData
                      );

                      if (section) {
                        console.log(
                          `[onSave] Updating section: ${section}, field: ${field}, value: ${value}`
                        );
                        // Section-based field update
                        if (!updatedPreviewContent[section]) {
                          console.log(
                            `[onSave] Section ${section} not found, initializing as array.`
                          );
                          updatedPreviewContent[section] = [];
                        }

                        // Handle array-based sections (experience, education, etc.)
                        if (Array.isArray(updatedPreviewContent[section])) {
                          // Extract index from field if present (e.g., "job_title_0")
                          const fieldParts = field.split("_");
                          const lastPart = fieldParts[fieldParts.length - 1];
                          const index = !isNaN(Number(lastPart))
                            ? Number(lastPart)
                            : 0;
                          const actualField = !isNaN(Number(lastPart))
                            ? fieldParts.slice(0, -1).join("_")
                            : field;
                          console.log(
                            `[onSave] Array section update. Parsed field: ${actualField}, index: ${index}`
                          );

                          // Ensure array has enough elements
                          const sectionArray = updatedPreviewContent[
                            section
                          ] as Record<string, unknown>[];
                          while (sectionArray.length <= index) {
                            console.log(
                              `[onSave] Padding section array to index ${index}.`
                            );
                            sectionArray.push({});
                          }

                          // Update the specific field in the array element
                          sectionArray[index] = {
                            ...sectionArray[index],
                            [actualField]: value,
                          };
                          console.log(
                            `[onSave] Updated section array element:`,
                            sectionArray[index]
                          );
                        } else {
                          // Handle object-based sections
                          if (
                            typeof updatedPreviewContent[section] === "object"
                          ) {
                            console.log(
                              `[onSave] Object section update for ${section}.`
                            );
                            updatedPreviewContent[section] = {
                              ...(updatedPreviewContent[section] as Record<
                                string,
                                unknown
                              >),
                              [field]: value,
                            };
                          }
                        }
                      } else {
                        // Direct field update (e.g., summary, about_me)
                        console.log(
                          `[onSave] Direct field update for: ${field} with value: ${value}`
                        );
                        updatedPreviewContent[field] = value;
                      }
                    });

                    console.log(
                      "[onSave] Final updatedPreviewContent to be sent to API:",
                      updatedPreviewContent
                    );

                    // Use the new updateCvContent endpoint to save inline edits
                    await updateCvContent(cvData!.id, updatedPreviewContent);

                    // Revalidate the SWR cache to fetch the latest data from the server.
                    // This ensures the local cache is consistent with the database.
                    await mutate();

                    // Clear the pending edits after successful save
                    setPendingInlineEdits({});

                    showSnackbar("CV saved successfully", "success");
                  } else {
                    // No inline edits, use the standard save flow
                    await saveCV(showSnackbar, (cv) =>
                      updateCvData(cv as unknown as CvWithTemplate)
                    );
                  }
                } catch (error) {
                  console.error(
                    "[onSave] Failed to save CV with inline edits:",
                    error
                  );
                  showSnackbar("Failed to save CV", "error");
                }
              }}
            />
          </Box>
        </Box>
      </CvSwrWrapper>
    );
  }
);

CVPreview.displayName = "CVPreview";

export default CVPreview;
