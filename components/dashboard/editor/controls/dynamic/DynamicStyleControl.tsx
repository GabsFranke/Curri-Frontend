import { useMemo } from "react";
import { StyleControlConfig, getControlType } from "@/utils/styleControlUtils";

import {
  BooleanControl,
  ColorControl,
  FontSelectControl,
  MultiValueControl,
  NumberControl,
  SelectControl,
  SliderUnitControl,
  TextControl,
} from "./";
import { parseMultiValue } from "@/utils/styleControlUtils";

/**
 * Main dynamic control component that renders the appropriate control based on config
 */
export const DynamicStyleControl: React.FC<{
  config: StyleControlConfig;
  value: string | number | boolean;
  onChange: (value: string | number | boolean) => void;
  disabled?: boolean;
}> = ({ config, value, onChange, disabled }) => {
  const controlConfig = useMemo(() => {
    // Pass the label from the config to get the correct control type
    return getControlType(config.label || "", value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle boolean values first
  if (typeof value === "boolean") {
    return (
      <BooleanControl
        label={config.label || "Value"}
        value={value}
        onChange={onChange as (value: boolean) => void}
        disabled={disabled}
      />
    );
  }

  const sharedProps = {
    label: config.label || "Value",
    value: value as string | number,
    onChange: onChange as (value: string | number) => void,
    disabled,
  };

  // Check if this is a multi-value property
  const multiValues = parseMultiValue(String(value));
  if (multiValues && multiValues.length > 1) {
    return <MultiValueControl {...sharedProps} />;
  }

  switch (controlConfig.type) {
    case "BOOLEAN":
      return (
        <BooleanControl
          label={config.label || "Value"}
          value={Boolean(value)}
          onChange={onChange as (value: boolean) => void}
          disabled={disabled}
        />
      );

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
