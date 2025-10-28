"use client";

import React from "react";
import {
  Box,
  TextField,
  InputAdornment,
  IconButton,
  Autocomplete,
  Chip,
  FormControl,
  Select,
  MenuItem,
  SelectChangeEvent,
  OutlinedInput,
  useTheme,
} from "@mui/material";
import {
  Search as SearchIcon,
  Clear as ClearIcon,
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
} from "@mui/icons-material";
import { CvStatus } from "../cv-view/types/cv.types";

interface CVListFiltersProps {
  searchInput: string;
  onSearchChange: (value: string) => void;
  onClearSearch: () => void;
  selectedTags: string[];
  onTagsChange: (tags: string[]) => void;
  availableTags: string[];
  selectedStatuses: CvStatus[];
  onStatusChange: (statuses: CvStatus[]) => void;
  showFavoritesOnly: boolean;
  onFavoritesToggle: () => void;
}

/**
 * CVListFilters Component
 *
 * Provides search and filter controls for the CV list
 */
const CVListFilters: React.FC<CVListFiltersProps> = ({
  searchInput,
  onSearchChange,
  onClearSearch,
  selectedTags,
  onTagsChange,
  availableTags,
  selectedStatuses,
  onStatusChange,
  showFavoritesOnly,
  onFavoritesToggle,
}) => {
  const theme = useTheme();

  const handleStatusChange = (event: SelectChangeEvent<CvStatus[]>) => {
    const value = event.target.value;
    onStatusChange(typeof value === "string" ? [] : value);
  };

  return (
    <Box
      sx={{
        p: theme.spacing(2),
        borderBottom: `1px solid ${theme.palette.divider}`,
        bgcolor: "background.paper",
      }}
    >
      {/* Search Input with Debounce */}
      <TextField
        fullWidth
        size="small"
        placeholder="Search CVs..."
        value={searchInput}
        onChange={(e) => onSearchChange(e.target.value)}
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" color="action" />
              </InputAdornment>
            ),
            endAdornment: searchInput && (
              <InputAdornment position="end">
                <IconButton size="small" onClick={onClearSearch}>
                  <ClearIcon fontSize="small" />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
        sx={{
          mb: theme.spacing(2),
          "& .MuiOutlinedInput-root": {
            bgcolor: "background.default",
          },
        }}
      />

      {/* Filter Controls Row */}
      <Box
        sx={{
          display: "flex",
          gap: theme.spacing(1),
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        {/* Tag Multi-Select */}
        <Autocomplete
          multiple
          size="small"
          options={availableTags}
          value={selectedTags}
          onChange={(_, newValue) => onTagsChange(newValue)}
          renderInput={(params) => (
            <TextField
              {...params}
              placeholder="Tags"
              size="small"
              sx={{
                "& .MuiOutlinedInput-root": {
                  bgcolor: "background.default",
                },
              }}
            />
          )}
          renderTags={(value, getTagProps) =>
            value.map((option, index) => {
              const { key, ...tagProps } = getTagProps({ index });
              return (
                <Chip
                  key={key}
                  label={option}
                  size="small"
                  color="primary"
                  variant="outlined"
                  {...tagProps}
                />
              );
            })
          }
          sx={{ minWidth: 200, flex: 1 }}
        />

        {/* Status Multi-Select */}
        <FormControl size="small" sx={{ minWidth: 150 }}>
          <Select
            multiple
            displayEmpty
            value={selectedStatuses}
            onChange={handleStatusChange}
            input={<OutlinedInput />}
            renderValue={(selected) => {
              if (selected.length === 0) {
                return <Box sx={{ color: "text.secondary" }}>Status</Box>;
              }
              return selected.join(", ");
            }}
            sx={{
              bgcolor: "background.default",
            }}
          >
            {Object.values(CvStatus).map((status) => (
              <MenuItem key={status} value={status}>
                {status}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {/* Favorites Toggle Button */}
        <IconButton
          size="small"
          onClick={onFavoritesToggle}
          sx={{
            border: `1px solid ${theme.palette.divider}`,
            borderRadius: theme.spacing(1),
            color: showFavoritesOnly ? "error.main" : "text.secondary",
            bgcolor: showFavoritesOnly ? "error.lighter" : "transparent",
            transition: "all 0.2s ease-in-out",
            "&:hover": {
              backgroundColor: showFavoritesOnly
                ? "error.light"
                : theme.palette.action.hover,
              transform: "scale(1.05)",
            },
          }}
        >
          {showFavoritesOnly ? <FavoriteIcon /> : <FavoriteBorderIcon />}
        </IconButton>
      </Box>
    </Box>
  );
};

export default CVListFilters;
