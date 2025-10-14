"use client";

import React, { useState, useCallback, useMemo } from "react";
import {
  Box,
  Typography,
  TextField,
  InputAdornment,
  Button,
  CircularProgress,
  Alert,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import { Search as SearchIcon, Add as AddIcon } from "@mui/icons-material";
import { useTemplateViewStore } from "@/store/templateViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { useTemplates, useTemplateStyles } from "@/hooks/useTemplates";
import { useTemplateActions } from "@/hooks/useTemplateActions";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useEditingData } from "@/hooks/useEditingData";
import { CvWithTemplate } from "@/components/dashboard/cv-view/types/cv.types";
import TemplateThumbnail from "@/components/dashboard/templates/TemplateThumbnail";
import StyleSelectWrapper from "@/components/common/StyleSelectWrapper";
import { Template } from "@/types/style.types";

// Memoized component for rendering the templates grid
const TemplatesGrid = React.memo(
  ({
    templates,
    appliedTemplateId,
    isDeletingTemplate,
    isApplyingTemplate,
    isCvActive,
    editTemplate,
    previewTemplate,
    duplicateTemplate,
    handleDeleteClick,
    handleApplyClick,
  }: {
    templates: Template[];
    appliedTemplateId: string | null;
    isDeletingTemplate: boolean;
    isApplyingTemplate: boolean;
    isCvActive: boolean;
    editTemplate: (template: Template) => void;
    previewTemplate: (template: Template) => void;
    duplicateTemplate: (templateId: string) => void;
    handleDeleteClick: (template: Template) => void;
    handleApplyClick: (template: Template) => void;
  }) => {
    if (templates.length === 0) {
      return (
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            height: "100%",
            gap: 1,
          }}
        >
          <Typography variant="h6" color="text.secondary">
            No Templates Found
          </Typography>
          <Typography variant="body2" color="text.secondary">
            No templates available
          </Typography>
        </Box>
      );
    }

    return (
      <Box
        sx={{
          display: "grid",
          width: "100%",
          gap: { xs: 1, sm: 1.5, md: 2 },
          gridTemplateColumns: "repeat(2, 1fr)",
        }}
      >
        {templates.map((template) => (
          <TemplateThumbnail
            key={template.id}
            template={template}
            selected={appliedTemplateId === template.id}
            size="small"
            onEdit={
              isDeletingTemplate || isApplyingTemplate
                ? undefined
                : editTemplate
            }
            onPreview={
              isDeletingTemplate || isApplyingTemplate
                ? undefined
                : (template: Template) => previewTemplate(template)
            }
            onDuplicate={
              isDeletingTemplate || isApplyingTemplate
                ? undefined
                : (template: Template) => duplicateTemplate(template.id)
            }
            onDelete={
              isDeletingTemplate || isApplyingTemplate
                ? undefined
                : handleDeleteClick
            }
            onApply={
              isDeletingTemplate || isApplyingTemplate
                ? undefined
                : handleApplyClick
            }
            isActionEnabled={
              isCvActive && !(isDeletingTemplate || isApplyingTemplate)
            }
          />
        ))}
      </Box>
    );
  },
  (prevProps, nextProps) => {
    // Custom comparison function to prevent unnecessary re-renders
    return (
      prevProps.appliedTemplateId === nextProps.appliedTemplateId &&
      prevProps.isDeletingTemplate === nextProps.isDeletingTemplate &&
      prevProps.isApplyingTemplate === nextProps.isApplyingTemplate &&
      prevProps.isCvActive === nextProps.isCvActive &&
      prevProps.templates === nextProps.templates &&
      prevProps.editTemplate === nextProps.editTemplate &&
      prevProps.previewTemplate === nextProps.previewTemplate &&
      prevProps.duplicateTemplate === nextProps.duplicateTemplate &&
      prevProps.handleDeleteClick === nextProps.handleDeleteClick &&
      prevProps.handleApplyClick === nextProps.handleApplyClick
    );
  }
);

