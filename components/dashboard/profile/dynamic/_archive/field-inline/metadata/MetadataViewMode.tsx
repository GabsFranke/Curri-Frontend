/**
 * MetadataViewMode Component (Refactored)
 *
 * Simplified, working version with proper new field handling.
 * Key changes:
 * - All changes update local state immediately
 * - Parent onChange is called for ALL changes (no optimistic UI complexity)
 * - Simpler, more predictable behavior
 * - Proper support for nested editing
 */

"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Box,
  Typography,
  Chip,
  Stack,
  IconButton,
  alpha,
  TextField,
  Button,
  Tooltip,
} from "@mui/material";
import {
  ExpandMore as ExpandIcon,
  ChevronRight as CollapseIcon,
  DataObject as ObjectIcon,
  DataArray as ArrayIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Check as CheckIcon,
  Close as CloseIcon,
} from "@mui/icons-material";
import {
  AddFieldTypeMenu,
  type FieldType,
  getDefaultValueForType,
} from "./AddFieldTypeMenu";

interface MetadataViewModeProps {
  value: Record<string, unknown>;
  compact?: boolean;
  onChange?: (value: Record<string, unknown>) => void;
  readOnly?: boolean;
}

export const MetadataViewMode: React.FC<MetadataViewModeProps> = ({
  value,
  compact = false,
  onChange,
  readOnly = false,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [addFieldMenuAnchor, setAddFieldMenuAnchor] =
    useState<null | HTMLElement>(null);

  const safeValue = useMemo(() => value || {}, [value]);
  const entries = Object.entries(safeValue);
  const isEmpty = entries.length === 0;

  const handleAddFieldClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setAddFieldMenuAnchor(e.currentTarget);
  };

  const handleAddFieldWithType = useCallback((type: FieldType) => {
    if (!onChange) return;

    const newKey = `field_${Object.keys(safeValue).length + 1}`;
    const defaultValue = getDefaultValueForType(type);

    onChange({ ...safeValue, [newKey]: defaultValue });
  }, [onChange, safeValue]);

  const handleUpdateField = useCallback((
    oldKey: string,
    newKey: string,
    newValue: unknown
  ) => {
    if (!onChange) return;

    const updated = { ...safeValue };
    if (oldKey !== newKey && oldKey in updated) {
      delete updated[oldKey];
    }
    updated[newKey] = newValue;
    onChange(updated);
  }, [onChange, safeValue]);

  const handleDeleteField = useCallback((key: string) => {
    if (!onChange) return;

    const updated = { ...safeValue };
    delete updated[key];
    onChange(updated);
  }, [onChange, safeValue]);

  if (isEmpty) {
    return (
      <>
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
            No additional information yet
          </Typography>
          {!readOnly && onChange && (
            <Button
              size="small"
              startIcon={<AddIcon />}
              onClick={handleAddFieldClick}
              variant="outlined"
              sx={{ fontSize: "0.75rem" }}
            >
              Add Field
            </Button>
          )}
        </Box>
        
        {/* Add Field Type Selection Menu */}
        <AddFieldTypeMenu
          anchorEl={addFieldMenuAnchor}
          open={Boolean(addFieldMenuAnchor)}
          onClose={() => setAddFieldMenuAnchor(null)}
          onSelectType={handleAddFieldWithType}
        />
      </>
    );
  }

  const visibleEntries =
    compact && !expanded ? entries.slice(0, 3) : entries;
  const hasMore = compact && entries.length > 3;

  return (
    <Box>
      <Stack spacing={0.5}>
        {visibleEntries.map(([key, val]) => {
          const handleUpdate = (newKey: string, newValue: unknown) =>
            handleUpdateField(key, newKey, newValue);
          const handleDelete = () => handleDeleteField(key);
          
          return (
            <MetadataEntry
              key={key}
              entryKey={key}
              value={val}
              depth={0}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
              readOnly={readOnly}
            />
          );
        })}
      </Stack>

      {!readOnly && onChange && (
        <Box sx={{ mt: 1 }}>
          <Button
            size="small"
            startIcon={<AddIcon />}
            onClick={handleAddFieldClick}
            variant="text"
            sx={{ fontSize: "0.75rem" }}
          >
            Add Field
          </Button>
        </Box>
      )}

      {hasMore && (
        <Box sx={{ display: "flex", justifyContent: "flex-start", mt: 1 }}>
          <Chip
            size="small"
            label={expanded ? "Show less" : `Show ${entries.length - 3} more`}
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(!expanded);
            }}
            icon={expanded ? <ExpandIcon /> : <CollapseIcon />}
            sx={{ fontSize: "0.75rem" }}
          />
        </Box>
      )}

      {/* Add Field Type Selection Menu */}
      <AddFieldTypeMenu
        anchorEl={addFieldMenuAnchor}
        open={Boolean(addFieldMenuAnchor)}
        onClose={() => setAddFieldMenuAnchor(null)}
        onSelectType={handleAddFieldWithType}
      />
    </Box>
  );
};

