"use client";

import React from "react";
import {
  Box,
  FormControl,
  Select,
  MenuItem,
  IconButton,
  SelectChangeEvent,
  useTheme,
} from "@mui/material";
import {
  ArrowUpward as ArrowUpwardIcon,
  ArrowDownward as ArrowDownwardIcon,
} from "@mui/icons-material";
import { SortField, SortOrder, SortFields } from "./types";

interface CVListSortProps {
  sortBy: SortField;
  sortOrder: SortOrder;
  onSortChange: (sortBy: SortField) => void;
  onSortOrderToggle: () => void;
}

const sortOptions = [
  { value: SortFields.UPDATED_AT, label: "Last Modified" },
  { value: SortFields.CV_NAME, label: "Name" },
  { value: SortFields.APPLICATION_COUNT, label: "Application Count" },
  { value: SortFields.CREATED_AT, label: "Created Date" },
];

/**
 * CVListSort Component
 *
 * Provides sort controls for the CV list
 */
const CVListSort: React.FC<CVListSortProps> = ({
  sortBy,
  sortOrder,
  onSortChange,
  onSortOrderToggle,
}) => {
  const theme = useTheme();

  const handleSortChange = (event: SelectChangeEvent<string>) => {
    onSortChange(event.target.value as SortField);
  };

  return (
    <Box
      sx={{
        px: theme.spacing(2),
        py: theme.spacing(1),
        borderBottom: `1px solid ${theme.palette.divider}`,
        display: "flex",
        alignItems: "center",
        gap: theme.spacing(1),
        bgcolor: "background.paper",
      }}
    >
      <FormControl variant="standard" size="small" sx={{ flex: 1 }}>
        <Select
          value={sortBy}
          onChange={handleSortChange}
          sx={{
            bgcolor: "background.default",
            "& .MuiSelect-select": {
              py: theme.spacing(1),
            },
          }}
        >
          {sortOptions.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      <IconButton
        size="small"
        onClick={onSortOrderToggle}
        sx={{
          border: `1px solid ${theme.palette.divider}`,
          borderRadius: theme.spacing(1),
          bgcolor: "background.default",
          transition: "all 0.2s ease-in-out",
          "&:hover": {
            bgcolor: "action.hover",
            transform: "scale(1.05)",
          },
        }}
      >
        {sortOrder === "asc" ? <ArrowUpwardIcon /> : <ArrowDownwardIcon />}
      </IconButton>
    </Box>
  );
};

export default CVListSort;