TemplatesGrid.displayName = "TemplatesGrid";
const FilteredTemplatesGrid = React.memo(
  ({
    selectedStyles,
    searchQuery,
    appliedTemplateId,
    isDeletingTemplate,
    isApplyingTemplate,
    isCvActive,
    editTemplate,
    previewTemplate,
    duplicateTemplate,
    handleDeleteClick,
    handleApplyClick,
  }: {
    selectedStyles: string[];
    searchQuery: string;
    appliedTemplateId: string | null;
    isDeletingTemplate: boolean;
    isApplyingTemplate: boolean;
    isCvActive: boolean;
    editTemplate: (template: Template) => void;
    previewTemplate: (template: Template) => void;
    duplicateTemplate: (templateId: string) => void;
    handleDeleteClick: (template: Template) => void;
    handleApplyClick: (template: Template) => void;
  }) => {
    const {
      templates,
      isLoading: templatesLoading,
      error,
      mutate,
    } = useTemplates({
      styleIds: selectedStyles,
      search: searchQuery,
    });

    const memoizedTemplates = useMemo(() => templates, [templates]);

    if (templatesLoading) {
      return (
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            height: "100%",
          }}
        >
          <CircularProgress />
        </Box>
      );
    }

    if (error) {
      return (
        <Box sx={{ p: 2 }}>
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => mutate()}>
                Retry
              </Button>
            }
          >
            Failed to load templates: {error.message}
          </Alert>
        </Box>
      );
    }

    return (
      <Box
        sx={{
          overflowY: "auto",
          overflowX: "hidden",
          width: "100%",
          px: 1,
        }}
      >
        {memoizedTemplates.length === 0 ? (
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              height: "100%",
              gap: 1,
            }}
          >
            <Typography variant="h6" color="text.secondary">
              No Templates Found
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {searchQuery
                ? "Try adjusting your search or filters"
                : "No templates available"}
            </Typography>
          </Box>
        ) : (
          <TemplatesGrid
            templates={memoizedTemplates}
            appliedTemplateId={appliedTemplateId}
            isDeletingTemplate={isDeletingTemplate}
            isApplyingTemplate={isApplyingTemplate}
            isCvActive={isCvActive}
            editTemplate={editTemplate}
            previewTemplate={previewTemplate}
            duplicateTemplate={duplicateTemplate}
            handleDeleteClick={handleDeleteClick}
            handleApplyClick={handleApplyClick}
          />
        )}
      </Box>
    );
  }
);

FilteredTemplatesGrid.displayName = "FilteredTemplatesGrid";

