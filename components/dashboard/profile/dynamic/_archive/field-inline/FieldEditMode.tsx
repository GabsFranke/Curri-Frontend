/**
 * Edit mode renderer for DynamicFieldInline
 */

"use client";

import React from "react";
import {
  Box,
  Typography,
  TextField,
  IconButton,
  Tooltip,
  Chip,
  useTheme,
  MenuItem,
  Checkbox,
  FormControlLabel,
  Select,
  OutlinedInput,
  FormControl,
} from "@mui/material";
import { Check as CheckIcon, Close as CloseIcon } from "@mui/icons-material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs, { Dayjs } from "dayjs";

import { FieldDefinition, ValidationError } from "@/types/profile-schema.types";

interface FieldEditModeProps {
  field: FieldDefinition;
  editValue: unknown;
  setEditValue: (value: unknown) => void;
  onSave: () => void;
  onCancel: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  isSaving: boolean;
  disabled: boolean;
  errors: ValidationError[];
  compact: boolean;
  hideLabel: boolean;
}

export const FieldEditMode: React.FC<FieldEditModeProps> = ({
  field,
  editValue,
  setEditValue,
  onSave,
  onCancel,
  onKeyDown,
  inputRef,
  isSaving,
  disabled,
  errors,
  compact,
  hideLabel,
}) => {
  const theme = useTheme();
  const hasError = errors.length > 0;

  const commonProps = {
    fullWidth: true,
    size: "small" as const,
    disabled: isSaving || disabled,
    error: hasError,
    onKeyDown,
    sx: {
      "& .MuiInputBase-root": {
        bgcolor: "background.paper",
        fontSize: "0.875rem",
      },
      "& .MuiInputBase-input": {
        py: 0.75,
      },
    },
  };

  const renderField = () => {
    switch (field.type) {
      case "textarea":
      case "richText":
        return (
          <TextField
            {...commonProps}
            inputRef={inputRef}
            multiline
            rows={field.rows || 3}
            value={editValue || ""}
            onChange={(e) => setEditValue(e.target.value)}
            placeholder={field.placeholder}
          />
        );

      case "number":
        return (
          <TextField
            {...commonProps}
            inputRef={inputRef}
            type="number"
            value={editValue || ""}
            onChange={(e) =>
              setEditValue(e.target.value ? Number(e.target.value) : null)
            }
            placeholder={field.placeholder}
          />
        );

      case "boolean":
        return (
          <FormControlLabel
            control={
              <Checkbox
                checked={Boolean(editValue)}
                onChange={(e) => setEditValue(e.target.checked)}
                disabled={isSaving || disabled}
              />
            }
            label={field.label}
            sx={{ m: 0 }}
          />
        );

      case "select":
        return (
          <FormControl {...commonProps}>
            <Select
              value={editValue || ""}
              onChange={(e) => setEditValue(e.target.value)}
              displayEmpty
            >
              {field.placeholder && (
                <MenuItem value="">
                  <em>{field.placeholder}</em>
                </MenuItem>
              )}
              {field.options?.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        );

      case "multiSelect":
        return (
          <FormControl {...commonProps}>
            <Select
              multiple
              value={Array.isArray(editValue) ? editValue : []}
              onChange={(e) => setEditValue(e.target.value)}
              input={<OutlinedInput />}
              renderValue={(selected) => (
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                  {(selected as string[]).map((val) => {
                    const option = field.options?.find(
                      (opt) => opt.value === val
                    );
                    return (
                      <Chip
                        key={val}
                        label={option?.label || val}
                        size="small"
                      />
                    );
                  })}
                </Box>
              )}
            >
              {field.options?.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        );

      case "date":
        return (
          <LocalizationProvider dateAdapter={AdapterDayjs}>
            <DatePicker
              value={editValue ? dayjs(editValue as string) : null}
              onChange={(date) =>
                setEditValue(date ? (date as Dayjs).format("YYYY-MM-DD") : null)
              }
              disabled={isSaving || disabled}
              slotProps={{
                textField: {
                  ...commonProps,
                  inputRef,
                },
              }}
            />
          </LocalizationProvider>
        );

      case "dateRange":
        return (
          <TextField
            {...commonProps}
            inputRef={inputRef}
            value={JSON.stringify(editValue)}
            onChange={(e) => {
              try {
                setEditValue(JSON.parse(e.target.value));
              } catch {
                // Invalid JSON, ignore
              }
            }}
            placeholder="Date range (JSON)"
            helperText="Advanced: Edit as JSON"
          />
        );

      case "metadata":
        // Metadata fields handle their own inline editing and should never enter edit mode
        // This case should never be reached due to logic in FieldViewMode
        return null;

      case "text":
      case "email":
      case "phone":
      case "url":
      default:
        return (
          <TextField
            {...commonProps}
            inputRef={inputRef}
            type={
              field.type === "email"
                ? "email"
                : field.type === "url"
                ? "url"
                : "text"
            }
            value={editValue || ""}
            onChange={(e) => setEditValue(e.target.value)}
            placeholder={field.placeholder}
          />
        );
    }
  };

  return (
    <Box sx={{ py: compact ? 0.5 : 1 }}>
      {!hideLabel && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", mb: 0.5, fontWeight: 500 }}
        >
          {field.label}
          {field.required && (
            <span style={{ color: theme.palette.error.main }}> *</span>
          )}
        </Typography>
      )}

      <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.75 }}>
        {renderField()}

        <Box sx={{ display: "flex", gap: 0.5, flexShrink: 0 }}>
          <Tooltip title="Save">
            <IconButton
              size="small"
              onClick={onSave}
              disabled={isSaving || disabled}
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
              onClick={onCancel}
              disabled={isSaving}
              sx={{ width: 28, height: 28 }}
            >
              <CloseIcon sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {hasError && (
        <Typography
          variant="caption"
          color="error"
          sx={{ mt: 0.5, display: "block" }}
        >
          {errors[0].message}
        </Typography>
      )}
      {field.helperText && !hasError && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ mt: 0.5, display: "block" }}
        >
          {field.helperText}
        </Typography>
      )}
    </Box>
  );
};
