import React, {
  useState,
  useCallback,
  useEffect,
  useRef,
  startTransition,
} from "react";
import {
  Box,
  TextField,
  Slider,
  Select,
  MenuItem,
  Typography,
  useTheme,
} from "@mui/material";
import {
  ParsedUnitValue,
  formatUnitValue,
  parseUnitValue,
  formatValueForDisplay,
  calculateDynamicStep,
} from "@/utils/styleControlUtils";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { useRafThrottle } from "@/hooks/useRafThrottle";
import { ControlComponentProps } from "./types";
import { useUnitConverter } from "@/hooks/useUnitConverter";

const SliderUnitControlComponent: React.FC<ControlComponentProps> = ({
  label,
  value,
  onChange,
  disabled,
  parsedValue,
  supportedUnits = ["px", "rem", "em", "%"],
  min = 0,
  max = 100,
  step = 1,
}) => {
  const theme = useTheme();
  const controlRef = useRef<HTMLDivElement>(null);

  // Parse the current value
  const currentParsed = React.useMemo(() => {
    if (parsedValue) return parsedValue;
    const parsed = parseUnitValue(String(value));
    return parsed || { value: 0, unit: supportedUnits[0] || "px" };
  }, [value, parsedValue, supportedUnits]);

  const { isReady, convertValue, unitConfigs } = useUnitConverter(
    supportedUnits,
    currentParsed.value,
    currentParsed.unit,
    controlRef
  );

  const {
    min: fixedMin,
    max: fixedMax,
    step: fixedStep,
  } = React.useMemo(() => {
    return (
      unitConfigs.get(currentParsed.unit) || {
        min,
        max,
        step: calculateDynamicStep(max, min),
      }
    );
  }, [unitConfigs, currentParsed.unit, min, max]);

  // Local state for immediate UI feedback during interactions
  const [internalValue, setInternalValue] = useState(currentParsed.value);
  const [internalUnit, setInternalUnit] = useState(currentParsed.unit);
  const [isDragging, setIsDragging] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  // Use refs to track interaction state and prevent race conditions
  const isSliderInteractingRef = useRef(false);
  const lastSyncedValueRef = useRef(currentParsed.value);

  // Check if value is outside slider range
  const isOutOfRange = internalValue < fixedMin || internalValue > fixedMax;

  // Sync external changes to internal state - ONLY when not interacting
  useEffect(() => {
    if (isSliderInteractingRef.current || isDragging || isTyping) {
      return;
    }

    if (lastSyncedValueRef.current !== currentParsed.value) {
      setInternalValue(currentParsed.value);
      setInternalUnit(currentParsed.unit);
      lastSyncedValueRef.current = currentParsed.value;
    }
  }, [currentParsed.value, currentParsed.unit, isDragging, isTyping]);

  // Debounced commit for smooth interactions
  const debouncedCommit = useDebouncedCallback(
    (newValue: number, newUnit: string) => {
      const newParsed: ParsedUnitValue = { value: newValue, unit: newUnit };
      startTransition(() => {
        onChange(formatUnitValue(newParsed));
      });
    },
    120
  );

  // RAF throttled updates for drag interactions
  const rafThrottledCommit = useRafThrottle(
    (newValue: number, newUnit: string) => {
      const newParsed: ParsedUnitValue = { value: newValue, unit: newUnit };
      startTransition(() => {
        onChange(formatUnitValue(newParsed));
      });
    }
  );

  // Slider interaction handlers
  const handleSliderChange = useCallback(
    (_: Event, newValue: number | number[]) => {
      const numValue = Array.isArray(newValue) ? newValue[0] : newValue;
      isSliderInteractingRef.current = true;
      setInternalValue(numValue);
      rafThrottledCommit(numValue, internalUnit);
    },
    [rafThrottledCommit, internalUnit]
  );

  const handleSliderChangeStart = useCallback(() => {
    setIsDragging(true);
    isSliderInteractingRef.current = true;
  }, []);

  const handleSliderChangeCommitted = useCallback(() => {
    setIsDragging(false);
    debouncedCommit.flush();
    const newParsed: ParsedUnitValue = {
      value: internalValue,
      unit: internalUnit,
    };
    onChange(formatUnitValue(newParsed));

    setTimeout(() => {
      isSliderInteractingRef.current = false;
      lastSyncedValueRef.current = internalValue;
    }, 100);
  }, [debouncedCommit, internalValue, internalUnit, onChange]);

  // Text input handlers
  const handleInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = parseFloat(event.target.value) || 0;
      setInternalValue(newValue);
      debouncedCommit(newValue, internalUnit);
    },
    [debouncedCommit, internalUnit]
  );

  const handleInputFocus = useCallback(() => {
    setIsTyping(true);
  }, []);

  const handleInputBlur = useCallback(() => {
    setIsTyping(false);
    debouncedCommit.flush();
    const newParsed: ParsedUnitValue = {
      value: internalValue,
      unit: internalUnit,
    };
    onChange(formatUnitValue(newParsed));
  }, [debouncedCommit, internalValue, internalUnit, onChange]);

  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        debouncedCommit.flush();
        (e.target as HTMLInputElement).blur();
      } else if (e.key === "Escape") {
        e.preventDefault();
        setInternalValue(currentParsed.value);
        (e.target as HTMLInputElement).blur();
      }
    },
    [debouncedCommit, currentParsed.value]
  );

  // Unit change handler with conversion
  const handleUnitChange = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (event: any) => {
      const newUnit = event.target.value;
      const oldUnit = internalUnit;

      const convertedValue = convertValue(internalValue, oldUnit, newUnit);

      setInternalValue(convertedValue);
      setInternalUnit(newUnit);

      const newParsed: ParsedUnitValue = {
        value: convertedValue,
        unit: newUnit,
      };
      onChange(formatUnitValue(newParsed));
    },
    [internalValue, internalUnit, onChange, convertValue]
  );

  return (
    <Box sx={{ mb: 2 }} ref={controlRef}>
      {/* Compact header with label and input+unit */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          mb: 1,
        }}
      >
        {/* Label */}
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

        {/* Combined Input + Unit Selector */}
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
          {/* Numeric Input */}
          <TextField
            value={
              isTyping ? internalValue : formatValueForDisplay(internalValue)
            }
            onChange={handleInputChange}
            onFocus={handleInputFocus}
            onBlur={handleInputBlur}
            onKeyDown={handleInputKeyDown}
            disabled={disabled || !isReady}
            type="text"
            size="small"
            inputProps={{
              min,
              max,
              step,
              style: {
                textAlign: "right",
                padding: "6px 8px",
                fontSize: "0.875rem",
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

          {/* Unit Selector */}
          <Select
            value={internalUnit}
            onChange={handleUnitChange}
            disabled={disabled || !isReady}
            size="small"
            sx={{
              minWidth: 60,
              "& .MuiOutlinedInput-notchedOutline": { border: "none" },
              "& .MuiSelect-select": {
                py: 0.75,
                px: 1,
                fontSize: "0.875rem",
                backgroundColor: theme.palette.action.hover,
                borderLeft: `1px solid ${theme.palette.divider}`,
              },
            }}
          >
            {supportedUnits.map((unit) => (
              <MenuItem key={unit} value={unit}>
                {unit || "—"}
              </MenuItem>
            ))}
          </Select>
        </Box>
      </Box>

      {/* Slider with out-of-range indicator overlay */}
      <Box sx={{ px: 1, position: "relative" }}>
        {/* Out of range indicator - positioned absolutely over slider */}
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
          disabled={disabled || isOutOfRange || !isReady}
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
        {/* Range indicator */}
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
            {internalUnit}
          </Typography>
          <Typography
            variant="caption"
            sx={{ color: theme.palette.text.disabled, fontSize: "0.7rem" }}
          >
            {formatValueForDisplay(fixedMax)}
            {internalUnit}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
};

// Memoized component with custom comparator for performance
const areSliderPropsEqual = (
  prev: ControlComponentProps,
  next: ControlComponentProps
) => {
  return (
    prev.value === next.value &&
    prev.min === next.min &&
    prev.max === next.max &&
    prev.step === next.step &&
    prev.disabled === next.disabled &&
    prev.label === next.label &&
    JSON.stringify(prev.supportedUnits) ===
      JSON.stringify(next.supportedUnits) &&
    JSON.stringify(prev.parsedValue) === JSON.stringify(next.parsedValue)
  );
};

export const SliderUnitControl = React.memo(
  SliderUnitControlComponent,
  areSliderPropsEqual
);
