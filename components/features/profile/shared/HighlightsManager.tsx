"use client";

import React, { useState, useEffect } from "react";
import { useTheme } from "@mui/material/styles";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Stack from "@mui/material/Stack";

// Icons
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import FiberManualRecordIcon from "@mui/icons-material/FiberManualRecord"; // Default bullet icon

interface HighlightsManagerProps {
  highlights: string[] | null | undefined;
  viewOnly?: boolean;
  onHighlightsChange?: (updatedHighlights: string[]) => void;
  addButtonLabel?: string;
  maxHighlights?: number;
  disabled?: boolean;
  emptyStateMessage?: string;
  listItemIcon?: React.ReactElement;
  tooltipText?: string;
}

const HighlightsManager: React.FC<HighlightsManagerProps> = ({
  highlights,
  viewOnly = false,
  onHighlightsChange,
  addButtonLabel = "Add",
  maxHighlights,
  disabled = false,
  emptyStateMessage = "No highlights have been added yet.",
  listItemIcon = <FiberManualRecordIcon sx={{ fontSize: "0.6rem" }} />,
  tooltipText,
}) => {
  const [currentHighlightInput, setCurrentHighlightInput] = useState("");
  const [internalHighlights, setInternalHighlights] = useState<string[]>([]);
  const theme = useTheme();

  useEffect(() => {
    setInternalHighlights(highlights || []);
  }, [highlights]);

  const handleAddHighlight = () => {
    if (currentHighlightInput.trim() === "") return;
    if (maxHighlights && internalHighlights.length >= maxHighlights) {
      return;
    }
    const newHighlights = [...internalHighlights, currentHighlightInput.trim()];
    setInternalHighlights(newHighlights);
    if (onHighlightsChange) {
      onHighlightsChange(newHighlights);
    }
    setCurrentHighlightInput("");
  };

  const handleRemoveHighlight = (indexToRemove: number) => {
    const newHighlights = internalHighlights.filter(
      (_, index) => index !== indexToRemove
    );
    setInternalHighlights(newHighlights);
    if (onHighlightsChange) {
      onHighlightsChange(newHighlights);
    }
  };

  if (viewOnly || !onHighlightsChange) {
    if (!internalHighlights || internalHighlights.length === 0) {
      return emptyStateMessage ? (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {emptyStateMessage}
        </Typography>
      ) : null;
    }
    return (
      <List
        dense
        disablePadding
        sx={{ pl: theme.spacing(1), pt: theme.spacing(0.5) }}
      >
        {internalHighlights.map((highlight, index) => (
          <ListItem key={index} disableGutters sx={{ py: theme.spacing(0.25) }}>
            <ListItemIcon
              sx={{
                minWidth: "auto",
                mr: theme.spacing(1),
                color: "primary.main",
              }}
            >
              {React.cloneElement(listItemIcon, { fontSize: "inherit" })}
            </ListItemIcon>
            <ListItemText
              primary={highlight}
              primaryTypographyProps={{ variant: "body2" }}
            />
          </ListItem>
        ))}
      </List>
    );
  }

  // Edit Mode
  return (
    <Box>
      {internalHighlights.length > 0 && (
        <List dense disablePadding sx={{ mb: theme.spacing(1) }}>
          {internalHighlights.map((highlight, index) => (
            <ListItem
              key={index}
              disableGutters
              secondaryAction={
                <IconButton
                  edge="end"
                  aria-label="delete highlight"
                  onClick={() => handleRemoveHighlight(index)}
                  disabled={disabled}
                  size="small"
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              }
              sx={{
                py: theme.spacing(0.5),
                "&:hover": { bgcolor: "action.hover" },
                borderRadius: 1,
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: "auto",
                  mr: theme.spacing(1),
                  color: "primary.main",
                }}
              >
                {React.cloneElement(listItemIcon, { fontSize: "inherit" })}
              </ListItemIcon>
              <ListItemText
                primary={highlight}
                primaryTypographyProps={{ variant: "body2" }}
              />
            </ListItem>
          ))}
        </List>
      )}
      <Stack direction="row" spacing={1} alignItems="center">
        <TextField
          label="New highlight" // Fixed label as per plan
          value={currentHighlightInput}
          onChange={(e) => setCurrentHighlightInput(e.target.value)}
          onKeyPress={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAddHighlight();
            }
          }}
          size="small"
          variant="outlined"
          fullWidth
          disabled={
            disabled ||
            (maxHighlights ? internalHighlights.length >= maxHighlights : false)
          }
          sx={{
            "& .MuiOutlinedInput-root": {
              borderRadius: theme.shape.borderRadius,
            },
          }}
        />
        {tooltipText ? (
          <Tooltip title={tooltipText} placement="top">
            <span>
              {" "}
              {/* Tooltip needs a DOM element child if Button is disabled */}
              <Button
                onClick={handleAddHighlight}
                variant="contained"
                size="small"
                startIcon={<AddIcon />}
                disabled={
                  disabled ||
                  !currentHighlightInput.trim() ||
                  (maxHighlights
                    ? internalHighlights.length >= maxHighlights
                    : false)
                }
                sx={{ flexShrink: 0, borderRadius: theme.shape.borderRadius }}
              >
                {addButtonLabel}
              </Button>
            </span>
          </Tooltip>
        ) : (
          <Button
            onClick={handleAddHighlight}
            variant="contained"
            size="small"
            startIcon={<AddIcon />}
            disabled={
              disabled ||
              !currentHighlightInput.trim() ||
              (maxHighlights
                ? internalHighlights.length >= maxHighlights
                : false)
            }
            sx={{ flexShrink: 0, borderRadius: theme.shape.borderRadius }}
          >
            {addButtonLabel}
          </Button>
        )}
      </Stack>
    </Box>
  );
};

export default HighlightsManager;
