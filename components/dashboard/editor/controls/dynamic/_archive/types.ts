import { StyleControlConfig } from "@/utils/styleControlUtils";

// Control component props
export interface ControlProps {
  label: string;
  value: string | number;
  onChange: (value: string | number) => void;
  disabled?: boolean;
}

export type ControlComponentProps = ControlProps &
  StyleControlConfig & {
    parsedValue?: import("@/utils/styleControlUtils").ParsedUnitValue;
  };
