import { SvgIconProps } from "@mui/material/SvgIcon";

export interface PanelComponentProps {
  templateId?: string | null;
  // Add other common props here if any
}

export interface PanelConfig {
  id:
    | "cv-generator"
    | "cv-lists"
    | "cv-templates"
    | "cv-editor"
    | "template-editor";
  title: string;
  icon: React.ComponentType<SvgIconProps>;
  component: React.ComponentType<PanelComponentProps>;
  buttonText: string;
  width: number | string; // Panel width when open
}

export interface PanelState {
  activePanel: string | null;
  panelStates: Record<string, boolean>; // For persistence
}
