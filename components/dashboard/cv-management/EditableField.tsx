"use client";

import React, { useState, useRef, useEffect } from "react";
import { Box, TextField, Typography, IconButton, Tooltip } from "@mui/material";
import {
  Edit as EditIcon,
  Check as CheckIcon,
  Close as CloseIcon,
  OpenInNew as OpenInNewIcon,
} from "@mui/icons-material";

interface EditableFieldProps {
  label: string;
  value: string;
  onSave: (value: string) => Promise<void>;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
  variant?: "h6" | "body1" | "body2";
  emptyText?: string;
  isUrl?: boolean;
}

const EditableField: React.FC<EditableFieldProps> = ({
  label,
  value,
  onSave,
  multiline = false,
  rows = 1,
  placeholder,
  variant = "body1",
  emptyText = "Not set",
  isUrl = false,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);
  const [isSaving, setIsSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setEditValue(value);
  }, [value]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      // Select all text for easy replacement
      if (!multiline) {
        inputRef.current.select();
      }
    }
  }, [isEditing, multiline]);

  const handleSave = async () => {
    if (editValue === value) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      await onSave(editValue);
      // Don't revert editValue here - let the prop update handle it
      setIsEditing(false);
    } catch (error) {
      console.error("Failed to save:", error);
      setEditValue(value); // Revert on error
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setEditValue(value);
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      handleCancel();
    } else if (e.key === "Enter" && !multiline && !e.shiftKey) {
      e.preventDefault();
      handleSave();
    } else if (e.key === "Enter" && multiline && e.ctrlKey) {
      e.preventDefault();
      handleSave();
    }
  };

  const isValidUrl = (url: string) => {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  };

  const handleOpenUrl = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (value && isValidUrl(value)) {
      window.open(value, "_blank", "noopener,noreferrer");
    }
  };

  if (isEditing) {
    return (
      <Box sx={{ mb: 1.5 }}>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ mb: 0.5, display: "block", fontSize: "0.7rem" }}
        >
          {label}
        </Typography>
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.75 }}>
          <TextField
            inputRef={inputRef}
            fullWidth
            multiline={multiline}
            rows={rows}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={(e) => setEditValue(e.target.value.trim())}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={isSaving}
            size="small"
            sx={{
              "& .MuiInputBase-root": {
                bgcolor: "background.paper",
                fontSize: "0.875rem",
              },
              "& .MuiInputBase-input": {
                py: 0.75,
              },
            }}
          />
          <Box sx={{ display: "flex", gap: 0.5 }}>
            <Tooltip title="Save">
              <IconButton
                size="small"
                onClick={handleSave}
                disabled={isSaving}
                color="primary"
                sx={{
                  bgcolor: "primary.main",
                  color: "primary.contrastText",
                  "&:hover": { bgcolor: "primary.dark" },
                  width: 28,
                  height: 28,
                }}
              >
                <CheckIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Cancel">
              <IconButton
                size="small"
                onClick={handleCancel}
                disabled={isSaving}
                sx={{ width: 28, height: 28 }}
              >
                <CloseIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
      </Box>
    );
  }

  const showLinkIcon = isUrl && value && isValidUrl(value);

  return (
    <Box
      sx={{
        mb: 1.5,
        py: 1,
        px: 0.5,
        borderRadius: 0.5,
        transition: "all 0.15s ease-in-out",
        cursor: "pointer",
        position: "relative",
        "&:hover": {
          bgcolor: "action.hover",
          "& .edit-icon": {
            opacity: 1,
          },
          "& .link-icon": {
            opacity: 1,
          },
        },
      }}
      onClick={() => setIsEditing(true)}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          mb: 0.5,
        }}
      >
        <Box sx={{ display: "flex", gap: 0.5, alignItems: "center" }}>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{
              fontWeight: 600,
              fontSize: "0.65rem",
              textTransform: "uppercase",
              letterSpacing: 0.5,
            }}
          >
            {label}
          </Typography>
          {showLinkIcon && (
            <Tooltip title="Open link">
              <IconButton
                className="link-icon"
                size="small"
                onClick={handleOpenUrl}
                sx={{
                  opacity: 0.7,
                  transition: "opacity 0.15s ease-in-out",
                  width: 16,
                  height: 16,
                  p: 0,
                  "&:hover": {
                    opacity: 1,
                    color: "primary.main",
                  },
                }}
              >
                <OpenInNewIcon sx={{ fontSize: 12 }} />
              </IconButton>
            </Tooltip>
          )}
        </Box>
        <EditIcon
          className="edit-icon"
          sx={{
            fontSize: 14,
            color: "action.active",
            opacity: 0,
            transition: "opacity 0.15s ease-in-out",
          }}
        />
      </Box>
      <Typography
        variant={variant}
        color={value ? "text.primary" : "text.disabled"}
        sx={{
          whiteSpace: multiline ? "pre-wrap" : "nowrap",
          overflow: multiline ? "auto" : "hidden",
          textOverflow: multiline ? "clip" : "ellipsis",
          fontStyle: value ? "normal" : "italic",
          maxHeight: multiline ? "100px" : "none",
          fontSize: variant === "h6" ? "1.1rem" : "0.875rem",
          fontWeight: variant === "h6" ? 600 : 400,
          lineHeight: 1.5,
          ...(showLinkIcon && {
            color: "primary.main",
            textDecoration: "underline",
            textDecorationColor: "transparent",
            transition: "text-decoration-color 0.15s ease-in-out",
            "&:hover": {
              textDecorationColor: "primary.main",
            },
          }),
        }}
      >
        {value || emptyText}
      </Typography>
    </Box>
  );
};

export default EditableField;
