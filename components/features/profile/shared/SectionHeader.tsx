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
        p: 2,
        cursor: "pointer",
        borderRadius: 1,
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
      <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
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
                marginTop: "-12px",
                marginLeft: "-12px",
                color: "primary.main",
              }}
            />
          )}
        </Box>

        <Typography variant="h5" component="h2" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>

        {typeof itemCount === "number" && itemCount > 0 && (
          <Chip
            label={itemCount}
            size="small"
            variant="outlined"
            sx={{ minWidth: "auto", height: 24, fontWeight: 500 }}
          />
        )}

        {error && !isLoading && (
          <Tooltip title={error}>
            <ErrorIcon color="error" fontSize="small" />
          </Tooltip>
        )}
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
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
          // Prevent toggle when clicking expand/collapse if onAdd is also present,
          // as the main Box onClick handles toggle.
          // This is to avoid double toggle if the icon button itself is clicked.
          // However, the main Box onClick={onToggle} should be sufficient.
          // Let's ensure the expand/collapse button itself doesn't interfere with the main click area's toggle.
          // The stopPropagation on handleAddClick is the more critical one.
        >
          {isExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
        </IconButton>
      </Box>
    </Box>
  );
};

export default SectionHeader;
