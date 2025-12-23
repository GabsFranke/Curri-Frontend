/**
 * AddFieldTypeMenu Component
 *
 * Reusable menu for selecting field type when adding new fields
 */

import React from "react";
import {
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
} from "@mui/material";
import {
  TextFields as StringIcon,
  Numbers as NumberIcon,
  ToggleOn as BooleanIcon,
  Block as NullIcon,
  DataObject as ObjectIcon,
  DataArray as ArrayIcon,
} from "@mui/icons-material";

export type FieldType = "string" | "number" | "boolean" | "null" | "object" | "array";

interface AddFieldTypeMenuProps {
  anchorEl: HTMLElement | null;
  open: boolean;
  onClose: () => void;
  onSelectType: (type: FieldType) => void;
  isArray?: boolean;
}

export const AddFieldTypeMenu: React.FC<AddFieldTypeMenuProps> = React.memo(function AddFieldTypeMenu({
  anchorEl,
  open,
  onClose,
  onSelectType,
  isArray = false,
}) {
  const handleSelect = (type: FieldType) => {
    onSelectType(type);
    onClose();
  };

  return (
    <Menu
      anchorEl={anchorEl}
      open={open}
      onClose={onClose}
      anchorOrigin={{
        vertical: "bottom",
        horizontal: "left",
      }}
      transformOrigin={{
        vertical: "top",
        horizontal: "left",
      }}
    >
      <MenuItem onClick={() => handleSelect("string")}>
        <ListItemIcon>
          <StringIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText
          primary="String"
          secondary={isArray ? 'Text: ""' : 'Text value: ""'}
          secondaryTypographyProps={{ variant: "caption" }}
        />
      </MenuItem>
      <MenuItem onClick={() => handleSelect("number")}>
        <ListItemIcon>
          <NumberIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText
          primary="Number"
          secondary={isArray ? "Number: 0" : "Numeric value: 0"}
          secondaryTypographyProps={{ variant: "caption" }}
        />
      </MenuItem>
      <MenuItem onClick={() => handleSelect("boolean")}>
        <ListItemIcon>
          <BooleanIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText
          primary="Boolean"
          secondary="false"
          secondaryTypographyProps={{ variant: "caption" }}
        />
      </MenuItem>
      <MenuItem onClick={() => handleSelect("null")}>
        <ListItemIcon>
          <NullIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText
          primary="Null"
          secondary="null"
          secondaryTypographyProps={{ variant: "caption" }}
        />
      </MenuItem>
      <MenuItem onClick={() => handleSelect("object")}>
        <ListItemIcon>
          <ObjectIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText
          primary="Object"
          secondary="Nested object: {}"
          secondaryTypographyProps={{ variant: "caption" }}
        />
      </MenuItem>
      <MenuItem onClick={() => handleSelect("array")}>
        <ListItemIcon>
          <ArrayIcon fontSize="small" />
        </ListItemIcon>
        <ListItemText
          primary="Array"
          secondary="List of values: []"
          secondaryTypographyProps={{ variant: "caption" }}
        />
      </MenuItem>
    </Menu>
  );
});

/**
 * Get default value for a field type
 */
export function getDefaultValueForType(type: FieldType): unknown {
  switch (type) {
    case "string":
      return "";
    case "number":
      return 0;
    case "boolean":
      return false;
    case "null":
      return null;
    case "object":
      return {};
    case "array":
      return [];
  }
}
