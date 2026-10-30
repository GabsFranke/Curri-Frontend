/**
 * HighlightsViewMode Component
 *
 * Inline-editable highlights list similar to MetadataViewMode.
 * Key features:
 * - Click to edit individual highlights
 * - Add new highlights inline
 * - Delete highlights
 * - Compact display with expand/collapse
 */

"use client";

import React, { useState, useCallback, useMemo } from "react";
import {
  Box,
  Typography,
  Chip,
  Stack,
  IconButton,
  TextField,
  Button,
  Tooltip,
  alpha,
} from "@mui/material";
import {
  ExpandMore as ExpandIcon,
  ChevronRight as CollapseIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Check as CheckIcon,
  Close as CloseIcon,
  FiberManualRecord as BulletIcon,
} from "@mui/icons-material";

// ==================== SUB-COMPONENTS ====================

interface HighlightItemProps {
  item: string;
  index: number;
  isEditing: boolean;
  readOnly: boolean;
  onStartEdit: (index: number, item: string) => void;
  onDelete: (index: number) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  editValue: string;
  setEditValue: (value: string) => void;
}

const HighlightItem = React.memo<HighlightItemProps>(({
  item,
  index,
  isEditing,
  readOnly,
  onStartEdit,
  onDelete,
  onSaveEdit,
  onCancelEdit,
  editValue,
  setEditValue,
}) => {
  if (isEditing) {
    return (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.5,
          py: 0.5,
          px: 1,
          borderRadius: 0.5,
          bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
        }}
      >
        <TextField
          size="small"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onBlur={onCancelEdit}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onSaveEdit();
            }
            if (e.key === "Escape") {
              e.preventDefault();
              onCancelEdit();
            }
            e.stopPropagation();
          }}
          onClick={(e) => e.stopPropagation()}
          autoFocus
          fullWidth
          placeholder="Press Enter to save, Esc to cancel"
          sx={{
            flex: 1,
            "& .MuiInputBase-root": { height: 32 },
            "& .MuiInputBase-input": {
              fontSize: "0.875rem",
              py: 0.5,
            },
          }}
        />
        <Box sx={{ display: "flex", gap: 0.25 }}>
          <Tooltip title="Save (Enter)">
            <IconButton
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                onSaveEdit();
              }}
              color="success"
              sx={{ width: 28, height: 28, p: 0.25 }}
            >
              <CheckIcon sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Cancel (Esc)">
            <IconButton
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                onCancelEdit();
              }}
              color="error"
              sx={{ width: 28, height: 28, p: 0.25 }}
            >
              <CloseIcon sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        py: 0.5,
        px: 1,
        borderRadius: 0.5,
        transition: "background-color 0.15s ease-in-out",
        "&:hover": {
          bgcolor: (theme) => alpha(theme.palette.action.hover, 0.08),
        },
        "&:hover .action-buttons": {
          opacity: 1,
        },
      }}
    >
      <BulletIcon
        sx={{
          fontSize: "0.5rem",
          color: "primary.main",
          flexShrink: 0,
        }}
      />
      <Typography
        variant="body2"
        onClick={(e) => {
          if (!readOnly) {
            e.stopPropagation();
            onStartEdit(index, item);
          }
        }}
        sx={{
          flex: 1,
          wordBreak: "break-word",
          fontSize: "0.875rem",
          cursor: readOnly ? "default" : "pointer",
          "&:hover": !readOnly
            ? {
                bgcolor: (theme) =>
                  alpha(theme.palette.primary.main, 0.08),
                borderRadius: 0.5,
                px: 0.5,
              }
            : {},
        }}
      >
        {item}
      </Typography>

      {!readOnly && (
        <Box
          className="action-buttons"
          sx={{
            display: "flex",
            gap: 0.25,
            opacity: 0,
            transition: "opacity 0.15s",
          }}
        >
          <Tooltip title="Edit">
            <IconButton
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                onStartEdit(index, item);
              }}
              sx={{ width: 24, height: 24, p: 0.25 }}
            >
              <EditIcon sx={{ fontSize: 14 }} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(index);
              }}
              sx={{ width: 24, height: 24, p: 0.25 }}
            >
              <DeleteIcon sx={{ fontSize: 14 }} />
            </IconButton>
          </Tooltip>
        </Box>
      )}
    </Box>
  );
});

HighlightItem.displayName = "HighlightItem";

// ==================== MAIN COMPONENT ====================

interface HighlightsViewModeProps {
  value: string[];
  compact?: boolean;
  onChange?: (value: string[]) => void;
  readOnly?: boolean;
}

