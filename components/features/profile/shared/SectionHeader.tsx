"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Chip from "@mui/material/Chip";
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import Tooltip from "@mui/material/Tooltip";
import CircularProgress from "@mui/material/CircularProgress";
import { SvgIconProps } from "@mui/material/SvgIcon";
import ErrorIcon from "@mui/icons-material/ErrorOutline";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import AutorenewIcon from "@mui/icons-material/Autorenew";
import SaveIcon from "@mui/icons-material/Save";
import { useTheme } from "@mui/material/styles"; // Added for theme

import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";

export interface SectionHeaderProps {
  icon: React.ComponentType<SvgIconProps>;
  title: string;
  itemCount?: number;
  isExpanded: boolean;
  onToggle: () => void;
  onAdd?: () => void; // New prop for adding items
  onDiscard?: () => void;
  onSave?: () => void;
  hasActiveSuggestions?: boolean;
  isLoading?: boolean;
  error?: string | null;
  actions?: React.ReactNode;
  sx?: object;
}

const SectionHeader: React.FC<SectionHeaderProps> = ({
  icon: IconComponent,
  title,
  itemCount,
  isExpanded,
  onToggle,
  isLoading = false,
  error = null,
  onAdd,
  onDiscard,
  onSave,
  hasActiveSuggestions,
  actions,
  sx = {},
}) => {
  const theme = useTheme();

  const handleAddClick = (event: React.MouseEvent) => {
    event.stopPropagation(); // Prevent onToggle from firing
    if (onAdd) {
      onAdd();
    }
  };

  const handleDiscardClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (onDiscard) {
      onDiscard();
    }
  };

  const handleSaveClick = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (onSave) {
      onSave();
    }
  };

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        p: theme.spacing(2), // Replaced hardcoded spacing
        m: 0,
        cursor: "pointer",
        transition: "background-color 0.2s ease-in-out",
        "&:hover": {
          backgroundColor: "action.hover",
        },
        ...sx,
      }}
      onClick={onToggle}
      role="button"
      aria-expanded={isExpanded}
      aria-controls={`section-content-${title
        .toLowerCase()
        .replace(/\s+/g, "-")}`}
      tabIndex={0}
      onKeyPress={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          onToggle();
        }
      }}
    >
      <Box
        sx={{ display: "flex", alignItems: "center", gap: theme.spacing(2) }}
      >
        {" "}
        {/* Replaced hardcoded gap */}
        <Box
          sx={{ position: "relative", display: "flex", alignItems: "center" }}
        >
          <IconComponent color="primary" />
          {isLoading && (
            <CircularProgress
              size={24}
              thickness={4}
              sx={{
                position: "absolute",
                top: "50%",
                left: "50%",
                marginTop: theme.spacing(-1.5), // Replaced pixel values
                marginLeft: theme.spacing(-1.5), // Replaced pixel values
                color: "primary.main",
              }}
            />
          )}
        </Box>
        <Typography
          variant="h5"
          component="h2"
          sx={{ fontWeight: 600, color: "text.primary" }}
        >
          {title}
        </Typography>
        {typeof itemCount === "number" && itemCount > 0 && (
          <Chip
            label={itemCount}
            size="small"
            variant="outlined"
            sx={{
              minWidth: "auto",
              height: theme.spacing(3), // Replaced pixel value
              fontWeight: 500,
            }}
          />
        )}
        {error && !isLoading && (
          <Tooltip title={error}>
            <ErrorIcon color="error" fontSize="small" />
          </Tooltip>
        )}
      </Box>

      <Box
        sx={{ display: "flex", alignItems: "center", gap: theme.spacing(1) }}
      >
        {" "}
        {/* Replaced hardcoded gap */}
        {actions}
        {hasActiveSuggestions && (
          <>
            <Button
              size="small"
              variant="outlined"
              onClick={handleDiscardClick}
              startIcon={<AutorenewIcon />}
              disabled={isLoading}
            >
              Discard
            </Button>
            <Button
              size="small"
              variant="contained"
              onClick={handleSaveClick}
              startIcon={<SaveIcon />}
              disabled={isLoading}
            >
              Save
            </Button>
          </>
        )}
        {onAdd && !hasActiveSuggestions && (
          <Tooltip title={`Add new item to ${title}`}>
            <IconButton
              size="small"
              onClick={handleAddClick}
              aria-label={`Add new item to ${title}`}
            >
              <AddCircleOutlineIcon />
            </IconButton>
          </Tooltip>
        )}
        <IconButton
          size="small"
          aria-label={isExpanded ? "Collapse section" : "Expand section"}
        >
          {isExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
        </IconButton>
      </Box>
    </Box>
  );
};

export default SectionHeader;
