/**
 * DynamicFieldInline Component
 *
 * Universal inline-editable field component for the schema-driven profile versioning UI.
 * Combines DynamicFieldView (read-only) with inline editing capability similar to EditableField.
 *
 * Features:
 * - Click to edit any field inline
 * - No mode switching - edit one field at a time
 * - Validation before save
 * - Keyboard shortcuts (Enter to save, Escape to cancel)
 * - Mobile responsive
 * - Accessibility support
 *
 * @see frontend/types/profile-schema.types.ts
 */

"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { ValidationError } from "@/types/profile-schema.types";

import {
  DynamicFieldInlineProps,
  formatFieldValue,
  validateFieldValue,
  isEmptyValue,
  FieldEditMode,
  FieldViewMode,
} from "./field-inline";

// Re-export types for external use
export type { DynamicFieldInlineProps } from "./field-inline";

/**
 * DynamicFieldInline Component
 *
 * Renders an inline-editable field that switches between view and edit mode on click.
 */
export const DynamicFieldInline: React.FC<DynamicFieldInlineProps> = ({
  field,
  value,
  onChange,
  errors = [],
  disabled = false,
  compact = false,
  hideLabel = false,
  showEmpty = true,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);
  const [isSaving, setIsSaving] = useState(false);
  const [localErrors, setLocalErrors] = useState<ValidationError[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  // Get field-specific errors (combine prop errors and local validation errors)
  const fieldErrors = useMemo(() => {
    const propErrors = errors.filter((err) => err.field === field.key);
    return [...propErrors, ...localErrors];
  }, [errors, field.key, localErrors]);

  // Check if value is empty
  const isEmpty = useMemo(() => isEmptyValue(value), [value]);

  // Format the value for display
  const formattedValue = useMemo((): React.ReactNode => {
    if (isEmpty) return null;
    return formatFieldValue(field, value);
  }, [value, field, isEmpty]);

  // Update editValue when value prop changes
  useEffect(() => {
    if (!isEditing) {
      setEditValue(value);
    }
  }, [value, isEditing]);

  // Focus input when entering edit mode
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      // Select all text for easy replacement (text fields only)
      if (
        field.type === "text" ||
        field.type === "email" ||
        field.type === "phone" ||
        field.type === "url"
      ) {
        inputRef.current.select();
      }
    }
  }, [isEditing, field.type]);

  // Handle save
  const handleSave = async () => {
    // Clear previous local errors
    setLocalErrors([]);

    // Check if value changed
    if (editValue === value) {
      setIsEditing(false);
      return;
    }

    // Validate
    const error = validateFieldValue(field, editValue);
    if (error) {
      // Show error and stay in edit mode
      setLocalErrors([
        {
          field: field.key,
          message: error,
          rule: "custom",
        },
      ]);
      return;
    }

    setIsSaving(true);
    try {
      await onChange(editValue);
      setIsEditing(false);
      setLocalErrors([]);
    } catch (error) {
      console.error(`Failed to save ${field.key}:`, error);
      // Show error from save operation
      const errorMessage =
        error instanceof Error ? error.message : "Failed to save";
      setLocalErrors([
        {
          field: field.key,
          message: errorMessage,
          rule: "custom",
        },
      ]);
    } finally {
      setIsSaving(false);
    }
  };

  // Handle cancel
  const handleCancel = () => {
    setEditValue(value);
    setLocalErrors([]);
    setIsEditing(false);
  };

  // Handle keyboard shortcuts
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      handleCancel();
    } else if (e.key === "Enter" && field.type !== "textarea" && !e.shiftKey) {
      e.preventDefault();
      handleSave();
    } else if (e.key === "Enter" && field.type === "textarea" && e.ctrlKey) {
      e.preventDefault();
      handleSave();
    }
  };

  // Render edit mode
  if (isEditing) {
    return (
      <FieldEditMode
        field={field}
        editValue={editValue}
        setEditValue={setEditValue}
        onSave={handleSave}
        onCancel={handleCancel}
        onKeyDown={handleKeyDown}
        inputRef={inputRef}
        isSaving={isSaving}
        disabled={disabled}
        errors={fieldErrors}
        compact={compact}
        hideLabel={hideLabel}
      />
    );
  }

  // Render view mode
  return (
    <FieldViewMode
      field={field}
      value={value}
      formattedValue={formattedValue}
      isEmpty={isEmpty}
      showEmpty={showEmpty}
      disabled={disabled}
      compact={compact}
      hideLabel={hideLabel}
      onEdit={() => setIsEditing(true)}
      onChange={onChange}
    />
  );
};

export default DynamicFieldInline;
