import React from "react";
import {
  Box,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Checkbox,
  Chip,
  SelectChangeEvent,
  useTheme,
  Typography,
} from "@mui/material";
import { getFilledShade } from "@/styles/theme";
import { TemplateStyle } from "@/types/style.types";

interface StyleSelectProps {
  styles: TemplateStyle[];
  selectedStyles: string[];
  onChange: (event: SelectChangeEvent<string[]>) => void;
  label?: string;
  disabled?: boolean;
}

const StyleSelect = React.memo(
  ({
    styles,
    selectedStyles,
    onChange,
    label = "Styles",
    disabled = false,
  }: StyleSelectProps) => {
    const theme = useTheme();

    return (
      <FormControl fullWidth size="small" disabled={disabled}>
        <InputLabel>{label}</InputLabel>
        <Select
          multiple
          value={selectedStyles}
          onChange={onChange}
          label={label}
          MenuProps={{
            PaperProps: {
              sx: {
                maxHeight: 400,
                minWidth: 320,
                borderRadius: 2,
                boxShadow: theme.shadows[8],
              },
            },
            // Keep menu open during multi-selection
            autoFocus: false,
          }}
          renderValue={(selected) => {
            if (selected.length === 0) {
              return <em>None selected</em>;
            }
            return (
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                {selected.map((value) => {
                  const style = styles.find((s) => s.id === value);
                  return (
                    <Chip
                      key={value}
                      label={style?.name || value}
                      size="small"
                      color="primary"
                      sx={{ height: 20, fontSize: "0.7rem" }}
                    />
                  );
                })}
              </Box>
            );
          }}
          sx={{
            "&:hover .MuiOutlinedInput-notchedOutline": {
              borderColor: "primary.main",
            },
            "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
              borderColor: "primary.main",
            },
          }}
        >
          <Box
            sx={{
              p: 1,
              display: "grid",
              gridTemplateColumns: "repeat(2, 1fr)",
              gap: 1,
            }}
          >
            {styles.map((style) => {
              const isSelected = selectedStyles.indexOf(style.id) > -1;
              return (
                <MenuItem
                  key={style.id}
                  value={style.id}
                  sx={{
                    position: "relative",
                    display: "flex",
                    alignItems: "center",
                    gap: 1,
                    px: 1.5,
                    py: 1.25,
                    borderRadius: 1.5,
                    bgcolor: isSelected ? "primary.main" : "action.hover",
                    border: `1px solid ${
                      isSelected
                        ? theme.palette.primary.main
                        : theme.palette.divider
                    }`,
                    transition: "all 0.2s ease-in-out",
                    "&:hover": {
                      bgcolor: isSelected ? getFilledShade(theme.palette.primary) : "action.focus",
                      borderColor: "primary.main",
                      transform: "translateY(-1px)",
                      boxShadow: theme.shadows[2],
                    },
                  }}
                  title={style.description || ""}
                >
                  <Checkbox
                    checked={isSelected}
                    size="small"
                    sx={{
                      p: 0,
                      color: isSelected ? "primary.contrastText" : "text.secondary",
                      "&.Mui-checked": {
                        color: "primary.contrastText",
                      },
                    }}
                  />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography
                      variant="body2"
                      sx={{
                        fontWeight: isSelected ? 600 : 500,
                        fontSize: "0.8125rem",
                        color: isSelected ? "white" : "text.primary",
                        lineHeight: 1.2,
                      }}
                    >
                      {style.name}
                    </Typography>
                  </Box>
                </MenuItem>
              );
            })}
          </Box>
        </Select>
      </FormControl>
    );
  },
  (prevProps: StyleSelectProps, nextProps: StyleSelectProps) => {
    // Custom comparison function to prevent unnecessary re-renders.
    // Re-render if any of the props change: styles array, selectedStyles array (checked by length and content),
    // onChange handler, label, or disabled status. This ensures the Select component's state is synchronized.
    return (
      prevProps.styles === nextProps.styles &&
      prevProps.onChange === nextProps.onChange &&
      prevProps.label === nextProps.label &&
      prevProps.disabled === nextProps.disabled &&
      prevProps.selectedStyles.length === nextProps.selectedStyles.length &&
      prevProps.selectedStyles.every(
        (value, index) => value === nextProps.selectedStyles[index]
      )
    );
  }
);

StyleSelect.displayName = "StyleSelect";

export default StyleSelect;
