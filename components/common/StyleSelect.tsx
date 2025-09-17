import React from "react";
import {
  Box,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Checkbox,
  ListItemText,
  Chip,
  SelectChangeEvent,
} from "@mui/material";
import { TemplateStyle } from "@/types/style.types";

interface StyleSelectProps {
  styles: TemplateStyle[];
  selectedStyles: string[];
  onChange: (event: SelectChangeEvent<string[]>) => void;
  label?: string;
  disabled?: boolean;
}

const StyleSelect: React.FC<StyleSelectProps> = ({
  styles,
  selectedStyles,
  onChange,
  label = "Styles",
  disabled = false,
}) => {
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
            style: {
              maxHeight: 400,
              width: 250,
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
                  <Chip key={value} label={style?.name || value} size="small" />
                );
              })}
            </Box>
          );
        }}
      >
        {styles.map((style) => (
          <MenuItem key={style.id} value={style.id}>
            <Checkbox checked={selectedStyles.indexOf(style.id) > -1} />
            <ListItemText primary={style.name} />
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
};

export default StyleSelect;
