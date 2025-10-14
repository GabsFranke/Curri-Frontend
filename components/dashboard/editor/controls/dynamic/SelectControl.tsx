import React from "react";
import {
  Box,
  FormControl,
  Select,
  MenuItem,
  Typography,
  useTheme,
} from "@mui/material";
import { ControlComponentProps } from "./types";

const SelectControlComponent: React.FC<ControlComponentProps> = ({
  label,
  value,
  onChange,
  disabled,
  options = [],
}) => {
  const theme = useTheme();

  return (
    <Box sx={{ mb: 2 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
        <Typography
          variant="body2"
          sx={{
            minWidth: 120,
            fontWeight: 500,
            color: theme.palette.text.secondary,
          }}
        >
          {label}
        </Typography>
        <FormControl fullWidth size="small">
          <Select
            value={value || ""}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
            sx={{
              fontSize: "0.875rem",
            }}
          >
            {options.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>
    </Box>
  );
};

export const SelectControl = React.memo(SelectControlComponent);