const CVTemplatesPanel = React.memo(
  () => {
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
    // Dialog state management
    const [activeDialog, setActiveDialog] = useState<{
      type: "apply" | "delete" | null;
      template: Template | null;
    }>({ type: null, template: null });
    const [isApplyingTemplate, setIsApplyingTemplate] = useState(false);

    // Get CV view state and CV editor state
    const { activeDocument } = useActiveDocumentStore();
    const isCvActive = activeDocument?.type === "cv";
    const { document: cv, updateDocument } = useEditingData({
      documentId: isCvActive ? activeDocument?.id ?? null : null,
      documentType: "cv",
    });
    const appliedTemplateId =
      (cv as unknown as CvWithTemplate)?.template_id ?? null;
    const { showSnackbar } = useSnackbar();
    const { isDeletingTemplate } = useTemplateViewStore();

    // Fetch template styles for the filter dropdown
    const { styles, isLoading: stylesLoading } = useTemplateStyles();

    // Template actions
    const { duplicateTemplate, deleteTemplate, editTemplate, previewTemplate } =
      useTemplateActions();

    // Memoized handler for resetting filters
    const handleResetFilters = useCallback(() => {
      setSelectedStyles([]);
      setSearchQuery("");
    }, []);

    // Memoize the search and filter controls section
    const SearchAndFilterControls = useMemo(
      () => (
        <Box
          sx={{
            gap: 1,
            display: "flex",
            flexDirection: "column",
            p: 1,
          }}
        >
          <TextField
            fullWidth
            variant="outlined"
            size="small"
            placeholder="Search templates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon />
                </InputAdornment>
              ),
            }}
          />

          <Box
            sx={{
              display: "flex",
              gap: { xs: 0.5, sm: 1 },
              alignItems: "center",
            }}
          >
            <StyleSelectWrapper
              styles={styles}
              selectedStyles={selectedStyles}
              onChange={setSelectedStyles}
              onReset={handleResetFilters}
            />
          </Box>
        </Box>
      ),
      [searchQuery, styles, selectedStyles, handleResetFilters]
    );

    const handleApplyClick = useCallback(
      (template: Template) => {
        if (!isCvActive) {
          showSnackbar("Please select a CV first", "warning");
          return;
        }
        setActiveDialog({ type: "apply", template });
      },
      [isCvActive, showSnackbar]
    );

    const handleDeleteClick = useCallback((template: Template) => {
      setActiveDialog({ type: "delete", template });
    }, []);

    const handleApplyConfirm = useCallback(async () => {
      if (
        !activeDialog.template ||
        activeDialog.type !== "apply" ||
        !isCvActive
      )
        return;

      setIsApplyingTemplate(true);

      try {
        // Apply the template (this will set the CV as dirty)
        updateDocument({
          template_id: activeDialog.template.id,
          template: activeDialog.template,
          // Reset style overrides when applying a new template
          style_overrides: {},
        });

        // Close the dialog
        setActiveDialog({ type: null, template: null });

        // Show success message
        showSnackbar(
          `Template applied. Save or discard changes from the preview.`,
          "success"
        );
      } catch (error) {
        console.error("Failed to apply template:", error);
        showSnackbar("Failed to apply template", "error");
      } finally {
        setIsApplyingTemplate(false);
      }
    }, [activeDialog, isCvActive, updateDocument, showSnackbar]);

    const handleDeleteConfirm = useCallback(async () => {
      if (!activeDialog.template || activeDialog.type !== "delete") return;

      try {
        await deleteTemplate(activeDialog.template.id, activeDialog.template);
        // Close the dialog
        setActiveDialog({ type: null, template: null });
      } catch (error) {
        console.error("Failed to delete template:", error);
        // Error handling is done in the deleteTemplate hook
      }
    }, [activeDialog, deleteTemplate]);

    // Loading state for styles
    if (stylesLoading) {
      return (
        <Box
          sx={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            height: "100%",
          }}
        >
          <CircularProgress />
        </Box>
      );
    }

    return (
      <>
        <Box
          sx={{
            height: "100%",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* Search and Filter Controls */}
          {SearchAndFilterControls}

          {/* Templates Grid */}
          <FilteredTemplatesGrid
            selectedStyles={selectedStyles}
            searchQuery={searchQuery}
            appliedTemplateId={appliedTemplateId}
            isDeletingTemplate={isDeletingTemplate}
            isApplyingTemplate={isApplyingTemplate}
            isCvActive={isCvActive}
            editTemplate={editTemplate}
            previewTemplate={previewTemplate}
            duplicateTemplate={duplicateTemplate}
            handleDeleteClick={handleDeleteClick}
            handleApplyClick={handleApplyClick}
          />

          {/* Create New Template Button */}
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            sx={{ mt: "auto", mb: 1, flexShrink: 0 }}
          >
            Create New Template
          </Button>
        </Box>

        {/* Apply Template Confirmation Dialog */}
        <Dialog
          open={activeDialog.type === "apply"}
          onClose={() => setActiveDialog({ type: null, template: null })}
          maxWidth="sm"
          fullWidth
        >
          <DialogTitle>Apply Template</DialogTitle>
          <DialogContent>
            <DialogContentText>
              Are you sure you want to apply the &quot;
              {activeDialog.template ? activeDialog.template.name : ""}
              &quot; template to your active CV?
              <br />
              <br />
              This will change the visual appearance of your CV. You can save or
              discard the changes afterwards.
            </DialogContentText>
          </DialogContent>
          <DialogActions>
            <Button
              onClick={() => setActiveDialog({ type: null, template: null })}
            >
              Cancel
            </Button>
            <Button
              onClick={handleApplyConfirm}
              color="primary"
              variant="contained"
              disabled={isApplyingTemplate}
              startIcon={
                isApplyingTemplate ? <CircularProgress size={20} /> : undefined
              }
            >
              {isApplyingTemplate ? "Applying..." : "Apply Template"}
            </Button>
          </DialogActions>
        </Dialog>

        {/* Delete Template Confirmation Dialog */}
        <Dialog
          open={activeDialog.type === "delete"}
          onClose={() => setActiveDialog({ type: null, template: null })}
          maxWidth="sm"
          fullWidth
        >
          <DialogTitle>Delete Template</DialogTitle>
          <DialogContent>
            <DialogContentText>
              Are you sure you want to delete the &quot;
              {activeDialog.template ? activeDialog.template.name : ""}
              &quot; template?
              <br />
              <br />
              This action cannot be undone. The template will be permanently
              removed.
            </DialogContentText>
          </DialogContent>
          <DialogActions>
            <Button
              onClick={() => setActiveDialog({ type: null, template: null })}
            >
              Cancel
            </Button>
            <Button
              onClick={handleDeleteConfirm}
              color="error"
              variant="contained"
              disabled={isDeletingTemplate}
              startIcon={
                isDeletingTemplate ? <CircularProgress size={20} /> : undefined
              }
            >
              {isDeletingTemplate ? "Deleting..." : "Delete Template"}
            </Button>
          </DialogActions>
        </Dialog>
      </>
    );
  },
  () => {
    // Custom comparison function to prevent unnecessary re-renders
    // Since this component doesn't receive props, we always return true
    // to prevent re-renders unless the component's internal state changes
    return true;
  }
);

CVTemplatesPanel.displayName = "CVTemplatesPanel";

export default CVTemplatesPanel;
