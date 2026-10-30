/**
 * DynamicField Component
 *
 * Universal field component for edit mode in the schema-driven profile versioning UI.
 * Renders appropriate input components based on field type from schema definitions.
 *
 * Supports all field types:
 * - text, textarea, email, phone, url
 * - date, dateRange
 * - select, multiSelect
 * - number, boolean
 * - richText
 * - highlights (array of strings)
 * - links (array of key-value pairs)
 * - metadata (JSON object)
 *
 * Features:
 * - Validation and error display
 * - Accessibility (ARIA labels, keyboard navigation)
 * - Mobile responsive
 * - Consistent MUI styling
 *
 * @see frontend/types/profile-schema.types.ts
 */

"use client";

import React, { useMemo } from "react";
import {
  TextField,
  Select,
  MenuItem,
  Checkbox,
  FormControl,
  FormControlLabel,
  FormHelperText,
  InputLabel,
  OutlinedInput,
  Chip,
  Box,
  Grid,
  useTheme,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import { parseISO, format as formatDate, isValid } from "date-fns";

import { FieldDefinition, ValidationError } from "@/types/profile-schema.types";
import HighlightsManager from "../shared/HighlightsManager";
import LinksManager from "../shared/LinksManager";
import { MetadataEditor } from "../shared/MetadataEditor";
import { ProfileLink } from "@/store/profileSlices/types";

export interface DynamicFieldProps {
  /** Field definition from schema */
  field: FieldDefinition;

  /** Current field value */
  value: unknown;

  /** Change handler */
  onChange: (value: unknown) => void;

  /** Validation errors for this field */
  errors?: ValidationError[];

  /** Whether the field is disabled */
  disabled?: boolean;

  /** Whether to show in compact mode (smaller spacing) */
  compact?: boolean;

  /** Additional CSS class name */
  className?: string;

  /** ARIA label override */
  ariaLabel?: string;
}

/**
 * DynamicField Component
 *
 * Renders the appropriate input component based on field type.
 */
export const DynamicField: React.FC<DynamicFieldProps> = ({
  field,
  value,
  onChange,
  errors = [],
  disabled = false,
  compact = false,
  className,
  ariaLabel,
}) => {
  const _theme = useTheme();

  // Get errors for this field
  const fieldErrors = useMemo(() => {
    return errors.filter((err) => err.field === field.key);
  }, [errors, field.key]);

  const hasError = fieldErrors.length > 0;
  const errorMessage = fieldErrors.map((err) => err.message).join(", ");

  // Determine if field is required
  const isRequired = field.required || false;

  // Determine if field is disabled
  const isDisabled = disabled || field.disabled || false;

  // Get helper text
  const helperText = hasError ? errorMessage : field.helperText;

  // Common props for all text-based inputs
  const commonTextFieldProps = {
    label: field.label,
    placeholder: field.placeholder,
    helperText,
    error: hasError,
    required: isRequired,
    disabled: isDisabled,
    fullWidth: true,
    size: (compact ? "small" : "medium") as "small" | "medium",
    className,
    inputProps: {
      "aria-label": ariaLabel || field.label,
      "aria-required": isRequired,
      "aria-invalid": hasError,
      "aria-describedby": hasError ? `${field.key}-error` : undefined,
    },
  };

  // Render based on field type
  switch (field.type) {
    case "text":
    case "email":
    case "phone":
    case "url":
      return (
        <TextField
          {...commonTextFieldProps}
          type={
            field.type === "email"
              ? "email"
              : field.type === "url"
              ? "url"
              : "text"
          }
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          onBlur={(e) => onChange(e.target.value.trim())}
        />
      );

    case "textarea":
      return (
        <TextField
          {...commonTextFieldProps}
          multiline
          rows={field.rows}
          minRows={field.rows ? undefined : field.minRows || 3}
          maxRows={field.rows ? undefined : field.maxRows || 10}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          onBlur={(e) => onChange(e.target.value.trim())}
        />
      );

    case "number":
      return (
        <TextField
          {...commonTextFieldProps}
          type="number"
          value={value ?? ""}
          onChange={(e) => {
            const numValue =
              e.target.value === "" ? null : Number(e.target.value);
            onChange(numValue);
          }}
          inputProps={{
            ...commonTextFieldProps.inputProps,
            min: field.min,
            max: field.max,
            step: field.step || 1,
          }}
        />
      );

    case "boolean":
      return (
        <FormControl
          error={hasError}
          disabled={isDisabled}
          className={className}
        >
          <FormControlLabel
            control={
              <Checkbox
                checked={Boolean(value)}
                onChange={(e) => onChange(e.target.checked)}
                inputProps={{
                  "aria-label": ariaLabel || field.label,
                  "aria-required": isRequired,
                }}
              />
            }
            label={field.label}
          />
          {helperText && (
            <FormHelperText id={hasError ? `${field.key}-error` : undefined}>
              {helperText}
            </FormHelperText>
          )}
        </FormControl>
      );

    case "date":
      return (
        <LocalizationProvider dateAdapter={AdapterDateFns}>
          <DatePicker
            label={field.label}
            value={
              value
                ? typeof value === "string"
                  ? parseISO(value)
                  : (value as Date)
                : null
            }
            onChange={(newValue) => {
              if (newValue && isValid(newValue)) {
                onChange(formatDate(newValue as Date, "yyyy-MM-dd"));
              } else {
                onChange(null);
              }
            }}
            disabled={isDisabled}
            slotProps={{
              textField: {
                ...commonTextFieldProps,
                inputProps: {
                  ...commonTextFieldProps.inputProps,
                  "aria-label": ariaLabel || field.label,
                },
              },
            }}
          />
        </LocalizationProvider>
      );

    case "dateRange":
      return (
        <DateRangeField
          field={field}
          value={value}
          onChange={onChange}
          errors={fieldErrors}
          disabled={isDisabled}
          compact={compact}
          ariaLabel={ariaLabel}
        />
      );

    case "select":
      return (
        <FormControl
          fullWidth
          error={hasError}
          disabled={isDisabled}
          size={compact ? "small" : "medium"}
          className={className}
        >
          <InputLabel id={`${field.key}-label`} required={isRequired}>
            {field.label}
          </InputLabel>
          <Select
            labelId={`${field.key}-label`}
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            label={field.label}
            inputProps={{
              "aria-label": ariaLabel || field.label,
              "aria-required": isRequired,
            }}
          >
            {field.options?.map((option) => (
              <MenuItem
                key={option.value}
                value={option.value}
                disabled={option.disabled}
              >
                {option.label}
              </MenuItem>
            ))}
          </Select>
          {helperText && (
            <FormHelperText id={hasError ? `${field.key}-error` : undefined}>
              {helperText}
            </FormHelperText>
          )}
        </FormControl>
      );

    case "multiSelect":
      return (
        <FormControl
          fullWidth
          error={hasError}
          disabled={isDisabled}
          size={compact ? "small" : "medium"}
          className={className}
        >
          <InputLabel id={`${field.key}-label`} required={isRequired}>
            {field.label}
          </InputLabel>
          <Select
            labelId={`${field.key}-label`}
            multiple
            value={Array.isArray(value) ? value : []}
            onChange={(e) => {
              const selectedValue = e.target.value;
              onChange(
                typeof selectedValue === "string"
                  ? selectedValue.split(",")
                  : selectedValue
              );
            }}
            input={<OutlinedInput label={field.label} />}
            renderValue={(selected) => (
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                {(selected as string[]).map((val) => {
                  const option = field.options?.find(
                    (opt) => opt.value === val
                  );
                  return (
                    <Chip key={val} label={option?.label || val} size="small" />
                  );
                })}
              </Box>
            )}
            inputProps={{
              "aria-label": ariaLabel || field.label,
              "aria-required": isRequired,
            }}
          >
            {field.options?.map((option) => (
              <MenuItem
                key={option.value}
                value={option.value}
                disabled={option.disabled}
              >
                {option.label}
              </MenuItem>
            ))}
          </Select>
          {helperText && (
            <FormHelperText id={hasError ? `${field.key}-error` : undefined}>
              {helperText}
            </FormHelperText>
          )}
        </FormControl>
      );

    case "richText":
      // For now, use a textarea. In the future, this could be replaced with a rich text editor
      return (
        <TextField
          {...commonTextFieldProps}
          multiline
          rows={field.rows}
          minRows={field.rows ? undefined : field.minRows || 4}
          maxRows={field.rows ? undefined : field.maxRows || 15}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          onBlur={(e) => onChange(e.target.value.trim())}
        />
      );

    case "highlights":
      return (
        <Box className={className}>
          <HighlightsManager
            highlights={Array.isArray(value) ? value : []}
            onHighlightsChange={onChange}
            disabled={isDisabled}
            emptyStateMessage={field.helperText}
          />
          {hasError && (
            <FormHelperText error id={`${field.key}-error`}>
              {errorMessage}
            </FormHelperText>
          )}
        </Box>
      );

    case "links":
      return (
        <Box className={className}>
          <LinksManager
            links={Array.isArray(value) ? value : []}
            onLinksChange={(newLinks: ProfileLink[]) => onChange(newLinks)}
            disabled={isDisabled}
          />
          {hasError && (
            <FormHelperText error id={`${field.key}-error`}>
              {errorMessage}
            </FormHelperText>
          )}
        </Box>
      );

    case "metadata":
      return (
        <Box className={className}>
          <MetadataEditor
            initialData={
              typeof value === "object" && value !== null
                ? (value as Record<string, unknown>)
                : {}
            }
            onDataChange={onChange}
          />
          {hasError && (
            <FormHelperText error id={`${field.key}-error`}>
              {errorMessage}
            </FormHelperText>
          )}
        </Box>
      );

    default:
      // Fallback for unknown field types
      return (
        <TextField
          {...commonTextFieldProps}
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          onBlur={(e) => onChange(e.target.value.trim())}
        />
      );
  }
};

/**
 * DateRangeField Component
 *
 * Specialized component for date range fields (start_date and end_date).
 */
interface DateRangeFieldProps {
  field: FieldDefinition;
  value: unknown;
  onChange: (value: unknown) => void;
  errors: ValidationError[];
  disabled: boolean;
  compact: boolean;
  ariaLabel?: string;
}

const DateRangeField: React.FC<DateRangeFieldProps> = ({
  field,
  value,
  onChange,
  errors,
  disabled,
  compact,
  ariaLabel,
}) => {
  const _theme = useTheme();

  // Extract start and end date fields
  const startDateField = field.fields?.find((f) => f.key === "start_date");
  const endDateField = field.fields?.find((f) => f.key === "end_date");

  if (!startDateField || !endDateField) {
    console.error(
      "DateRange field must have start_date and end_date nested fields"
    );
    return null;
  }

  const dateRange = (
    typeof value === "object" && value !== null ? value : {}
  ) as { start_date?: string; end_date?: string };
  const startDate = dateRange.start_date || null;
  const endDate = dateRange.end_date || null;

  const handleStartDateChange = (newDate: string | null) => {
    onChange({
      ...dateRange,
      start_date: newDate,
    });
  };

  const handleEndDateChange = (newDate: string | null) => {
    onChange({
      ...dateRange,
      end_date: newDate,
    });
  };

  // Get errors for nested fields
  const startDateErrors = errors.filter((err) => err.field === "start_date");
  const endDateErrors = errors.filter((err) => err.field === "end_date");

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <DatePicker
            label={startDateField.label}
            value={
              startDate
                ? typeof startDate === "string"
                  ? parseISO(startDate)
                  : startDate
                : null
            }
            onChange={(newValue) => {
              if (newValue && isValid(newValue)) {
                handleStartDateChange(
                  formatDate(newValue as Date, "yyyy-MM-dd")
                );
              } else {
                handleStartDateChange(null);
              }
            }}
            disabled={disabled}
            slotProps={{
              textField: {
                fullWidth: true,
                size: compact ? "small" : "medium",
                error: startDateErrors.length > 0,
                helperText:
                  startDateErrors.length > 0
                    ? startDateErrors.map((err) => err.message).join(", ")
                    : startDateField.helperText,
                required: startDateField.required,
                inputProps: {
                  "aria-label": ariaLabel
                    ? `${ariaLabel} start date`
                    : startDateField.label,
                  "aria-required": startDateField.required,
                },
              },
            }}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <DatePicker
            label={endDateField.label}
            value={
              endDate
                ? typeof endDate === "string"
                  ? parseISO(endDate)
                  : endDate
                : null
            }
            onChange={(newValue) => {
              if (newValue && isValid(newValue)) {
                handleEndDateChange(formatDate(newValue as Date, "yyyy-MM-dd"));
              } else {
                handleEndDateChange(null);
              }
            }}
            disabled={disabled}
            slotProps={{
              textField: {
                fullWidth: true,
                size: compact ? "small" : "medium",
                error: endDateErrors.length > 0,
                helperText:
                  endDateErrors.length > 0
                    ? endDateErrors.map((err) => err.message).join(", ")
                    : endDateField.helperText,
                required: endDateField.required,
                inputProps: {
                  "aria-label": ariaLabel
                    ? `${ariaLabel} end date`
                    : endDateField.label,
                  "aria-required": endDateField.required,
                },
              },
            }}
          />
        </Grid>
      </Grid>
    </LocalizationProvider>
  );
};

export default React.memo(DynamicField);
