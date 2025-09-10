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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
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
import { stylePatterns } from "@/styles/themeUtils";
import { useTemplates } from "@/hooks/useTemplates";
import { useTemplateActions } from "@/hooks/useTemplateActions";
import TemplateThumbnail from "@/components/features/templates/TemplateThumbnail";
import { Template } from "@/types/style.types";

const CVTemplatesPanel = () => {
  const theme = useTheme();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | undefined>(
    undefined
  );
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [templateToDelete, setTemplateToDelete] = useState<Template | null>(
    null
  );

  // Fetch templates data
  const {
    templates,
    templatesByCategory,
    categories,
    isLoading,
    error,
    mutate,
  } = useTemplates({
    categoryId: selectedCategory,
    search: searchQuery,
  });

  // Template actions
  const {
    toggleFavorite,
    duplicateTemplate,
    deleteTemplate,
    editTemplate,
    previewTemplate,
  } = useTemplateActions();

  const handleDeleteConfirm = async () => {
    if (templateToDelete) {
      try {
        await deleteTemplate(templateToDelete.id);
        setDeleteDialogOpen(false);
        setTemplateToDelete(null);
      } catch (error) {
        // Error handling is done in the hook
      }
    }
  };

  const handleDeleteTemplate = (template: Template) => {
    setTemplateToDelete(template);
    setDeleteDialogOpen(true);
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
            <FormControl size="small" sx={{ minWidth: 120 }}>
              <InputLabel>Category</InputLabel>
              <Select
                value={selectedCategory || ""}
                onChange={(e) =>
                  setSelectedCategory(e.target.value || undefined)
                }
                label="Category"
              >
                <MenuItem value="">All Categories</MenuItem>
                {categories.map((category) => (
                  <MenuItem key={category.id} value={category.id}>
                    {category.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <IconButton size="small" onClick={() => mutate()}>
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
                  size="small"
                  onEdit={editTemplate}
                  onPreview={(template) => {
                    previewTemplate(template);
                  }}
                  onDuplicate={(template) => duplicateTemplate(template.id)}
                  onToggleFavorite={(template) =>
                    toggleFavorite(template.id, false)
                  }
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

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
      >
        <DialogTitle>Delete Template</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Are you sure you want to delete "{templateToDelete?.name}"? This
            action cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleDeleteConfirm}
            color="error"
            variant="contained"
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default CVTemplatesPanel;
