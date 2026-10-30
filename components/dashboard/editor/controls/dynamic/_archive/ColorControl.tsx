import React from "react";
import { Box, TextField, Typography, useTheme } from "@mui/material";
import { ControlProps } from "./types";

const ColorControlComponent: React.FC<ControlProps> = ({
  label,
  value,
  onChange,
  disabled,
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
        <Box
          sx={{
            display: "flex",
            alignItems: "stretch",
            border: `1px solid ${theme.palette.divider}`,
            borderRadius: 1,
            overflow: "hidden",
            backgroundColor: theme.palette.background.paper,
            transition: "border-color 0.2s",
            "&:focus-within": {
              borderColor: theme.palette.primary.main,
            },
            flex: 1,
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              px: 1,
              backgroundColor: theme.palette.action.hover,
              borderRight: `1px solid ${theme.palette.divider}`,
            }}
          >
            <input
              type="color"
              value={value || "#000000"}
              onChange={(e) => onChange(e.target.value)}
              disabled={disabled}
              style={{
                width: 32,
                height: 32,
                border: "none",
                borderRadius: 4,
                cursor: disabled ? "not-allowed" : "pointer",
              }}
            />
          </Box>
          <TextField
            value={value || "#000000"}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
            size="small"
            slotProps={{
              input: {
                style: {
                  fontFamily: "monospace",
                  fontSize: "0.875rem",
                  padding: "6px 8px",
                },
              },
            }}
            sx={{
              flex: 1,
              "& .MuiOutlinedInput-root": {
                "& fieldset": { border: "none" },
              },
            }}
          />
        </Box>
      </Box>
    </Box>
  );
};

export const ColorControl = React.memo(ColorControlComponent);
