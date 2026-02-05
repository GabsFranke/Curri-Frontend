"use client";

import React from "react";
import { Box, Typography, Button, CircularProgress } from "@mui/material";
import { Description as DescriptionIcon, Add as AddIcon } from "@mui/icons-material";
import { useCreateCvFromProfile } from "@/hooks/useCreateCvFromProfile";
import { useTemplates } from "@/hooks/useTemplates";

interface CVListEmptyProps {
  hasActiveFilters: boolean;
}

/**
 * CVListEmpty Component
 *
 * Displays an empty state message when no CVs are found.
 * Shows a "Create New CV" button when there are no CVs at all.
 */
const CVListEmpty: React.FC<CVListEmptyProps> = ({ hasActiveFilters }) => {
  const { create, isCreating } = useCreateCvFromProfile();
  const { templates, isLoading: isLoadingTemplates } = useTemplates({ 
    isPublic: true, 
    limit: 100 
  });

  const handleCreateCv = async () => {
    if (!templates || templates.length === 0) {
      return;
    }

    const firstTemplate = templates[0];
    const cvName = `CV - ${new Date().toLocaleDateString()}`;
    
    await create(firstTemplate.id, cvName);
  };

  const hasTemplates = templates && templates.length > 0;
  const showCreateButton = !hasActiveFilters;

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        py: 8,
        px: 3,
      }}
    >
      <Box
        sx={{
          width: 80,
          height: 80,
          borderRadius: "50%",
          bgcolor: "action.hover",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          mb: 2,
        }}
      >
        <DescriptionIcon sx={{ fontSize: 40, color: "text.secondary" }} />
      </Box>
      <Typography
        variant="h6"
        color="text.primary"
        gutterBottom
        sx={{ fontWeight: 600 }}
      >
        No CVs Found
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        {hasActiveFilters
          ? "Try adjusting your filters"
          : "Create your first CV to get started"}
      </Typography>
      
      {showCreateButton && (
        <Button
          variant="contained"
          onClick={handleCreateCv}
          disabled={isCreating || isLoadingTemplates || !hasTemplates}
          startIcon={isCreating ? <CircularProgress size={20} color="inherit" /> : <AddIcon />}
          sx={{ mt: 1 }}
        >
          {isCreating ? 'Creating...' : 'Create New CV'}
        </Button>
      )}
    </Box>
  );
};

export default CVListEmpty;
