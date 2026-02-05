"use client";

import React from "react";
import {
  Box,
  Typography,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Alert,
  CircularProgress,
  IconButton,
  Tooltip,
  Button,
} from "@mui/material";
import {
  ExpandMore as ExpandMoreIcon,
  AccountTree as AccountTreeIcon,
  Refresh as RefreshIcon,
  RestoreFromTrash as RestoreIcon,
} from "@mui/icons-material";

// Types
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import SectionList, { SectionData } from "./SectionList";

// ==================== PROP TYPES ====================

export interface CvStructureEditorPanelProps {
  // Data
  document: CvWithTemplate | null;
  sections: SectionData[];
  
  // State
  isLoading: boolean;
  error?: string | null;

  // Actions
  onRefresh: () => void;
  onRevertAll: () => void;
  onSectionVisibilityToggle: (sectionType: string) => void;
  onItemVisibilityToggle: (canonicalId: string) => void;
  onFieldVisibilityToggle: (canonicalId: string, fieldName: string) => void;
  onRevertItem: (canonicalId: string) => void;
  onRevertSection: (sectionType: string) => void;
  onNavigateToProfile: (canonicalId: string) => void;

  // Optional props
  className?: string;
}

// ==================== MAIN COMPONENT ====================

const CvStructureEditorPanel: React.FC<CvStructureEditorPanelProps> = React.memo(
  ({
    document,
    sections,
    isLoading,
    error,
    onRefresh,
    onRevertAll,
    onSectionVisibilityToggle,
    onItemVisibilityToggle,
    onFieldVisibilityToggle,
    onRevertItem,
    onRevertSection,
    onNavigateToProfile,
    className,
  }) => {
    // ==================== RENDER ====================

    if (!document) {
      return (
        <Box
          className={className}
          sx={{
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Alert severity="info">No CV selected.</Alert>
        </Box>
      );
    }

    return (
      <Box
        className={className}
        sx={{ height: "100%", display: "flex", flexDirection: "column" }}
      >
        {/* Header */}
        <Box
          sx={{
            p: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Typography variant="h6" sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <AccountTreeIcon />
            CV Structure
          </Typography>

          <Box sx={{ display: "flex", gap: 0.5, alignItems: "center" }}>
            {/* Refresh button */}
            <Tooltip title="Refresh structure">
              <IconButton
                onClick={onRefresh}
                disabled={isLoading}
                size="small"
                aria-label="Refresh"
              >
                <RefreshIcon />
              </IconButton>
            </Tooltip>

            {/* Revert All button */}
            <Tooltip title="Revert all items to profile data">
              <span>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<RestoreIcon />}
                  onClick={onRevertAll}
                  disabled={isLoading}
                  color="warning"
                  aria-label="Revert All"
                >
                  Revert All
                </Button>
              </span>
            </Tooltip>
          </Box>
        </Box>

        {/* Status Alerts */}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {/* Loading State */}
        {isLoading && (
          <Box sx={{ display: "flex", justifyContent: "center", p: 2 }}>
            <CircularProgress size={24} />
          </Box>
        )}

        {/* Scrollable content */}
        <Box sx={{ flex: 1, overflowY: "auto" }}>
          <Accordion defaultExpanded>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography variant="subtitle1">
                Sections & Items
              </Typography>
            </AccordionSummary>
            <AccordionDetails>
              <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
                Control which sections and items appear in your CV. Drag to reorder, toggle visibility, and manage content overrides.
              </Typography>
              
              <SectionList
                sections={sections}
                onSectionVisibilityToggle={onSectionVisibilityToggle}
                onItemVisibilityToggle={onItemVisibilityToggle}
                onFieldVisibilityToggle={onFieldVisibilityToggle}
                onRevertItem={onRevertItem}
                onRevertSection={onRevertSection}
                onNavigateToProfile={onNavigateToProfile}
                disabled={isLoading}
              />
            </AccordionDetails>
          </Accordion>
        </Box>
      </Box>
    );
  }
);

CvStructureEditorPanel.displayName = "CvStructureEditorPanel";

export default CvStructureEditorPanel;
