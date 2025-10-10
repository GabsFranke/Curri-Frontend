import React, {
  useState,
  useCallback,
  useEffect,
  useRef,
  startTransition,
} from "react";
import { Box, TextField, Slider, Typography, useTheme } from "@mui/material";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { useRafThrottle } from "@/hooks/useRafThrottle";
import { ControlProps } from "./types";
import {
  formatValueForDisplay,
  calculateDynamicStep,
} from "@/utils/styleControlUtils";

const NumberControlComponent: React.FC<
  ControlProps & { min?: number; max?: number; step?: number }
> = ({ label, value, onChange, disabled, min, max, step = 1 }) => {
  const theme = useTheme();
  const numericValue =
    typeof value === "number" ? value : parseFloat(String(value)) || 0;

  // Calculate dynamic range for unitless numbers, only ONCE
  const fixedRangeRef = useRef(
    (() => {
      // Check if this is a font weight context based on the label
      const labelLower = label.toLowerCase();
      if (
        labelLower.includes("fontweight") ||
        labelLower.includes("font-weight") ||
        labelLower.includes("font_weight") ||
        labelLower.includes("weight")
      ) {
        return { min: 100, max: 900, step: 100 };
      }

      if (numericValue === 0) {
        return { min: 0, max: 10, step: step || 0.1 };
      }

      // Use provided min/max or calculate dynamically
      if (min !== undefined && max !== undefined) {
        const dynamicStep =
          step !== undefined ? step : calculateDynamicStep(max, min);
        return { min, max, step: dynamicStep };
      }

      // Dynamic calculation similar to unit values
      let calcMin = numericValue / 2;
      let calcMax = numericValue * 3;

      // Ensure reasonable range
      const rangeSize = calcMax - calcMin;
      if (rangeSize < 2) {
        calcMin = 0;
        calcMax = Math.max(10, numericValue * 2);
      }

      const dynamicStep =
        step !== undefined ? step : calculateDynamicStep(calcMax, calcMin);
      return { min: calcMin, max: calcMax, step: dynamicStep };
    })()
  );

  const {
    min: fixedMin,
    max: fixedMax,
    step: fixedStep,
  } = fixedRangeRef.current;

  // Local state for immediate UI feedback
  const [internalValue, setInternalValue] = useState(numericValue);
  const [isDragging, setIsDragging] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  const isSliderInteractingRef = useRef(false);
  const lastSyncedValueRef = useRef(numericValue);

  const isOutOfRange = internalValue < fixedMin || internalValue > fixedMax;

  // Sync external changes
  useEffect(() => {
    if (isSliderInteractingRef.current || isDragging || isTyping) {
      return;
    }
    if (lastSyncedValueRef.current !== numericValue) {
      setInternalValue(numericValue);
      lastSyncedValueRef.current = numericValue;
    }
  }, [numericValue, isDragging, isTyping]);

  // Debounced commit
  const debouncedCommit = useDebouncedCallback((newValue: number) => {
    startTransition(() => {
      onChange(newValue);
    });
  }, 120);

  // RAF throttled updates
  const rafThrottledCommit = useRafThrottle((newValue: number) => {
    startTransition(() => {
      onChange(newValue);
    });
  });

  const handleSliderChange = useCallback(
    (_: Event, newValue: number | number[]) => {
      const numValue = Array.isArray(newValue) ? newValue[0] : newValue;
      isSliderInteractingRef.current = true;
      setInternalValue(numValue);
      rafThrottledCommit(numValue);
    },
    [rafThrottledCommit]
  );

  const handleSliderChangeStart = useCallback(() => {
    setIsDragging(true);
    isSliderInteractingRef.current = true;
  }, []);

  const handleSliderChangeCommitted = useCallback(() => {
    setIsDragging(false);
    debouncedCommit.flush();
    onChange(internalValue);
    setTimeout(() => {
      isSliderInteractingRef.current = false;
      lastSyncedValueRef.current = internalValue;
    }, 100);
  }, [debouncedCommit, internalValue, onChange]);

  const handleInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = parseFloat(event.target.value) || 0;
      setInternalValue(newValue);
      debouncedCommit(newValue);
    },
    [debouncedCommit]
  );

  const handleInputFocus = useCallback(() => {
    setIsTyping(true);
  }, []);

  const handleInputBlur = useCallback(() => {
    setIsTyping(false);
    debouncedCommit.flush();
    onChange(internalValue);
  }, [debouncedCommit, internalValue, onChange]);

  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        debouncedCommit.flush();
        (e.target as HTMLInputElement).blur();
      } else if (e.key === "Escape") {
        e.preventDefault();
        setInternalValue(numericValue);
        (e.target as HTMLInputElement).blur();
      }
    },
    [debouncedCommit, numericValue]
  );

  return (
    <Box sx={{ mb: 2 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1 }}>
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
            border: `1px solid ${
              isOutOfRange ? theme.palette.warning.main : theme.palette.divider
            }`,
            borderRadius: 1,
            overflow: "hidden",
            backgroundColor: theme.palette.background.paper,
            transition: "border-color 0.2s",
            "&:focus-within": {
              borderColor: isOutOfRange
                ? theme.palette.warning.main
                : theme.palette.primary.main,
            },
            minWidth: 140,
          }}
        >
          <TextField
            value={
              isTyping ? internalValue : formatValueForDisplay(internalValue)
            }
            onChange={handleInputChange}
            onFocus={handleInputFocus}
            onBlur={handleInputBlur}
            onKeyDown={handleInputKeyDown}
            disabled={disabled}
            type="text"
            size="small"
            slotProps={{
              input: {
                style: {
                  textAlign: "right",
                  padding: "6px 8px",
                  fontSize: "0.875rem",
                },
              },
            }}
            sx={{
              flex: 1,
              "& .MuiOutlinedInput-root": {
                "& fieldset": { border: "none" },
              },
              "& input[type=number]": {
                MozAppearance: "textfield",
              },
              "& input[type=number]::-webkit-outer-spin-button, & input[type=number]::-webkit-inner-spin-button":
                {
                  WebkitAppearance: "none",
                  margin: 0,
                },
            }}
          />
        </Box>
      </Box>

      {/* Slider */}
      <Box sx={{ px: 1, position: "relative" }}>
        {isOutOfRange && (
          <Box
            sx={{
              position: "absolute",
              top: -10,
              width: "100%",
              textAlign: "center",
              zIndex: 1,
            }}
          >
            <Typography
              variant="caption"
              sx={{
                color: theme.palette.warning.main,
                fontSize: "0.7rem",
                fontWeight: 400,
              }}
            >
              Out of range
            </Typography>
          </Box>
        )}

        <Slider
          value={Math.max(fixedMin, Math.min(fixedMax, internalValue))}
          onChange={handleSliderChange}
          onChangeCommitted={handleSliderChangeCommitted}
          onMouseDown={handleSliderChangeStart}
          onTouchStart={handleSliderChangeStart}
          disabled={disabled || isOutOfRange}
          min={fixedMin}
          max={fixedMax}
          step={fixedStep}
          valueLabelDisplay="auto"
          valueLabelFormat={(value) => formatValueForDisplay(value)}
          sx={{
            "& .MuiSlider-thumb": {
              transition: "all 0.2s",
            },
            "& .MuiSlider-track": {
              transition: "all 0.2s",
            },
            ...(isOutOfRange && {
              opacity: 0.4,
              "& .MuiSlider-thumb": {
                backgroundColor: theme.palette.grey[400],
              },
              "& .MuiSlider-track": {
                backgroundColor: theme.palette.grey[400],
              },
            }),
          }}
        />
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            mt: -0.5,
          }}
        >
          <Typography
            variant="caption"
            sx={{ color: theme.palette.text.disabled, fontSize: "0.7rem" }}
          >
            {formatValueForDisplay(fixedMin)}
          </Typography>
          <Typography
            variant="caption"
            sx={{ color: theme.palette.text.disabled, fontSize: "0.7rem" }}
          >
            {formatValueForDisplay(fixedMax)}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
};

export const NumberControl = React.memo(NumberControlComponent);
