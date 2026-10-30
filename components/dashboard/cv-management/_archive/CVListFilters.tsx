"use client";

import React, { useState } from "react";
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
  Menu,
  Badge,
  Divider,
  Typography,
  Tooltip,
} from "@mui/material";
import {
  Search as SearchIcon,
  Clear as ClearIcon,
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
  FilterList as FilterListIcon,
} from "@mui/icons-material";
import { CvStatus } from "../cv-view/types/cv.types";
import { SortField, SortOrder } from "./types";
import CVListSort from "./CVListSort";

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
  sortBy: SortField;
  sortOrder: SortOrder;
  onSortChange: (sortBy: SortField) => void;
  onSortOrderToggle: () => void;
  /** Extra controls after the Filters button (the gallery's Group by). */
  endSlot?: React.ReactNode;
}

/**
 * CVListFilters Component
 *
 * Compact filter bar with Search | Sort | Filters layout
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
  sortBy,
  sortOrder,
  onSortChange,
  onSortOrderToggle,
  endSlot,
}) => {
  const theme = useTheme();
  const [filterMenuAnchor, setFilterMenuAnchor] = useState<null | HTMLElement>(
    null
  );

  const handleStatusChange = (event: SelectChangeEvent<CvStatus[]>) => {
    const value = event.target.value;
    onStatusChange(typeof value === "string" ? [] : value);
  };

  // Count active filters
  const activeFilterCount =
    selectedTags.length + selectedStatuses.length + (showFavoritesOnly ? 1 : 0);

  return (
    <Box
      sx={{
        p: theme.spacing(1.5),
        borderBottom: `1px solid ${theme.palette.divider}`,
        bgcolor: "background.paper",
      }}
    >
      <Box
        sx={{
          display: "flex",
          gap: theme.spacing(1),
          alignItems: "center",
        }}
      >
        {/* Search Input */}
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
            flex: 1,
            "& .MuiOutlinedInput-root": {
              "&:hover .MuiOutlinedInput-notchedOutline": {
                borderColor: "primary.main",
              },
              "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                borderColor: "primary.main",
              },
            },
          }}
        />

        {/* Sort Composite Button */}
        <CVListSort
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSortChange={onSortChange}
          onSortOrderToggle={onSortOrderToggle}
        />

        {/* Filters Button */}
        <Tooltip title="Filters">
          <IconButton
            onClick={(e) => setFilterMenuAnchor(e.currentTarget)}
            sx={{
              border: `1px solid ${theme.palette.divider}`,
              borderRadius: theme.spacing(0.5),
              transition: "all 0.2s ease-in-out",
              p: 1.2,
              "&:hover": {
                bgcolor:
                  activeFilterCount > 0 ? "primary.light" : "action.hover",
                borderColor: "primary.main",
                transform: "scale(1.05)",
              },
            }}
          >
            <Badge
              badgeContent={activeFilterCount}
              color="primary"
              sx={{
                "& .MuiBadge-badge": {
                  fontSize: "0.625rem",
                  height: 16,
                  minWidth: 16,
                },
              }}
            >
              <FilterListIcon sx={{ fontSize: 18 }} />
            </Badge>
          </IconButton>
        </Tooltip>

        {/* Filters Menu */}
        <Menu
          anchorEl={filterMenuAnchor}
          open={Boolean(filterMenuAnchor)}
          onClose={() => setFilterMenuAnchor(null)}
          anchorOrigin={{
            vertical: "bottom",
            horizontal: "right",
          }}
          transformOrigin={{
            vertical: "top",
            horizontal: "right",
          }}
          slotProps={{
            paper: {
              sx: {
                minWidth: 320,
                maxWidth: 400,
                borderRadius: 2,
                boxShadow: theme.shadows[8],
              },
            },
          }}
        >
          {/* Header */}
          <Box
            sx={{
              px: 2.5,
              py: 1.5,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Typography
              variant="subtitle2"
              fontWeight={600}
              color="text.primary"
            >
              Filters
            </Typography>
            {activeFilterCount > 0 && (
              <Chip
                label={activeFilterCount}
                size="small"
                color="primary"
                sx={{
                  height: 18,
                  minWidth: 18,
                  fontSize: "0.7rem",
                  fontWeight: 600,
                  "& .MuiChip-label": { px: 0.5 },
                }}
              />
            )}
          </Box>
          <Divider />

          <Box sx={{ p: 2 }}>
            {/* Tags - Full width */}
            <Box sx={{ mb: 1.5 }}>
              <Typography
                variant="caption"
                color="text.secondary"
                fontWeight={600}
                sx={{ mb: 0.75, display: "block" }}
              >
                Tags
              </Typography>
              <Autocomplete
                multiple
                size="small"
                options={availableTags}
                value={selectedTags}
                onChange={(_, newValue) => onTagsChange(newValue)}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="Tags..."
                    size="small"
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        "&:hover .MuiOutlinedInput-notchedOutline": {
                          borderColor: "primary.main",
                        },
                        "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                          borderColor: "primary.main",
                        },
                      },
                    }}
                  />
                )}
                slotProps={{
                  chip: {
                    size: "small",
                    color: "primary",
                    sx: { height: 20, fontSize: "0.7rem" },
                  },
                }}
              />
            </Box>

            {/* Status & Favorites in 2 columns */}
            <Box
              sx={{ display: "flex", gap: 1.5, mb: 1.5, alignItems: "center" }}
            >
              {/* Status */}
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  fontWeight={600}
                  sx={{ mb: 0.75, display: "block" }}
                >
                  Status
                </Typography>
                <FormControl size="small" fullWidth>
                  <Select
                    multiple
                    displayEmpty
                    value={selectedStatuses}
                    onChange={handleStatusChange}
                    input={<OutlinedInput />}
                    renderValue={(selected) => {
                      if (selected.length === 0) {
                        return (
                          <Box
                            sx={{
                              color: "text.secondary",
                              fontSize: "0.8125rem",
                            }}
                          >
                            All
                          </Box>
                        );
                      }
                      return (
                        <Box sx={{ fontSize: "0.8125rem" }}>
                          {selected.length === 1
                            ? selected[0]
                            : `${selected.length} selected`}
                        </Box>
                      );
                    }}
                    sx={{
                      "&:hover .MuiOutlinedInput-notchedOutline": {
                        borderColor: "primary.main",
                      },
                      "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                        borderColor: "primary.main",
                      },
                    }}
                  >
                    {Object.values(CvStatus).map((status) => (
                      <MenuItem key={status} value={status}>
                        {status}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Box>

              {/* Favorites - Just icon toggle */}
              <Box sx={{ mt: "auto" }}>
                <Tooltip
                  title={
                    showFavoritesOnly ? "Show all CVs" : "Show favorites only"
                  }
                >
                  <IconButton
                    size="small"
                    onClick={onFavoritesToggle}
                    sx={{
                      p: 1,
                      border: `1px solid ${theme.palette.divider}`,
                      borderRadius: 1,
                      transition: "all 0.15s ease-in-out",
                      "&:hover": {
                        bgcolor: showFavoritesOnly
                          ? "primary.light"
                          : "action.hover",
                        borderColor: "primary.main",
                      },
                    }}
                  >
                    {showFavoritesOnly ? (
                      <FavoriteIcon
                        sx={{ fontSize: 22, color: "primary.main" }}
                      />
                    ) : (
                      <FavoriteBorderIcon
                        sx={{ fontSize: 22, color: "text.secondary" }}
                      />
                    )}
                  </IconButton>
                </Tooltip>
              </Box>
            </Box>

            {/* Clear Filters */}
            {activeFilterCount > 0 && (
              <Box
                onClick={() => {
                  onTagsChange([]);
                  onStatusChange([]);
                  if (showFavoritesOnly) onFavoritesToggle();
                  setFilterMenuAnchor(null);
                }}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 0.5,
                  cursor: "pointer",
                  py: 0.75,
                  borderRadius: 1,
                  color: "text.secondary",
                  fontWeight: 600,
                  fontSize: "0.8125rem",
                  transition: "all 0.15s ease-in-out",
                  "&:hover": {
                    bgcolor: "action.hover",
                    color: "text.primary",
                  },
                }}
              >
                <ClearIcon sx={{ fontSize: 18 }} />
                Clear All
              </Box>
            )}
          </Box>
        </Menu>

        {endSlot}
      </Box>
    </Box>
  );
};

export default CVListFilters;
