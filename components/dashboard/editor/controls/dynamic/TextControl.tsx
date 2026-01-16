import React, { useState, useCallback } from "react";
import { Box, TextField, Typography, useTheme } from "@mui/material";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { ControlProps } from "./types";

const TextControlComponent: React.FC<
  ControlProps & { placeholder?: string }
> = ({ label, value, onChange, disabled, placeholder }) => {
  const theme = useTheme();
  const [localValue, setLocalValue] = useState(String(value || ""));
  const [isFocused, setIsFocused] = useState(false);

  // Sync external value when not focused
  React.useEffect(() => {
    if (!isFocused) {
      setLocalValue(String(value || ""));
    }
  }, [value, isFocused]);

  // Debounced commit for typing
  const debouncedCommit = useDebouncedCallback((newValue: string) => {
    onChange(newValue);
  }, 250);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = e.target.value;
      setLocalValue(newValue);
      debouncedCommit(newValue);
    },
    [debouncedCommit]
  );

  const handleFocus = useCallback(() => {
    setIsFocused(true);
  }, []);

  const handleBlur = useCallback(() => {
    setIsFocused(false);
    debouncedCommit.flush();
    const trimmedValue = localValue.trim();
    if (trimmedValue !== String(value)) {
      setLocalValue(trimmedValue);
      onChange(trimmedValue);
    }
  }, [debouncedCommit, localValue, value, onChange]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        debouncedCommit.flush();
        if (localValue !== String(value)) {
          onChange(localValue);
        }
        (e.target as HTMLInputElement).blur();
      } else if (e.key === "Escape") {
        e.preventDefault();
        setLocalValue(String(value));
        (e.target as HTMLInputElement).blur();
      }
    },
    [debouncedCommit, localValue, value, onChange]
  );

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
        <TextField
          value={localValue}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          size="small"
          fullWidth
          placeholder={placeholder}
          sx={{
            "& .MuiOutlinedInput-root": {
              fontSize: "0.875rem",
            },
          }}
        />
      </Box>
    </Box>
  );
};

const areTextPropsEqual = (
  prev: ControlProps & { placeholder?: string },
  next: ControlProps & { placeholder?: string }
) => {
  return (
    prev.value === next.value &&
    prev.disabled === next.disabled &&
    prev.label === next.label &&
    prev.placeholder === next.placeholder
  );
};

export const TextControl = React.memo(TextControlComponent, areTextPropsEqual);