/**
 * MetadataEntry Component
 *
 * Renders a single key-value pair with recursive support for nested structures.
 * Memoized to prevent unnecessary re-renders.
 */
interface MetadataEntryProps {
  entryKey: string;
  value: unknown;
  depth: number;
  onUpdate?: (newKey: string, newValue: unknown) => void;
  onDelete?: () => void;
  readOnly?: boolean;
  isArrayItem?: boolean;
}

const MetadataEntry: React.FC<MetadataEntryProps> = React.memo(function MetadataEntry({
  entryKey,
  value,
  depth,
  onUpdate,
  onDelete,
  readOnly = false,
  isArrayItem = false,
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isEditingKey, setIsEditingKey] = useState(false);
  const [isEditingValue, setIsEditingValue] = useState(false);
  const [editKey, setEditKey] = useState(entryKey);
  const [editValue, setEditValue] = useState(formatSimpleValue(value));
  const [addFieldMenuAnchor, setAddFieldMenuAnchor] =
    useState<null | HTMLElement>(null);

  // Sync edit values when props change
  useEffect(() => {
    setEditKey(entryKey);
    setEditValue(formatSimpleValue(value));
  }, [entryKey, value]);

  const isObject =
    value !== null && typeof value === "object" && !Array.isArray(value);
  const isArray = Array.isArray(value);
  const isComplex = isObject || isArray;

  const handleSaveKey = () => {
    if (editKey !== entryKey && onUpdate) {
      onUpdate(editKey, value);
    }
    setIsEditingKey(false);
  };

  const handleSaveValue = () => {
    if (!onUpdate) return;

    let parsedValue: unknown = editValue;
    if (editValue.startsWith("{") || editValue.startsWith("[")) {
      try {
        parsedValue = JSON.parse(editValue);
      } catch {
        // Keep as string if not valid JSON
      }
    } else if (editValue === "true" || editValue === "false") {
      parsedValue = editValue === "true";
    } else if (!isNaN(Number(editValue)) && editValue !== "") {
      parsedValue = Number(editValue);
    }

    onUpdate(entryKey, parsedValue);
    setIsEditingValue(false);
  };

  const handleCancelKey = () => {
    setEditKey(entryKey);
    setIsEditingKey(false);
  };

  const handleCancelValue = () => {
    setEditValue(formatSimpleValue(value));
    setIsEditingValue(false);
  };

  // Render simple value
  if (!isComplex) {
    return (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.5,
          py: 0.5,
          px: 1,
          borderRadius: 0.5,
          borderLeft: depth > 0 ? "3px solid" : "none",
          borderLeftColor: (theme) => alpha(theme.palette.primary.main, 0.5),
          transition: "background-color 0.15s ease-in-out",
          "&:hover": {
            bgcolor: (theme) => alpha(theme.palette.action.hover, 0.08),
          },
          "&:hover .action-buttons": {
            opacity: 1,
          },
        }}
      >
        {/* Key - hide for array items */}
        {!isArrayItem && (
          <>
            {isEditingKey ? (
              <TextField
                size="small"
                value={editKey}
                onChange={(e) => setEditKey(e.target.value)}
                onBlur={handleCancelKey}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSaveKey();
                  }
                  if (e.key === "Escape") {
                    e.preventDefault();
                    handleCancelKey();
                  }
                  e.stopPropagation();
                }}
                onClick={(e) => e.stopPropagation()}
                autoFocus
                placeholder="Press Enter to save"
                sx={{
                  minWidth: 100,
                  maxWidth: 150,
                  "& .MuiInputBase-root": { height: 28 },
                  "& .MuiInputBase-input": {
                    fontFamily: "monospace",
                    fontSize: "0.75rem",
                    py: 0.25,
                  },
                }}
              />
            ) : (
              <Typography
                variant="caption"
                onClick={(e) => {
                  if (!readOnly) {
                    e.stopPropagation();
                    setIsEditingKey(true);
                  }
                }}
                sx={{
                  fontWeight: 600,
                  color: "text.secondary",
                  minWidth: 100,
                  maxWidth: 150,
                  flexShrink: 0,
                  fontFamily: "monospace",
                  fontSize: "0.75rem",
                  wordBreak: "break-word",
                  cursor: readOnly ? "default" : "pointer",
                  "&:hover": !readOnly
                    ? {
                        color: "primary.main",
                        textDecoration: "underline",
                      }
                    : {},
                }}
              >
                {entryKey}:
              </Typography>
            )}
          </>
        )}

        {/* Value */}
        {isEditingValue ? (
          <>
            <TextField
              size="small"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onBlur={handleCancelValue}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSaveValue();
                }
                if (e.key === "Escape") {
                  e.preventDefault();
                  handleCancelValue();
                }
                e.stopPropagation();
              }}
              onClick={(e) => e.stopPropagation()}
              autoFocus
              fullWidth
              placeholder="Press Enter to save, Esc to cancel"
              sx={{
                flex: 1,
                "& .MuiInputBase-root": { height: 28 },
                "& .MuiInputBase-input": {
                  fontSize: "0.75rem",
                  py: 0.25,
                },
              }}
            />
            <Box sx={{ display: "flex", gap: 0.25 }}>
              <Tooltip title="Save (Enter)">
                <IconButton
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSaveValue();
                  }}
                  color="success"
                  sx={{ width: 24, height: 24, p: 0.25 }}
                >
                  <CheckIcon sx={{ fontSize: 14 }} />
                </IconButton>
              </Tooltip>
              <Tooltip title="Cancel (Esc)">
                <IconButton
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCancelValue();
                  }}
                  color="error"
                  sx={{ width: 24, height: 24, p: 0.25 }}
                >
                  <CloseIcon sx={{ fontSize: 14 }} />
                </IconButton>
              </Tooltip>
            </Box>
          </>
        ) : (
          <Typography
            variant="body2"
            onClick={(e) => {
              if (!readOnly) {
                e.stopPropagation();
                setIsEditingValue(true);
              }
            }}
            sx={{
              flex: 1,
              wordBreak: "break-word",
              fontSize: "0.8rem",
              color: getValueColor(value),
              fontFamily: typeof value === "string" ? "inherit" : "monospace",
              cursor: readOnly ? "default" : "pointer",
              "&:hover": !readOnly
                ? {
                    bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
                    borderRadius: 0.5,
                    px: 0.5,
                  }
                : {},
            }}
          >
            {formatSimpleValue(value)}
          </Typography>
        )}

        {/* Action Buttons */}
        {!readOnly && onDelete && (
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
                  setIsEditingValue(true);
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
                  onDelete();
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
  }

  // Render complex value (object or array)
  const childEntries = isArray
    ? (value as unknown[]).map((item, index) => [String(index), item] as const)
    : Object.entries(value as Record<string, unknown>);

  const itemCount = childEntries.length;
  const typeLabel = isArray ? "array" : "object";
  const TypeIcon = isArray ? ArrayIcon : ObjectIcon;
  const isArrayContext = isArray;
  
  // Check if array contains only simple values (strings, numbers, booleans)
  const isSimpleArray = isArray && (value as unknown[]).every(
    item => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean'
  );

  const handleUpdateChild = (
    childKey: string,
    newKey: string,
    newValue: unknown
  ) => {
    if (!onUpdate) return;

    if (isArray) {
      const newArray = [...(value as unknown[])];
      newArray[parseInt(childKey)] = newValue;
      onUpdate(entryKey, newArray);
    } else {
      const newObj = { ...(value as Record<string, unknown>) };
      if (childKey !== newKey) {
        delete newObj[childKey];
      }
      newObj[newKey] = newValue;
      onUpdate(entryKey, newObj);
    }
  };

  const handleDeleteChild = (childKey: string) => {
    if (!onUpdate) return;

    if (isArray) {
      const newArray = [...(value as unknown[])];
      newArray.splice(parseInt(childKey), 1);
      onUpdate(entryKey, newArray);
    } else {
      const newObj = { ...(value as Record<string, unknown>) };
      delete newObj[childKey];
      onUpdate(entryKey, newObj);
    }
  };

  const handleAddNestedField = (type: FieldType) => {
    if (!onUpdate) return;

    const defaultValue = getDefaultValueForType(type);

    if (isArray) {
      const newArray = [...(value as unknown[]), defaultValue];
      onUpdate(entryKey, newArray);
      setIsExpanded(true);
    } else {
      const existingKeys = Object.keys(value as Record<string, unknown>);
      const newKey = `field_${existingKeys.length + 1}`;
      const newObj = { ...(value as Record<string, unknown>), [newKey]: defaultValue };
      onUpdate(entryKey, newObj);
      setIsExpanded(true);
    }
  };

  return (
    <Box>
      {/* Header with expand/collapse */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 0.5,
          py: 0.5,
          px: 1,
          borderRadius: 0.5,
          borderLeft: depth > 0 ? "3px solid" : "none",
          borderLeftColor: (theme) => alpha(theme.palette.text.secondary, 0.5),
          cursor: "pointer",
          transition: "background-color 0.15s ease-in-out",
          "&:hover": {
            bgcolor: (theme) => alpha(theme.palette.action.hover, 0.08),
          },
          "&:hover .action-buttons": {
            opacity: 1,
          },
        }}
        onClick={(e) => {
          e.stopPropagation();
          setIsExpanded(!isExpanded);
        }}
      >
        <IconButton
          size="small"
          onClick={(e) => {
            e.stopPropagation();
            setIsExpanded(!isExpanded);
          }}
          sx={{
            p: 0,
            width: 20,
            height: 20,
            transition: "transform 0.2s",
            transform: isExpanded ? "rotate(90deg)" : "rotate(0deg)",
          }}
        >
          <CollapseIcon sx={{ fontSize: "1rem" }} />
        </IconButton>

        <TypeIcon sx={{ fontSize: "1rem", color: "text.secondary" }} />

        <Typography
          variant="caption"
          sx={{
            fontWeight: 600,
            color: "text.secondary",
            fontFamily: "monospace",
            fontSize: "0.75rem",
          }}
        >
          {entryKey}
        </Typography>

        <Chip
          label={`${itemCount} ${itemCount === 1 ? "item" : "items"}`}
          size="small"
          variant="outlined"
          sx={{
            height: 18,
            fontSize: "0.65rem",
            "& .MuiChip-label": { px: 0.75, py: 0 },
          }}
        />

        <Typography
          variant="caption"
          sx={{
            color: "text.disabled",
            fontSize: "0.7rem",
            fontStyle: "italic",
            flex: 1,
          }}
        >
          {typeLabel}
        </Typography>

        {/* Action Buttons for Complex Types */}
        {!readOnly && (onDelete || onUpdate) && (
          <Box
            className="action-buttons"
            sx={{
              display: "flex",
              gap: 0.25,
              opacity: 0,
              transition: "opacity 0.15s",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {onUpdate && (
              <Tooltip title={`Add ${isArray ? "item" : "field"}`}>
                <IconButton
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    setAddFieldMenuAnchor(e.currentTarget);
                  }}
                  sx={{ width: 24, height: 24, p: 0.25 }}
                >
                  <AddIcon sx={{ fontSize: 14 }} />
                </IconButton>
              </Tooltip>
            )}
            {onDelete && (
              <Tooltip title={`Delete ${typeLabel}`}>
                <IconButton
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete();
                  }}
                  sx={{ width: 24, height: 24, p: 0.25 }}
                >
                  <DeleteIcon sx={{ fontSize: 14 }} />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        )}
      </Box>

      {/* Nested content */}
      {isExpanded && (
        <Box sx={{ mt: 0.5, pl: 2 }}>
          {itemCount === 0 ? (
            <Box
              sx={{
                py: 1,
                px: 1.5,
                borderRadius: 1,
                border: "1px dashed",
                borderColor: "divider",
                textAlign: "center",
              }}
            >
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ fontSize: "0.75rem", mb: 0.5, display: "block" }}
              >
                Empty {typeLabel}
              </Typography>
              {!readOnly && onUpdate && (
                <Button
                  size="small"
                  startIcon={<AddIcon />}
                  onClick={(e) => {
                    e.stopPropagation();
                    setAddFieldMenuAnchor(e.currentTarget);
                  }}
                  variant="outlined"
                  sx={{ fontSize: "0.7rem", py: 0.25 }}
                >
                  Add {isArray ? "Item" : "Field"}
                </Button>
              )}
            </Box>
          ) : isSimpleArray ? (
            // Render simple arrays as grid
            <Box sx={{ mt: 0.5 }}>
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
                  gap: 0.75,
                }}
              >
                {childEntries.map(([key, val]) => (
                  <EditableArrayItem
                    key={key}
                    value={val}
                    onUpdate={(newValue) => handleUpdateChild(key, key, newValue)}
                    onDelete={() => handleDeleteChild(key)}
                    readOnly={readOnly}
                    depth={depth}
                  />
                ))}
              </Box>
              {!readOnly && onUpdate && (
                <Box sx={{ mt: 1 }}>
                  <Button
                    size="small"
                    startIcon={<AddIcon />}
                    onClick={(e) => {
                      e.stopPropagation();
                      setAddFieldMenuAnchor(e.currentTarget);
                    }}
                    variant="text"
                    sx={{ fontSize: "0.7rem", py: 0.25 }}
                  >
                    Add Item
                  </Button>
                </Box>
              )}
            </Box>
          ) : (
            <Stack spacing={0.5}>
              {childEntries.map(([key, val]) => (
                <MetadataEntry
                  key={key}
                  entryKey={key}
                  value={val}
                  depth={depth + 1}
                  onUpdate={(newKey, newValue) =>
                    handleUpdateChild(key, newKey, newValue)
                  }
                  onDelete={() => handleDeleteChild(key)}
                  readOnly={readOnly}
                  isArrayItem={isArrayContext}
                />
              ))}
            </Stack>
          )}
        </Box>
      )}

      {/* Add Nested Field Type Selection Menu */}
      <AddFieldTypeMenu
        anchorEl={addFieldMenuAnchor}
        open={Boolean(addFieldMenuAnchor)}
        onClose={() => setAddFieldMenuAnchor(null)}
        onSelectType={handleAddNestedField}
        isArray={isArray}
      />
    </Box>
  );
}, (prevProps, nextProps) => {
  // Custom comparison function for React.memo
  // Only re-render if key, value, readOnly, or isArrayItem changes
  return (
    prevProps.entryKey === nextProps.entryKey &&
    prevProps.value === nextProps.value &&
    prevProps.depth === nextProps.depth &&
    prevProps.readOnly === nextProps.readOnly &&
    prevProps.isArrayItem === nextProps.isArrayItem
  );
});

