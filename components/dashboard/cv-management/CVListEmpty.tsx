"use client";

import React from "react";
import { Box, Typography } from "@mui/material";
import { Description as DescriptionIcon } from "@mui/icons-material";

interface CVListEmptyProps {
  hasActiveFilters: boolean;
}

/**
 * CVListEmpty Component
 *
 * Displays an empty state message when no CVs are found
 */
const CVListEmpty: React.FC<CVListEmptyProps> = ({ hasActiveFilters }) => {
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
      <Typography variant="body2" color="text.secondary">
        {hasActiveFilters
          ? "Try adjusting your filters"
          : "Create your first CV to get started"}
      </Typography>
    </Box>
  );
};

export default CVListEmpty;
