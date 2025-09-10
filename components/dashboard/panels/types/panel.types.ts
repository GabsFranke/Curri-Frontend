import { SvgIconProps } from "@mui/material/SvgIcon";

export interface PanelConfig {
  id: "cv-generator" | "cv-lists" | "cv-templates" | "cv-editor" | "template-editor";
  title: string;
  icon: React.ComponentType<SvgIconProps>;
  component: React.ComponentType;
  buttonText: string;
  width: number | string; // Panel width when open
}

export interface PanelState {
  activePanel: string | null;
  panelStates: Record<string, boolean>; // For persistence
}
