import { alpha, type Theme } from "@mui/material/styles";

/** The box every step widget sits in: 250px tall, a card's border and ground. */
export const widgetFrameSx = (theme: Theme) =>
  ({
    position: "relative",
    height: 250,
    p: 2,
    overflow: "hidden",
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: `${theme.tokens.radius.lg}px`,
    bgcolor: "background.paper",
  }) as const;

/** A stronger hairline than the divider, for controls and empty slots inside a widget. */
export const strongLine = (theme: Theme) => alpha(theme.palette.text.secondary, 0.28);
