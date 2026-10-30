import type { Theme } from "@mui/material/styles";
import type { FlowTone } from "./jobSearchFlow";

/**
 * How the job search flow is drawn, shared by the Applications summary and
 * the home page's step widget so both charts look the same.
 */

/** Width of a node's bar. */
export const FLOW_NODE_WIDTH = 8;
/** Link washes: at rest, on the hovered or selected path, and off it. */
export const FLOW_LINK_OPACITY = { rest: 0.38, strong: 0.62, dim: 0.1 } as const;
/** Opacity of the bars and of the labels off the hovered or selected path (labels stay readable). */
export const FLOW_DIM_OPACITY = { bar: 0.3, label: 0.5 } as const;
export const FLOW_LABEL_FONT_SIZE = 12;

/**
 * A node's solid colour from the palette roles: the status colour's text
 * shade, which reads at 4.5:1 on the card in every theme (so the bar keeps
 * well over 3:1); muted text for an outcome without a status colour.
 */
export const flowToneColor = (theme: Theme, tone: FlowTone): string =>
  tone === "default" ? theme.palette.text.secondary : theme.palette[tone].text;
