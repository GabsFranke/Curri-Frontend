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
  className: _className,
  hideLabel = false,
  showEmpty = true,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);
  const [isSaving, setIsSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Get field-specific errors
  const fieldErrors = useMemo(() => {
    return errors.filter((err) => err.field === field.key);
  }, [errors, field.key]);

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
    // Check if value changed
    if (editValue === value) {
      setIsEditing(false);
      return;
    }

    // Validate
    const error = validateFieldValue(field, editValue);
    if (error) {
      // Show error but don't save
      return;
    }

    setIsSaving(true);
    try {
      await onChange(editValue);
      setIsEditing(false);
    } catch (error) {
      console.error(`Failed to save ${field.key}:`, error);
      // Revert on error
      setEditValue(value);
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  // Handle cancel
  const handleCancel = () => {
    setEditValue(value);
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
