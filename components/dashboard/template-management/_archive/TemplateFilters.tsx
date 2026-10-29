"use client";

import React, { useState } from "react";
import {
  Box,
  TextField,
  InputAdornment,
  IconButton,
  Menu,
  Badge,
  Divider,
  Typography,
  Tooltip,
  useTheme,
  Checkbox,
  Chip,
} from "@mui/material";
import { getFilledShade } from "@/styles/theme";
import {
  Search as SearchIcon,
  Clear as ClearIcon,
  FilterList as FilterListIcon,
} from "@mui/icons-material";
import { TemplateStyle } from "@/types/style.types";

interface TemplateFiltersProps {
  searchInput: string;
  onSearchChange: (value: string) => void;
  onClearSearch: () => void;
  selectedStyles: string[];
  onStylesChange: (styles: string[]) => void;
  availableStyles: TemplateStyle[];
}

/**
 * TemplateFilters Component
 *
 * Compact filter bar with Search | Filters layout (matching CVListFilters)
 */
const TemplateFilters: React.FC<TemplateFiltersProps> = ({
  searchInput,
  onSearchChange,
  onClearSearch,
  selectedStyles,
  onStylesChange,
  availableStyles,
}) => {
  const theme = useTheme();
  const [filterMenuAnchor, setFilterMenuAnchor] = useState<null | HTMLElement>(
    null
  );

  // Count active filters
  const activeFilterCount = selectedStyles.length;

  const handleStyleToggle = (styleId: string) => {
    const currentIndex = selectedStyles.indexOf(styleId);
    const newSelected = [...selectedStyles];

    if (currentIndex === -1) {
      newSelected.push(styleId);
    } else {
      newSelected.splice(currentIndex, 1);
    }

    onStylesChange(newSelected);
  };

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
          placeholder="Search templates..."
          value={searchInput}
          onChange={(e) => onSearchChange(e.target.value)}
          onBlur={(e) => onSearchChange(e.target.value.trim())}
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

          <Box sx={{ py: 1 }}>
            {/* Styles Section */}
            <Box
              sx={{
                px: 2.5,
                py: 1,
              }}
            >
              <Typography
                variant="caption"
                color="text.secondary"
                fontWeight={600}
                sx={{ mb: 0.75, display: "block" }}
              >
                Styles
              </Typography>
            </Box>

            {/* Style Options - Chip Grid */}
            <Box
              sx={{
                maxHeight: 320,
                overflowY: "auto",
                px: 1,
                display: "grid",
                gridTemplateColumns: "repeat(2, 1fr)",
                gap: 1,
              }}
            >
              {availableStyles.map((style) => {
                const isSelected = selectedStyles.indexOf(style.id) > -1;
                return (
                  <Tooltip
                    key={style.id}
                    title={style.description || ""}
                    placement="top"
                    arrow
                    enterDelay={300}
                    slotProps={{
                      tooltip: {
                        sx: {
                          maxWidth: 280,
                          fontSize: "0.75rem",
                          lineHeight: 1.4,
                          p: 1.5,
                        },
                      },
                    }}
                  >
                    <Box
                      onClick={() => handleStyleToggle(style.id)}
                      sx={{
                        position: "relative",
                        display: "flex",
                        alignItems: "center",
                        gap: 1,
                        px: 1.5,
                        py: 1.25,
                        borderRadius: 1.5,
                        cursor: "pointer",
                        bgcolor: isSelected ? "primary.main" : "action.hover",
                        border: `1px solid ${
                          isSelected
                            ? theme.palette.primary.main
                            : theme.palette.divider
                        }`,
                        transition: "all 0.2s ease-in-out",
                        "&:hover": {
                          bgcolor: isSelected ? getFilledShade(theme.palette.primary) : "action.focus",
                          borderColor: "primary.main",
                          transform: "translateY(-1px)",
                          boxShadow: theme.shadows[2],
                        },
                      }}
                    >
                      <Checkbox
                        checked={isSelected}
                        size="small"
                        sx={{
                          p: 0,
                          color: isSelected ? "primary.contrastText" : "text.secondary",
                          "&.Mui-checked": {
                            color: "primary.contrastText",
                          },
                        }}
                      />
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: isSelected ? 600 : 500,
                          fontSize: "0.8125rem",
                          color: isSelected ? "white" : "text.primary",
                          lineHeight: 1.2,
                        }}
                      >
                        {style.name}
                      </Typography>
                    </Box>
                  </Tooltip>
                );
              })}
            </Box>

            {/* Clear Filters */}
            {activeFilterCount > 0 && (
              <Box
                sx={{
                  px: 2,
                  pt: 1.5,
                }}
              >
                <Box
                  onClick={() => {
                    onStylesChange([]);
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
              </Box>
            )}
          </Box>
        </Menu>
      </Box>
    </Box>
  );
};

export default TemplateFilters;
