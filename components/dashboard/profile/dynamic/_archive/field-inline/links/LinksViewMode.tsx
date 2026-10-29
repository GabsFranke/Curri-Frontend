/**
 * LinksViewMode Component
 *
 * Inline-editable links list similar to MetadataViewMode.
 * Key features:
 * - Click to edit individual links (key and value)
 * - Add new links inline
 * - Delete links
 * - URL validation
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
  Link as MuiLink,
} from "@mui/material";
import {
  ExpandMore as ExpandIcon,
  ChevronRight as CollapseIcon,
  Add as AddIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Check as CheckIcon,
  Close as CloseIcon,
  Link as LinkIcon,
  OpenInNew as OpenInNewIcon,
} from "@mui/icons-material";
import { z } from "zod";
import { linkSchema } from "@/lib/validation/schemas/linkSchema";
import { ProfileLink } from "@/store/profileSlices/types";

// ==================== SUB-COMPONENTS ====================

interface LinkItemProps {
  link: ProfileLink;
  index: number;
  isEditing: boolean;
  readOnly: boolean;
  onStartEdit: (index: number, link: ProfileLink) => void;
  onDelete: (index: number) => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  editKey: string;
  editValue: string;
  editError: string | null;
  setEditKey: (key: string) => void;
  setEditValue: (value: string) => void;
  setEditError: (error: string | null) => void;
}

const LinkItem = React.memo<LinkItemProps>(({
  link,
  index,
  isEditing,
  readOnly,
  onStartEdit,
  onDelete,
  onSaveEdit,
  onCancelEdit,
  editKey,
  editValue,
  editError,
  setEditKey,
  setEditValue,
  setEditError,
}) => {
  if (isEditing) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          gap: 0.5,
          py: 0.75,
          px: 1,
          borderRadius: 0.5,
          bgcolor: (theme) => alpha(theme.palette.primary.main, 0.08),
        }}
      >
        <Box sx={{ display: "flex", gap: 0.5, alignItems: "flex-start" }}>
          <TextField
            size="small"
            value={editKey}
            onChange={(e) => setEditKey(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            placeholder="Link name"
            sx={{
              flex: 1,
              "& .MuiInputBase-root": { height: 32 },
              "& .MuiInputBase-input": {
                fontSize: "0.875rem",
                fontWeight: 600,
                py: 0.5,
              },
            }}
          />
          <TextField
            size="small"
            value={editValue}
            onChange={(e) => {
              setEditValue(e.target.value);
              setEditError(null);
            }}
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
            placeholder="URL"
            error={!!editError}
            sx={{
              flex: 2,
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
        {editError && (
          <Typography
            variant="caption"
            color="error"
            sx={{ fontSize: "0.7rem", pl: 0.5 }}
          >
            {editError}
          </Typography>
        )}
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
      <LinkIcon
        sx={{
          fontSize: "1rem",
          color: "primary.main",
          flexShrink: 0,
        }}
      />
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          gap: 0.25,
        }}
      >
        <Typography
          variant="caption"
          onClick={(e) => {
            if (!readOnly) {
              e.stopPropagation();
              onStartEdit(index, link);
            }
          }}
          sx={{
            fontWeight: 600,
            fontSize: "0.75rem",
            cursor: readOnly ? "default" : "pointer",
            "&:hover": !readOnly
              ? {
                  color: "primary.main",
                  textDecoration: "underline",
                }
              : {},
          }}
        >
          {link.key}
        </Typography>
        <MuiLink
          href={link.value}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          sx={{
            fontSize: "0.75rem",
            color: "text.secondary",
            textDecoration: "none",
            display: "flex",
            alignItems: "center",
            gap: 0.5,
            wordBreak: "break-all",
            "&:hover": {
              textDecoration: "underline",
              color: "primary.main",
            },
          }}
        >
          {link.value}
          <OpenInNewIcon sx={{ fontSize: "0.7rem" }} />
        </MuiLink>
      </Box>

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
                onStartEdit(index, link);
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

LinkItem.displayName = "LinkItem";

// ==================== MAIN COMPONENT ====================

interface LinksViewModeProps {
  value: ProfileLink[];
  compact?: boolean;
  onChange?: (value: ProfileLink[]) => void;
  readOnly?: boolean;
}

export const LinksViewMode: React.FC<LinksViewModeProps> = ({
  value,
  compact = false,
  onChange,
  readOnly = false,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editKey, setEditKey] = useState("");
  const [editValue, setEditValue] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const [newError, setNewError] = useState<string | null>(null);

  const safeValue = useMemo(() => value || [], [value]);
  const isEmpty = safeValue.length === 0;

  const handleStartEdit = useCallback((index: number, link: ProfileLink) => {
    setEditingIndex(index);
    setEditKey(link.key);
    setEditValue(link.value);
    setEditError(null);
  }, []);

  const handleSaveEdit = useCallback(() => {
    if (!onChange || editingIndex === null) return;

    const trimmedKey = editKey.trim();
    const trimmedValue = editValue.trim();

    if (!trimmedKey || !trimmedValue) {
      setEditError("Both name and URL are required");
      return;
    }

    // Validate URL
    try {
      linkSchema.parse({ key: trimmedKey, value: trimmedValue });
      setEditError(null);

      const updated = [...safeValue];
      updated[editingIndex] = { key: trimmedKey, value: trimmedValue };
      onChange(updated);
      setEditingIndex(null);
      setEditKey("");
      setEditValue("");
    } catch (error) {
      if (error instanceof z.ZodError) {
        const urlError = error.issues.find((e) => e.path[0] === "value");
        setEditError(urlError ? urlError.message : "Invalid URL");
      }
    }
  }, [onChange, editingIndex, editKey, editValue, safeValue]);

  const handleCancelEdit = useCallback(() => {
    setEditingIndex(null);
    setEditKey("");
    setEditValue("");
    setEditError(null);
  }, []);

  const handleDelete = useCallback((index: number) => {
    if (!onChange) return;
    const updated = safeValue.filter((_, i) => i !== index);
    onChange(updated);
  }, [onChange, safeValue]);

  const handleStartAddNew = useCallback(() => {
    setIsAddingNew(true);
    setNewKey("");
    setNewValue("");
    setNewError(null);
  }, []);

  const handleSaveNew = useCallback(() => {
    if (!onChange) return;

    const trimmedKey = newKey.trim();
    const trimmedValue = newValue.trim();

    if (!trimmedKey || !trimmedValue) {
      setNewError("Both name and URL are required");
      return;
    }

    // Validate URL
    try {
      linkSchema.parse({ key: trimmedKey, value: trimmedValue });
      setNewError(null);

      const updated = [...safeValue, { key: trimmedKey, value: trimmedValue }];
      onChange(updated);
      setIsAddingNew(false);
      setNewKey("");
      setNewValue("");
    } catch (error) {
      if (error instanceof z.ZodError) {
        const urlError = error.issues.find((e) => e.path[0] === "value");
        setNewError(urlError ? urlError.message : "Invalid URL");
      }
    }
  }, [onChange, newKey, newValue, safeValue]);

  const handleCancelNew = useCallback(() => {
    setIsAddingNew(false);
    setNewKey("");
    setNewValue("");
    setNewError(null);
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
          No links yet
        </Typography>
        {!readOnly && onChange && (
          <Button
            size="small"
            startIcon={<AddIcon />}
            onClick={handleStartAddNew}
            variant="outlined"
            sx={{ fontSize: "0.75rem" }}
          >
            Add Link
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
        {visibleItems.map((link, index) => (
          <LinkItem
            key={index}
            link={link}
            index={index}
            isEditing={editingIndex === index}
            readOnly={readOnly}
            onStartEdit={handleStartEdit}
            onDelete={handleDelete}
            onSaveEdit={handleSaveEdit}
            onCancelEdit={handleCancelEdit}
            editKey={editKey}
            editValue={editValue}
            editError={editError}
            setEditKey={setEditKey}
            setEditValue={setEditValue}
            setEditError={setEditError}
          />
        ))}

        {/* Add New Link Input */}
        {isAddingNew && (
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              gap: 0.5,
              py: 0.75,
              px: 1,
              borderRadius: 0.5,
              bgcolor: (theme) => alpha(theme.palette.success.main, 0.08),
            }}
          >
            <Box sx={{ display: "flex", gap: 0.5, alignItems: "flex-start" }}>
              <LinkIcon
                sx={{
                  fontSize: "1rem",
                  color: "success.main",
                  flexShrink: 0,
                  mt: 0.5,
                }}
              />
              <TextField
                size="small"
                value={newKey}
                onChange={(e) => {
                  setNewKey(e.target.value);
                  setNewError(null);
                }}
                onClick={(e) => e.stopPropagation()}
                autoFocus
                placeholder="Link name (e.g., GitHub)"
                sx={{
                  flex: 1,
                  "& .MuiInputBase-root": { height: 32 },
                  "& .MuiInputBase-input": {
                    fontSize: "0.875rem",
                    fontWeight: 600,
                    py: 0.5,
                  },
                }}
              />
              <TextField
                size="small"
                value={newValue}
                onChange={(e) => {
                  setNewValue(e.target.value);
                  setNewError(null);
                }}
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
                placeholder="URL"
                error={!!newError}
                sx={{
                  flex: 2,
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
            {newError && (
              <Typography
                variant="caption"
                color="error"
                sx={{ fontSize: "0.7rem", pl: 3 }}
              >
                {newError}
              </Typography>
            )}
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
            Add Link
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

export default React.memo(LinksViewMode);
