import React, { useState, useCallback, useEffect, useRef } from "react";
import { Box, IconButton } from "@mui/material";
import { SelectChangeEvent } from "@mui/material";
import { Refresh as RefreshIcon } from "@mui/icons-material";
import { TemplateStyle } from "@/types/style.types";
import StyleSelect from "./StyleSelect";

interface StyleSelectWrapperProps {
  styles: TemplateStyle[];
  selectedStyles: string[];
  onChange: (selectedStyles: string[]) => void;
  onReset: () => void;
  label?: string;
  disabled?: boolean;
}

const StyleSelectWrapper = React.memo(
  ({
    styles,
    selectedStyles,
    onChange,
    onReset,
    label = "Styles",
    disabled = false,
  }: StyleSelectWrapperProps) => {
    // Local state to prevent parent re-renders on every selection change
    const [localSelectedStyles, setLocalSelectedStyles] =
      useState<string[]>(selectedStyles);

    // Use a ref to track the latest onChange function
    const onChangeRef = useRef(onChange);
    onChangeRef.current = onChange;

    // Sync with parent props when they change from outside (e.g., reset)
    useEffect(() => {
      // Only update if the arrays are actually different
      if (
        selectedStyles.length !== localSelectedStyles.length ||
        !selectedStyles.every(
          (value, index) => value === localSelectedStyles[index]
        )
      ) {
        setLocalSelectedStyles(selectedStyles);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedStyles]);

    // Use a ref to track the current timeout
    const timeoutRef = useRef<NodeJS.Timeout | null>(null);

    // Clean up any pending timeout when the component unmounts
    useEffect(() => {
      return () => {
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }
      };
    }, []);

    // Handle changes locally and only notify parent after a delay
    const handleChange = useCallback((event: SelectChangeEvent<string[]>) => {
      const value = event.target.value as string[];
      setLocalSelectedStyles(value);

      // Clear any existing timeout to prevent memory leaks
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      // Only notify parent after a short delay to batch rapid changes
      timeoutRef.current = setTimeout(() => {
        onChangeRef.current(value);
        timeoutRef.current = null;
      }, 300);
    }, []);

    return (
      <Box
        sx={{
          display: "flex",
          gap: { xs: 0.5, sm: 1 },
          alignItems: "center",
          width: "100%",
        }}
      >
        <StyleSelect
          styles={styles}
          selectedStyles={localSelectedStyles}
          onChange={handleChange}
          label={label}
          disabled={disabled}
        />

        <IconButton size="small" onClick={onReset} title="Reset filters">
          <RefreshIcon />
        </IconButton>
      </Box>
    );
  },
  (prevProps: StyleSelectWrapperProps, nextProps: StyleSelectWrapperProps) => {
    // Custom comparison function to prevent unnecessary re-renders
    // Only re-render if non-style props change or if styles array changes
    // Check selectedStyles by content, not reference
    return (
      prevProps.styles === nextProps.styles &&
      prevProps.onChange === nextProps.onChange &&
      prevProps.onReset === nextProps.onReset &&
      prevProps.label === nextProps.label &&
      prevProps.disabled === nextProps.disabled &&
      prevProps.selectedStyles.length === nextProps.selectedStyles.length &&
      prevProps.selectedStyles.every(
        (value, index) => value === nextProps.selectedStyles[index]
      )
    );
  }
);

StyleSelectWrapper.displayName = "StyleSelectWrapper";

export default StyleSelectWrapper;
