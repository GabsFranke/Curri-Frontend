"use client";

import React, { useState } from "react";
import {
  Box,
  IconButton,
  Menu,
  MenuItem,
  Divider,
  Typography,
  Tooltip,
  useTheme,
} from "@mui/material";
import {
  CalendarToday as CalendarTodayIcon,
  Update as UpdateIcon,
  SortByAlpha as SortByAlphaIcon,
  Assignment as AssignmentIcon,
  ArrowUpward as ArrowUpwardIcon,
  ArrowDownward as ArrowDownwardIcon,
  ExpandMore as ExpandMoreIcon,
} from "@mui/icons-material";
import { SortField, SortOrder, SortFields } from "./types";

interface CVListSortProps {
  sortBy: SortField;
  sortOrder: SortOrder;
  onSortChange: (sortBy: SortField) => void;
  onSortOrderToggle: () => void;
}

const sortOptions = [
  {
    value: SortFields.UPDATED_AT,
    label: "Last Modified",
    icon: UpdateIcon,
  },
  {
    value: SortFields.CV_NAME,
    label: "Name",
    icon: SortByAlphaIcon,
  },
  {
    value: SortFields.APPLICATION_COUNT,
    label: "Applications",
    icon: AssignmentIcon,
  },
  {
    value: SortFields.CREATED_AT,
    label: "Created Date",
    icon: CalendarTodayIcon,
  },
];

/**
 * CVListSort Component
 *
 * Composite button with sort order toggle and sort field menu
 */
const CVListSort: React.FC<CVListSortProps> = ({
  sortBy,
  sortOrder,
  onSortChange,
  onSortOrderToggle,
}) => {
  const theme = useTheme();
  const [sortMenuAnchor, setSortMenuAnchor] = useState<null | HTMLElement>(
    null
  );

  const currentSort = sortOptions.find((opt) => opt.value === sortBy);
  const CurrentSortIcon = currentSort?.icon || UpdateIcon;

  return (
    <Box
      sx={{
        display: "flex",
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: 1,
        overflow: "hidden",
        height: "100%",
        py: 0.5,
        transition: "all 0.2s ease-in-out",
        "&:hover": {
          borderColor: "primary.main",
        },
      }}
    >
      {/* Sort Order Toggle Button */}
      <Tooltip
        title={`${currentSort?.label} (${
          sortOrder === "asc" ? "Ascending" : "Descending"
        })`}
        placement="top"
      >
        <IconButton
          size="small"
          onClick={onSortOrderToggle}
          sx={{
            borderRadius: 0,
            minWidth: 40,
            transition: "all 0.2s ease-in-out",
            "&:hover": {
              bgcolor: "action.hover",
            },
          }}
        >
          <Box
            sx={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              px: 0.5,
            }}
          >
            <CurrentSortIcon sx={{ fontSize: 18, color: "text.primary" }} />
            {sortOrder === "asc" ? (
              <ArrowUpwardIcon
                sx={{
                  fontSize: 12,
                  color: "primary.main",
                  fontWeight: 600,
                  position: "absolute",
                  top: -2,
                  right: -6,
                }}
              />
            ) : (
              <ArrowDownwardIcon
                sx={{
                  fontSize: 12,
                  color: "primary.main",
                  fontWeight: 600,
                  position: "absolute",
                  top: -2,
                  right: -6,
                }}
              />
            )}
          </Box>
        </IconButton>
      </Tooltip>

      {/* Divider */}
      <Box
        sx={{
          width: 1,
          bgcolor: theme.palette.divider,
        }}
      />

      {/* Sort Field Menu Button */}
      <Tooltip title="Change sort field" placement="top">
        <IconButton
          size="small"
          onClick={(e) => setSortMenuAnchor(e.currentTarget)}
          sx={{
            borderRadius: 0,
            width: 18,
            borderLeft: "1px solid",
            borderColor: "divider",
            transition: "all 0.2s ease-in-out",
            "&:hover": {
              bgcolor: "action.hover",
            },
          }}
        >
          <ExpandMoreIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Tooltip>

      {/* Sort Field Menu */}
      <Menu
        anchorEl={sortMenuAnchor}
        open={Boolean(sortMenuAnchor)}
        onClose={() => setSortMenuAnchor(null)}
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
              minWidth: 220,
              borderRadius: 2,
              boxShadow: theme.shadows[8],
            },
          },
        }}
      >
        <Box
          sx={{
            px: 2.5,
            py: 1,
          }}
        >
          <Typography variant="subtitle2" fontWeight={600} color="text.primary">
            Sort By
          </Typography>
        </Box>
        <Divider />
        <Box sx={{ py: 1 }}>
          {sortOptions.map((option) => {
            const OptionIcon = option.icon;
            const isSelected = sortBy === option.value;
            return (
              <MenuItem
                key={option.value}
                onClick={() => {
                  onSortChange(option.value);
                  setSortMenuAnchor(null);
                }}
                sx={{
                  fontSize: "0.875rem",
                  mx: 1,
                  borderRadius: 1.5,
                  px: 1.5,
                  py: 1.25,
                  bgcolor: isSelected ? "action.selected" : "transparent",
                  border: `1px solid ${
                    isSelected ? theme.palette.primary.main : "transparent"
                  }`,
                  transition: "all 0.2s ease-in-out",
                  "&:hover": {
                    bgcolor: isSelected ? "action.focus" : "action.hover",
                    borderColor: isSelected
                      ? theme.palette.primary.dark
                      : "transparent",
                  },
                }}
              >
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    width: "100%",
                  }}
                >
                  <OptionIcon
                    sx={{
                      fontSize: 18,
                      color: isSelected ? "primary.main" : "text.secondary",
                    }}
                  />
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: isSelected ? 600 : 400,
                      color: isSelected ? "primary.main" : "text.primary",
                    }}
                  >
                    {option.label}
                  </Typography>
                </Box>
              </MenuItem>
            );
          })}
        </Box>
      </Menu>
    </Box>
  );
};

export default CVListSort;