export const HighlightsViewMode: React.FC<HighlightsViewModeProps> = ({
  value,
  compact = false,
  onChange,
  readOnly = false,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editValue, setEditValue] = useState("");
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newValue, setNewValue] = useState("");

  const safeValue = useMemo(() => value || [], [value]);
  const isEmpty = safeValue.length === 0;

  const handleStartEdit = useCallback((index: number, currentValue: string) => {
    setEditingIndex(index);
    setEditValue(currentValue);
  }, []);

  const handleSaveEdit = useCallback(() => {
    if (!onChange || editingIndex === null) return;

    const trimmed = editValue.trim();
    if (!trimmed) {
      // If empty, delete the item
      const updated = safeValue.filter((_, i) => i !== editingIndex);
      onChange(updated);
    } else {
      const updated = [...safeValue];
      updated[editingIndex] = trimmed;
      onChange(updated);
    }
    setEditingIndex(null);
    setEditValue("");
  }, [onChange, editingIndex, editValue, safeValue]);

  const handleCancelEdit = useCallback(() => {
    setEditingIndex(null);
    setEditValue("");
  }, []);

  const handleDelete = useCallback((index: number) => {
    if (!onChange) return;
    const updated = safeValue.filter((_, i) => i !== index);
    onChange(updated);
  }, [onChange, safeValue]);

  const handleStartAddNew = useCallback(() => {
    setIsAddingNew(true);
    setNewValue("");
  }, []);

  const handleSaveNew = useCallback(() => {
    if (!onChange) return;

    const trimmed = newValue.trim();
    if (!trimmed) {
      setIsAddingNew(false);
      setNewValue("");
      return;
    }

    const updated = [...safeValue, trimmed];
    onChange(updated);
    setIsAddingNew(false);
    setNewValue("");
  }, [onChange, newValue, safeValue]);

  const handleCancelNew = useCallback(() => {
    setIsAddingNew(false);
    setNewValue("");
  }, []);

  if (isEmpty && !isAddingNew) {
    return (
      <Box
        sx={{
          py: 1.5,
          px: 1.5,
          borderRadius: 1,
          border: "1px dashed",
          borderColor: "divider",
          textAlign: "center",
        }}
      >
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ fontSize: "0.875rem", mb: 1 }}
        >
          No highlights yet
        </Typography>
        {!readOnly && onChange && (
          <Button
            size="small"
            startIcon={<AddIcon />}
            onClick={handleStartAddNew}
            variant="outlined"
            sx={{ fontSize: "0.75rem" }}
          >
            Add Highlight
          </Button>
        )}
      </Box>
    );
  }

  const visibleItems = compact && !expanded ? safeValue.slice(0, 3) : safeValue;
  const hasMore = compact && safeValue.length > 3;

  return (
    <Box>
      <Stack spacing={0.5}>
        {visibleItems.map((item, index) => (
          <HighlightItem
            key={index}
            item={item}
            index={index}
            isEditing={editingIndex === index}
            readOnly={readOnly}
            onStartEdit={handleStartEdit}
            onDelete={handleDelete}
            onSaveEdit={handleSaveEdit}
            onCancelEdit={handleCancelEdit}
            editValue={editValue}
            setEditValue={setEditValue}
          />
        ))}

        {/* Add New Highlight Input */}
        {isAddingNew && (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 0.5,
              py: 0.5,
              px: 1,
              borderRadius: 0.5,
              bgcolor: (theme) => alpha(theme.palette.success.main, 0.08),
            }}
          >
            <BulletIcon
              sx={{
                fontSize: "0.5rem",
                color: "success.main",
                flexShrink: 0,
              }}
            />
            <TextField
              size="small"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
              onBlur={handleCancelNew}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSaveNew();
                }
                if (e.key === "Escape") {
                  e.preventDefault();
                  handleCancelNew();
                }
                e.stopPropagation();
              }}
              onClick={(e) => e.stopPropagation()}
              autoFocus
              fullWidth
              placeholder="Press Enter to add, Esc to cancel"
              sx={{
                flex: 1,
                "& .MuiInputBase-root": { height: 32 },
                "& .MuiInputBase-input": {
                  fontSize: "0.875rem",
                  py: 0.5,
                },
              }}
            />
            <Box sx={{ display: "flex", gap: 0.25 }}>
              <Tooltip title="Add (Enter)">
                <IconButton
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSaveNew();
                  }}
                  color="success"
                  sx={{ width: 28, height: 28, p: 0.25 }}
                >
                  <CheckIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Tooltip>
              <Tooltip title="Cancel (Esc)">
                <IconButton
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCancelNew();
                  }}
                  color="error"
                  sx={{ width: 28, height: 28, p: 0.25 }}
                >
                  <CloseIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </Tooltip>
            </Box>
          </Box>
        )}
      </Stack>

      {!readOnly && onChange && !isAddingNew && (
        <Box sx={{ mt: 1 }}>
          <Button
            size="small"
            startIcon={<AddIcon />}
            onClick={handleStartAddNew}
            variant="text"
            sx={{ fontSize: "0.75rem" }}
          >
            Add Highlight
          </Button>
        </Box>
      )}

      {hasMore && (
        <Box sx={{ display: "flex", justifyContent: "flex-start", mt: 1 }}>
          <Chip
            size="small"
            label={
              expanded ? "Show less" : `Show ${safeValue.length - 3} more`
            }
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
            icon={expanded ? <ExpandIcon /> : <CollapseIcon />}
            sx={{ fontSize: "0.75rem" }}
          />
        </Box>
      )}
    </Box>
  );
};

export default React.memo(HighlightsViewMode);
