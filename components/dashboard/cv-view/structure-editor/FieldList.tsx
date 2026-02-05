"use client";

import React from "react";
import {
  Box,
  List,
  ListItem,
  ListItemText,
  Typography,
} from "@mui/material";
import { FieldData } from "./SectionList";
import VisibilityToggle from "./VisibilityToggle";

// ==================== TYPES ====================

export interface FieldListProps {
  fields: FieldData[];
  canonicalId: string;
  onFieldVisibilityToggle: (canonicalId: string, fieldName: string) => void;
  disabled?: boolean;
}

// ==================== FIELD ITEM COMPONENT ====================

interface FieldItemProps {
  field: FieldData;
  canonicalId: string;
  onFieldVisibilityToggle: (canonicalId: string, fieldName: string) => void;
  disabled?: boolean;
}

const FieldItem: React.FC<FieldItemProps> = React.memo(({
  field,
  canonicalId,
  onFieldVisibilityToggle,
  disabled,
}) => {
  // Format field name for display
  const formatFieldName = (name: string): string => {
    return name
      .split("_")
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  // Format field value for display
  const formatFieldValue = (value: unknown): string => {
    if (value === null || value === undefined) {
      return "(empty)";
    }
    if (typeof value === "boolean") {
      return value ? "Yes" : "No";
    }
    if (Array.isArray(value)) {
      // Special handling for categorized skills
      if (field.name === "categorized" && value.length > 0 && value[0].category_name) {
        const categories = value.map((cat: any) => 
          `${cat.category_name}: ${cat.skill_list?.join(', ') || ''}`
        ).join(' | ');
        return categories.length > 100 ? categories.substring(0, 100) + "..." : categories;
      }
      return `${value.length} items`;
    }
    if (typeof value === "object") {
      return JSON.stringify(value);
    }
    const strValue = String(value);
    if (strValue.length > 50) {
      return strValue.substring(0, 50) + "...";
    }
    return strValue;
  };

  return (
    <ListItem
      sx={{
        bgcolor: "background.paper",
        borderRadius: 0.5,
        border: 1,
        borderColor: "divider",
        py: 0.5,
        px: 1,
        mb: 0.5,
        "&:hover": {
          bgcolor: "action.hover",
        },
      }}
    >
      <ListItemText
        primary={
          <Typography variant="caption" fontWeight="medium">
            {formatFieldName(field.name)}
            {!field.visible && (
              <Typography
                component="span"
                variant="caption"
                color="text.secondary"
                sx={{ ml: 0.5 }}
              >
                (Hidden)
              </Typography>
            )}
          </Typography>
        }
        secondary={
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: "0.7rem" }}>
            {formatFieldValue(field.value)}
          </Typography>
        }
      />

      {/* Visibility Toggle */}
      <VisibilityToggle
        visible={field.visible}
        onToggle={() => onFieldVisibilityToggle(canonicalId, field.name)}
        disabled={disabled}
        tooltipVisible="Hide field"
        tooltipHidden="Show field"
        size="small"
      />
    </ListItem>
  );
});

FieldItem.displayName = "FieldItem";

// ==================== MAIN COMPONENT ====================

const FieldList: React.FC<FieldListProps> = React.memo(({
  fields,
  canonicalId,
  onFieldVisibilityToggle,
  disabled,
}) => {
  if (fields.length === 0) {
    return (
      <Typography variant="caption" color="text.secondary">
        No fields
      </Typography>
    );
  }

  return (
    <List sx={{ width: "100%", p: 0 }}>
      {fields.map((field) => (
        <FieldItem
          key={field.name}
          field={field}
          canonicalId={canonicalId}
          onFieldVisibilityToggle={onFieldVisibilityToggle}
          disabled={disabled}
        />
      ))}
    </List>
  );
});

FieldList.displayName = "FieldList";

export default FieldList;
