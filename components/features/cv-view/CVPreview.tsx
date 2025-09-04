"use client";

import React, { useMemo } from "react";
import { Box } from "@mui/material";
import { CvSwrWrapper } from "@/components/ui/SwrWrapper";
import { CvWithTemplate } from "./types/cv.types";
import { IStyleVariables, DEFAULT_STYLE_VARIABLES } from "@/types/style.types";
import LivePreview from "@/components/features/editor/LivePreview";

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

const CVPreview: React.FC<CVPreviewProps> = ({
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
  // Extract styles from CV template or use defaults
  const cvStyles = useMemo((): IStyleVariables => {
    if (cvData?.template?.style_variables) {
      try {
        // Try to parse as JSON if it's a string
        if (typeof cvData.template.style_variables === "string") {
          return JSON.parse(cvData.template.style_variables);
        }
        // If it's already an object, return it
        return cvData.template.style_variables as unknown as IStyleVariables;
      } catch {
        // If parsing fails, use defaults
        return DEFAULT_STYLE_VARIABLES;
      }
    }
    return DEFAULT_STYLE_VARIABLES;
  }, [cvData]);

  // Handle content changes (for potential inline editing in the future)
  const handleContentChange = (changes: Record<string, unknown>) => {
    // For now, we don't handle content changes in CV preview
    // This could be extended in the future for inline CV editing
    console.log("CV content change:", changes);
  };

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
            content={cvData}
            styles={cvStyles}
            isTemplate={false}
            onContentChange={handleContentChange}
            isLoading={isLoading}
            error={error}
            showToolbar={true}
            cvData={cvData ?? undefined}
            onFinalize={onFinalize}
            onDownload={onDownload}
            onToggleFavorite={onToggleFavorite}
            onDuplicate={onDuplicate}
            onArchive={onArchive}
            onDelete={onDelete}
            isFinalizing={isFinalizing}
            isPerformingAction={isPerformingAction}
          />
        </Box>
      </Box>
    </CvSwrWrapper>
  );
};

export default CVPreview;
