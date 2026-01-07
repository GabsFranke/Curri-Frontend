import React, { useCallback } from "react";
import { Box, Typography, useTheme } from "@mui/material";
import {
  parseMultiValue,
  getMultiValueLabels,
  parseUnitValue,
  formatMultiValue,
  getControlType as getControlTypeUtil,
  formatUnitValue,
  ParsedUnitValue,
} from "@/utils/styleControlUtils";
import { TextControl } from "./TextControl";
import { ControlProps } from "./types";
import { DynamicStyleControl } from "./DynamicStyleControl";

const MultiValueControlComponent: React.FC<ControlProps> = ({
  label,
  value,
  onChange,
  disabled,
}) => {
  const theme = useTheme();

  // FIXED: Use stable state instead of recreating array on every render
  const [cachedValues, setCachedValues] = React.useState<ParsedUnitValue[]>(
    () => parseMultiValue(String(value)) || []
  );

  // FIXED: Sync external value changes only when necessary
  React.useEffect(() => {
    const newValues = parseMultiValue(String(value)) || [];
    // Only update if the actual values changed, not just the string representation
    if (JSON.stringify(newValues) !== JSON.stringify(cachedValues)) {
      setCachedValues(newValues);
    }
  }, [cachedValues, value]); // Remove cachedValues from dependency to prevent loops

  const labels = React.useMemo(() => {
    return getMultiValueLabels(cachedValues.length);
  }, [cachedValues.length]);

  // FIXED: Handle value changes using functional updates to preserve other values
  const handleValueChange = useCallback(
    (index: number, newValue: string | number) => {
      const parsed = parseUnitValue(String(newValue));
      if (!parsed) return;

      setCachedValues((prevValues) => {
        const newValues = [...prevValues];
        newValues[index] = parsed;
        onChange(formatMultiValue(newValues));
        return newValues;
      });
    },
    [onChange] // Removed values dependency - now using functional updates
  );

  if (cachedValues.length === 0) {
    return (
      <TextControl
        label={label}
        value={value}
        onChange={onChange}
        disabled={disabled}
      />
    );
  }

  return (
    <Box sx={{ mb: 2 }}>
      <Typography
        variant="body2"
        sx={{
          mb: 1.5,
          fontWeight: 600,
          color: theme.palette.text.primary,
        }}
      >
        {label}
      </Typography>
      <Box sx={{ pl: 2, borderLeft: `2px solid ${theme.palette.divider}` }}>
        {cachedValues.map((val: ParsedUnitValue, index: number) => {
          const config = getControlTypeUtil(
            labels[index],
            formatUnitValue(val)
          );
          return (
            <DynamicStyleControl
              key={index}
              config={{ ...config, label: labels[index] }}
              value={formatUnitValue(val)}
              onChange={(newVal: string | number | boolean) =>
                handleValueChange(index, newVal as string | number)
              }
              disabled={disabled}
            />
          );
        })}
      </Box>
    </Box>
  );
};

export const MultiValueControl = React.memo(MultiValueControlComponent);
