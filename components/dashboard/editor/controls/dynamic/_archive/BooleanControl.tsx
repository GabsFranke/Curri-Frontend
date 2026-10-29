import React from "react";
import { Box, FormControlLabel, Switch, Typography } from "@mui/material";

interface BooleanControlProps {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}

export const BooleanControl: React.FC<BooleanControlProps> = ({
  label,
  value,
  onChange,
  disabled,
}) => {
  return (
    <Box sx={{ mb: 2 }}>
      <FormControlLabel
        control={
          <Switch
            checked={value}
            onChange={(e) => onChange(e.target.checked)}
            disabled={disabled}
            color="primary"
          />
        }
        label={
          <Typography variant="body2" color="text.secondary">
            {label}
          </Typography>
        }
      />
    </Box>
  );
};
