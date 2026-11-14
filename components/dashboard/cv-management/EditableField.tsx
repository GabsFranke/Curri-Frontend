"use client";

import { useTranslations } from "next-intl";
import React, { useState, useRef, useEffect, useId, useLayoutEffect } from "react";
import { Box, ButtonBase, TextField, Typography, IconButton, Tooltip } from "@mui/material";
import { getFilledShade } from "@/styles/theme";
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
  /**
   * Hides the visible label (screen readers still read it), drops the bottom
   * margin and shows the edit icon after the value: for a field that is a
   * heading of its own, like the CV name.
   */
  hideLabel?: boolean;
  /**
   * Also saves a changed value when focus leaves the field (Enter and the
   * check button still do): for a field in a drawer or a dialog, where
   * closing it would lose what was typed.
   */
  saveOnBlur?: boolean;
}

/** Out of the layout but read by screen readers. */
const visuallyHiddenSx = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: "1px",
  width: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
} as const;

const EditableField: React.FC<EditableFieldProps> = ({
  label,
  value,
  onSave,
  multiline = false,
  rows = 1,
  placeholder,
  variant = "body2",
  emptyText,
  isUrl = false,
  hideLabel = false,
  saveOnBlur = false,
}) => {
  const t = useTranslations("cv.editableField");
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);
  const [isSaving, setIsSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const valueId = useId();
  /** The field is open and nothing ended it yet: a blur after Enter or Escape does not save again. */
  const openRef = useRef(false);
  /** The field was opened, so the end of the edit gives the focus back. */
  const editedRef = useRef(false);

  const startEditing = () => {
    openRef.current = true;
    editedRef.current = true;
    setIsEditing(true);
  };

  // Saved, cancelled or left: the focus goes back to the field's button, unless it moved on to something else.
  // Focus on what holds the field is not elsewhere: a browser lets go of the focus of an input or a button
  // disabled while it saves, and the page or a dialog's focus trap around the field takes it.
  useLayoutEffect(() => {
    if (isEditing || !editedRef.current) return;
    editedRef.current = false;
    const button = buttonRef.current;
    const active = document.activeElement;
    if (button && (!active || active.contains(button))) button.focus();
  }, [isEditing]);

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
    if (!openRef.current) return;
    openRef.current = false;
    // One line is saved without spaces around it (the check button keeps the field focused, so its blur does not trim).
    const next = multiline ? editValue : editValue.trim();
    if (next === value) {
      setEditValue(value);
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      await onSave(next);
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
    openRef.current = false;
    setEditValue(value);
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      // Cancels this field only, not the drawer or dialog around it.
      e.stopPropagation();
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
      <Box
        sx={{ mb: hideLabel ? 0 : 1.5 }}
        onBlur={
          saveOnBlur
            ? (event) => {
                // Another window or tab took the focus: the field stays open, nothing is saved.
                if (!document.hasFocus()) return;
                // Out of the field and its buttons: save what was typed.
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) void handleSave();
              }
            : undefined
        }
      >
        <Typography
          variant="caption"
          sx={[{
            color: "text.secondary"
          }, hideLabel
            ? visuallyHiddenSx
            : { mb: 0.5, display: "block", fontWeight: 600 }]}>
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
            slotProps={{ htmlInput: { "aria-label": label } }}
            sx={{
              "& .MuiInputBase-root": {
                bgcolor: "background.paper",
                typography: "body2",
              },
              "& .MuiInputBase-input": {
                py: 0.75,
              },
            }}
          />
          <Box sx={{ display: "flex", gap: 0.5 }}>
            <Tooltip title={t("save")}>
              <IconButton
                size="small"
                onClick={handleSave}
                // The text field keeps focus: a click here is not a blur of the field.
                onMouseDown={(event) => event.preventDefault()}
                disabled={isSaving}
                color="primary"
                sx={(theme) => ({
                  bgcolor: "primary.main",
                  color: "primary.contrastText",
                  "&:hover": { bgcolor: getFilledShade(theme.palette.primary) },
                  width: 28,
                  height: 28,
                })}
              >
                <CheckIcon fontSize="inherit" />
              </IconButton>
            </Tooltip>
            <Tooltip title={t("cancel")}>
              <IconButton
                size="small"
                onClick={handleCancel}
                onMouseDown={(event) => event.preventDefault()}
                disabled={isSaving}
                sx={{ width: 28, height: 28 }}
              >
                <CloseIcon fontSize="inherit" />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
      </Box>
    );
  }

  const showLinkIcon = isUrl && value && isValidUrl(value);

  const editIcon = (
    <EditIcon
      className="edit-icon"
      sx={(theme) => ({
        fontSize: theme.typography.body2.fontSize,
        color: "action.active",
        opacity: 0,
        transition: `opacity ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
      })}
    />
  );

  const valueText = (
    <Typography
      id={valueId}
      variant={variant}
      sx={{
        color: value ? "text.primary" : "text.disabled",
        minWidth: 0,
        whiteSpace: multiline ? "pre-wrap" : "nowrap",
        overflow: multiline ? "auto" : "hidden",
        textOverflow: multiline ? "clip" : "ellipsis",
        fontStyle: value ? "normal" : "italic",
        maxHeight: multiline ? "100px" : "none",
        ...(showLinkIcon && {
          color: "primary.text",
          textDecoration: "underline",
          textDecorationColor: "transparent",
          transition: (theme) => `text-decoration-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
          "&:hover": {
            textDecorationColor: "currentColor",
          },
        }),
      }}
    >
      {value || (emptyText ?? t("notSet"))}
    </Typography>
  );

  return (
    <Box
      sx={{
        mb: hideLabel ? 0 : 1.5,
        py: 1,
        px: 0.5,
        borderRadius: (theme) => `${theme.tokens.radius.sm}px`,
        transition: (theme) => `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        cursor: "pointer",
        position: "relative",
        // The field's button lies under the content and above this background.
        isolation: "isolate",
        "&:hover": {
          bgcolor: "action.hover",
          "& .edit-icon": {
            opacity: 1,
          },
          "& .link-icon": {
            opacity: 1,
          },
        },
        "&:focus-within .edit-icon": {
          opacity: 1,
        },
      }}
      onClick={startEditing}
    >
      {hideLabel ? (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Box component="span" sx={visuallyHiddenSx}>
            {label}
          </Box>
          {valueText}
          {editIcon}
        </Box>
      ) : (
        <>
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
                sx={{
                  color: "text.secondary",
                  fontWeight: 600
                }}>
                {label}
              </Typography>
              {showLinkIcon && (
                <Tooltip title={t("openLink")}>
                  <IconButton
                    className="link-icon"
                    size="small"
                    onClick={handleOpenUrl}
                    sx={(theme) => ({
                      opacity: 0.7,
                      transition: `opacity ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
                      width: 16,
                      height: 16,
                      p: 0,
                      "&:hover": {
                        opacity: 1,
                        color: "primary.text",
                      },
                    })}
                  >
                    <OpenInNewIcon sx={(theme) => ({ fontSize: theme.typography.caption.fontSize })} />
                  </IconButton>
                </Tooltip>
              )}
            </Box>
            {editIcon}
          </Box>
          {valueText}
        </>
      )}
      {/* The field's button for the keyboard and screen readers. It lies under the content, so long notes
          still scroll, and its click (Enter or Space) reaches the box like a click anywhere on the field. */}
      <ButtonBase
        ref={buttonRef}
        aria-label={t("edit", { label })}
        aria-describedby={valueId}
        disableRipple
        sx={{
          position: "absolute",
          inset: 0,
          zIndex: -1,
          borderRadius: "inherit",
          "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 1 },
        }}
      />
    </Box>
  );
};

export default EditableField;
