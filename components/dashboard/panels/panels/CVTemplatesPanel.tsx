"use client";

import React, { useState } from "react";
import {
  Box,
  Typography,
  TextField,
  InputAdornment,
  IconButton,
  Button,
  CircularProgress,
  Alert,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  useTheme,
} from "@mui/material";
import {
  Search as SearchIcon,
  Add as AddIcon,
  Refresh as RefreshIcon,
} from "@mui/icons-material";
import { useTemplateViewStore } from "@/store/templateViewStore";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { stylePatterns } from "@/styles/themeUtils";
import { useTemplates, useTemplateStyles } from "@/hooks/useTemplates";
import { useTemplateActions } from "@/hooks/useTemplateActions";
import { useSnackbar } from "@/hooks/useSnackbar";
import { useEditingData } from "@/hooks/useEditingData";
import { CvWithTemplate } from "@/components/features/cv-view/types/cv.types";
import TemplateThumbnail from "@/components/features/templates/TemplateThumbnail";
import StyleSelect from "@/components/common/StyleSelect";
import { Template } from "@/types/style.types";

const CVTemplatesPanel = () => {
  const theme = useTheme();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
  // Dialog state management
  const [activeDialog, setActiveDialog] = useState<{
    type: "apply" | "delete" | null;
    template: Template | null;
  }>({ type: null, template: null });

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

  // Fetch templates data
  const {
    templates,
    isLoading: templatesLoading,
    error,
    mutate,
  } = useTemplates({
    styleIds: selectedStyles,
    search: searchQuery,
  });

  // Fetch template styles for the filter dropdown
  const { styles, isLoading: stylesLoading } = useTemplateStyles();

  // Combined loading state
  const isLoading = templatesLoading || stylesLoading;

  // Template actions
  const { duplicateTemplate, deleteTemplate, editTemplate, previewTemplate } =
    useTemplateActions();

  const handleApplyClick = (template: Template) => {
    if (!isCvActive) {
      showSnackbar("Please select a CV first", "warning");
      return;
    }
    setActiveDialog({ type: "apply", template });
  };

  const handleDeleteClick = (template: Template) => {
    setActiveDialog({ type: "delete", template });
  };

  const handleApplyConfirm = async () => {
    if (!activeDialog.template || activeDialog.type !== "apply" || !isCvActive)
      return;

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
    }
  };

  const handleDeleteConfirm = async () => {
    if (!activeDialog.template || activeDialog.type !== "delete") return;

    try {
      await deleteTemplate(activeDialog.template.id, activeDialog.template);
      // Close the dialog
      setActiveDialog({ type: null, template: null });
    } catch (error) {
      console.error("Failed to delete template:", error);
      // Error handling is done in the deleteTemplate hook
    }
  };

  // Loading state
  if (isLoading) {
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

  // Error state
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
    <>
      <Box
        sx={{
          height: "100%",
          display: "flex",
          flexDirection: "column",
          p: 2,
        }}
      >
        {/* Search and Filter Controls */}
        <Box sx={{ mb: 2 }}>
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
            sx={{ mb: 1.5 }}
          />

          <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
            <StyleSelect
              styles={styles}
              selectedStyles={selectedStyles}
              onChange={(e) => setSelectedStyles(e.target.value as string[])}
            />

            <IconButton
              size="small"
              onClick={() => {
                setSelectedStyles([]);
                setSearchQuery("");
              }}
              title="Reset filters"
            >
              <RefreshIcon />
            </IconButton>
          </Box>
        </Box>

        {/* Templates Grid */}
        <Box
          sx={{
            ...stylePatterns.contentArea(theme),
            flexGrow: 1,
            overflowY: "auto",
          }}
        >
          {templates.length === 0 ? (
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                height: "100%",
                gap: 2,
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
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: {
                  xs: "repeat(1, 1fr)",
                  sm: "repeat(2, 1fr)",
                  md: "repeat(3, 1fr)",
                },
                gap: 2,
                p: 1,
              }}
            >
              {templates.map((template) => (
                <TemplateThumbnail
                  key={template.id}
                  template={template}
                  selected={appliedTemplateId === template.id}
                  size="small"
                  onEdit={isDeletingTemplate ? undefined : editTemplate}
                  onPreview={
                    isDeletingTemplate
                      ? undefined
                      : (template) => {
                          previewTemplate(template);
                        }
                  }
                  onDuplicate={
                    isDeletingTemplate
                      ? undefined
                      : (template) => duplicateTemplate(template.id)
                  }
                  onDelete={isDeletingTemplate ? undefined : handleDeleteClick}
                  onApply={isDeletingTemplate ? undefined : handleApplyClick}
                  isActionEnabled={isCvActive && !isDeletingTemplate}
                />
              ))}
            </Box>
          )}
        </Box>

        {/* Create New Template Button */}
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          sx={{ mt: 2, flexShrink: 0 }}
          fullWidth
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
            {activeDialog.template?.name}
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
          >
            Apply Template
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
            {activeDialog.template?.name}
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
};

export default CVTemplatesPanel;
