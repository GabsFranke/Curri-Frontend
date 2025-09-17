/**
 * Dynamic Style Controls - Basic UI components for rendering style controls dynamically
 * These components will be used by the new dynamic StyleEditor
 */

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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Typography,
} from "@mui/material";
// Using native HTML color input instead of external ColorPicker

import {
  StyleControlConfig,
  ParsedUnitValue,
  formatUnitValue,
  parseUnitValue,
} from "@/utils/styleControlUtils";
import { useDebouncedCallback } from "@/hooks/useDebouncedCallback";
import { useRafThrottle } from "@/hooks/useRafThrottle";

// Control component props
interface ControlProps {
  label: string;
  value: string | number;
  onChange: (value: string | number) => void;
  disabled?: boolean;
}

/**
 * Text input control for string values - PERFORMANCE OPTIMIZED
 */
const TextControlComponent: React.FC<
  ControlProps & { placeholder?: string }
> = ({ label, value, onChange, disabled, placeholder }) => {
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
    startTransition(() => {
      onChange(newValue);
    });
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
    if (localValue !== String(value)) {
      onChange(localValue);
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
    <TextField
      label={label}
      value={localValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      disabled={disabled}
      size="small"
      fullWidth
      placeholder={placeholder}
    />
  );
};

// Memoized text control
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

/**
 * Color input control
 */
const ColorControlComponent: React.FC<ControlProps> = ({
  label,
  value,
  onChange,
  disabled,
}) => {
  return (
    <Box>
      <Typography variant="caption" sx={{ mb: 1, display: "block" }}>
        {label}
      </Typography>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <input
          type="color"
          value={value || "#000000"}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          style={{
            width: 40,
            height: 40,
            border: "none",
            borderRadius: 4,
            cursor: disabled ? "not-allowed" : "pointer",
          }}
        />
        <TextField
          value={value || "#000000"}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          size="small"
          fullWidth
          inputProps={{ style: { fontFamily: "monospace" } }}
        />
      </Box>
    </Box>
  );
};

export const ColorControl = React.memo(ColorControlComponent);

/**
 * Font family select control
 */
const FontSelectControlComponent: React.FC<
  ControlProps & StyleControlConfig
> = ({ label, value, onChange, disabled, options = [] }) => {
  return (
    <FormControl fullWidth size="small">
      <InputLabel>{label}</InputLabel>
      <Select
        value={value || ""}
        label={label}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      >
        {options.map((option) => (
          <MenuItem key={option.value} value={option.value}>
            <Box sx={{ fontFamily: option.value }}>{option.label}</Box>
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
};

export const FontSelectControl = React.memo(FontSelectControlComponent);

/**
 * Number input control
 */
const NumberControlComponent: React.FC<
  ControlProps & { min?: number; max?: number; step?: number }
> = ({ label, value, onChange, disabled, min, max, step = 1 }) => {
  return (
    <TextField
      label={label}
      type="number"
      value={value || 0}
      onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
      disabled={disabled}
      size="small"
      fullWidth
      inputProps={{ min, max, step }}
    />
  );
};

export const NumberControl = React.memo(NumberControlComponent);

/**
 * Slider with unit selector control - PERFORMANCE OPTIMIZED
 */
const SliderUnitControlComponent: React.FC<
  ControlProps & StyleControlConfig
> = ({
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
  // Parse the current value
  const currentParsed = React.useMemo(() => {
    if (parsedValue) return parsedValue;
    const parsed = parseUnitValue(String(value));
    return parsed || { value: 0, unit: supportedUnits[0] || "px" };
  }, [value, parsedValue, supportedUnits]);

  // Local state for immediate UI feedback during interactions
  const [internalValue, setInternalValue] = useState(currentParsed.value);
  const [internalUnit, setInternalUnit] = useState(currentParsed.unit);
  const [isDragging, setIsDragging] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  // Use refs to track interaction state and prevent race conditions
  const isSliderInteractingRef = useRef(false);
  const lastSyncedValueRef = useRef(currentParsed.value);

  // Sync external changes to internal state - ONLY when not interacting with slider
  useEffect(() => {
    // Don't sync if we're actively interacting with the slider
    if (isSliderInteractingRef.current || isDragging || isTyping) {
      return;
    }

    // Only sync if the external value actually changed from what we last synced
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
      isSliderInteractingRef.current = true; // Block external sync immediately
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

    // Use setTimeout to ensure external state has time to propagate before re-enabling sync
    setTimeout(() => {
      isSliderInteractingRef.current = false;
      lastSyncedValueRef.current = internalValue;
    }, 100); // Longer delay to ensure all async updates complete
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

  // Unit change handler
  const handleUnitChange = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (event: any) => {
      const newUnit = event.target.value;
      setInternalUnit(newUnit);
      const newParsed: ParsedUnitValue = {
        value: internalValue,
        unit: newUnit,
      };
      onChange(formatUnitValue(newParsed));
    },
    [internalValue, onChange]
  );

  return (
    <Box>
      <Typography variant="h6" sx={{ py: 1, display: "block" }}>
        {label}
      </Typography>

      <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
        <Box sx={{ flex: 1 }}>
          <FormControl fullWidth size="small">
            <Select
              value={internalUnit}
              onChange={handleUnitChange}
              disabled={disabled}
            >
              {supportedUnits.map((unit) => (
                <MenuItem key={unit} value={unit}>
                  {unit || "(none)"}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>

        <Box sx={{ flex: 2 }}>
          <TextField
            value={internalValue}
            onChange={handleInputChange}
            onFocus={handleInputFocus}
            onBlur={handleInputBlur}
            disabled={disabled}
            size="small"
            type="number"
            inputProps={{ min, max, step }}
            fullWidth
          />
        </Box>

        <Box sx={{ flex: 5, px: 1 }}>
          <Slider
            value={internalValue}
            onChange={handleSliderChange}
            onChangeCommitted={handleSliderChangeCommitted}
            onMouseDown={handleSliderChangeStart}
            onTouchStart={handleSliderChangeStart}
            disabled={disabled}
            min={min}
            max={max}
            step={step}
            valueLabelDisplay="auto"
          />
        </Box>
      </Box>
    </Box>
  );
};

// Memoized component with custom comparator for performance
const areSliderPropsEqual = (
  prev: ControlProps & StyleControlConfig,
  next: ControlProps & StyleControlConfig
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

/**
 * Generic select control
 */
const SelectControlComponent: React.FC<ControlProps & StyleControlConfig> = ({
  label,
  value,
  onChange,
  disabled,
  options = [],
}) => {
  return (
    <FormControl fullWidth size="small">
      <InputLabel>{label}</InputLabel>
      <Select
        value={value || ""}
        label={label}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      >
        {options.map((option) => (
          <MenuItem key={option.value} value={option.value}>
            {option.label}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
};

export const SelectControl = React.memo(SelectControlComponent);

/**
 * Main dynamic control component that renders the appropriate control based on config
 */
export const DynamicStyleControl: React.FC<{
  config: StyleControlConfig;
  value: string | number;
  onChange: (value: string | number) => void;
  disabled?: boolean;
}> = ({ config, value, onChange, disabled }) => {
  const sharedProps = {
    label: config.label || "Value",
    value,
    onChange,
    disabled,
  };

  switch (config.type) {
    case "COLOR":
      return <ColorControl {...sharedProps} />;

    case "FONT_SELECT":
      return <FontSelectControl {...sharedProps} {...config} />;

    case "NUMBER":
      return (
        <NumberControl
          {...sharedProps}
          min={config.min}
          max={config.max}
          step={config.step}
        />
      );

    case "SLIDER_UNIT":
      return <SliderUnitControl {...sharedProps} {...config} />;

    case "SELECT":
      return <SelectControl {...sharedProps} {...config} />;

    case "TEXT":
    default:
      return <TextControl {...sharedProps} placeholder={config.placeholder} />;
  }
};