/**
 * Format a simple (non-object, non-array) value for display
 */
function formatSimpleValue(val: unknown): string {
  if (val === null) return "null";
  if (val === undefined) return "undefined";
  if (typeof val === "boolean") return val ? "true" : "false";
  if (typeof val === "string") return val;
  if (typeof val === "number") return val.toLocaleString();
  return String(val);
}

/**
 * Get color for value based on type
 */
function getValueColor(val: unknown): string {
  if (val === null || val === undefined) return "text.disabled";
  if (typeof val === "boolean") return val ? "success.main" : "error.main";
  if (typeof val === "number") return "info.main";
  if (typeof val === "string") return "text.primary";
  return "text.secondary";
}

/**
 * EditableArrayItem Component
 * 
 * An inline-editable array item that matches the metadata style
 */
interface EditableArrayItemProps {
  value: unknown;
  onUpdate: (newValue: unknown) => void;
  onDelete: () => void;
  readOnly?: boolean;
  depth: number;
}

const EditableArrayItem: React.FC<EditableArrayItemProps> = ({
  value,
  onUpdate,
  onDelete,
  readOnly = false,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(formatSimpleValue(value));

  useEffect(() => {
    setEditValue(formatSimpleValue(value));
  }, [value]);

  const handleSave = () => {
    if (editValue.trim() === "") {
      // If empty, delete the item
      onDelete();
      return;
    }

    // Parse the value
    let parsedValue: unknown = editValue;
    if (editValue === "true" || editValue === "false") {
      parsedValue = editValue === "true";
    } else if (!isNaN(Number(editValue)) && editValue !== "") {
      parsedValue = Number(editValue);
    }

    onUpdate(parsedValue);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditValue(formatSimpleValue(value));
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      handleSave();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      handleCancel();
    }
  };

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
          borderLeft: "3px solid",
          borderLeftColor: (theme) => alpha(theme.palette.primary.main, 0.5),
          bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <TextField
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleCancel}
          autoFocus
          size="small"
          variant="standard"
          fullWidth
          inputProps={{
            onFocus: (e: React.FocusEvent<HTMLInputElement>) => {
              e.target.select();
            },
          }}
          sx={{
            flex: 1,
            "& .MuiInputBase-root": {
              fontSize: "0.8rem",
              "&:before, &:after": {
                display: "none",
              },
            },
            "& .MuiInputBase-input": {
              p: 0,
            },
          }}
        />
        <Tooltip title="Save (Enter)">
          <IconButton
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              handleSave();
            }}
            sx={{ width: 24, height: 24, p: 0.25 }}
          >
            <CheckIcon sx={{ fontSize: 14, color: "success.main" }} />
          </IconButton>
        </Tooltip>
        <Tooltip title="Cancel (Esc)">
          <IconButton
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              handleCancel();
            }}
            sx={{ width: 24, height: 24, p: 0.25 }}
          >
            <CloseIcon sx={{ fontSize: 14, color: "error.main" }} />
          </IconButton>
        </Tooltip>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 0.5,
        py: 0.5,
        px: 1,
        borderRadius: 0.5,
        borderLeft: "3px solid",
        borderLeftColor: (theme) => alpha(theme.palette.primary.main, 0.5),
        transition: "background-color 0.15s ease-in-out",
        cursor: readOnly ? "default" : "pointer",
        "&:hover": !readOnly ? {
          bgcolor: (theme) => alpha(theme.palette.action.hover, 0.08),
        } : {},
        "&:hover .action-buttons": {
          opacity: 1,
        },
      }}
      onClick={(e) => {
        if (!readOnly) {
          e.stopPropagation();
          setIsEditing(true);
        }
      }}
    >
      <Typography
        variant="body2"
        sx={{
          flex: 1,
          wordBreak: "break-word",
          fontSize: "0.8rem",
          color: getValueColor(value),
          fontFamily: typeof value === "string" ? "inherit" : "monospace",
        }}
      >
        {formatSimpleValue(value)}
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
                setIsEditing(true);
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
                onDelete();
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
};
